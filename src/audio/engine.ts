import { TL } from '../data/experience';

interface ActiveSource {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Two-buffer Web Audio player.
 *
 * The prelude and the real recording are scheduled on the same AudioContext clock,
 * so the handoff at 43.2 s is sample-accurate and has no gap.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private preludeBuffer: AudioBuffer | null = null;
  private songBuffer: AudioBuffer | null = null;
  private preludeBus: GainNode | null = null;
  private songBus: GainNode | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private active: ActiveSource[] = [];

  private loadPromise: Promise<void> | null = null;
  private startCtxTime = 0;
  private startPos = 0;
  private pausedPos = 0;
  private _playing = false;
  private _ready = false;
  private _loading = false;
  private _error: string | null = null;
  private _muted = false;

  get ready() {
    return this._ready;
  }
  get loading() {
    return this._loading;
  }
  get error() {
    return this._error;
  }
  get playing() {
    return this._playing;
  }
  get muted() {
    return this._muted;
  }

  load(): Promise<void> {
    if (this._ready) return Promise.resolve();
    if (this.loadPromise) return this.loadPromise;
    this._loading = true;
    this._error = null;
    this.loadPromise = this.doLoad().catch((err: unknown) => {
      this._error = err instanceof Error ? err.message : 'Could not load the audio.';
      this._loading = false;
      this.loadPromise = null;
      throw err;
    });
    return this.loadPromise;
  }

  private async doLoad(): Promise<void> {
    if (!this.ctx) this.setupContext();
    const ctx = this.ctx!;
    const [preludeRes, songRes] = await Promise.all([
      fetch('/audio/prelude.wav'),
      fetch('/audio/rhymes-like-dimes.mp3'),
    ]);
    if (!preludeRes.ok || !songRes.ok) throw new Error('Audio files could not be loaded.');
    const [preludeData, songData] = await Promise.all([preludeRes.arrayBuffer(), songRes.arrayBuffer()]);
    const [prelude, song] = await Promise.all([ctx.decodeAudioData(preludeData), ctx.decodeAudioData(songData)]);
    this.preludeBuffer = prelude;
    this.songBuffer = song;
    this._ready = true;
    this._loading = false;
  }

  private setupContext() {
    const Ctor: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this._muted ? 0 : 0.86;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;
    this.analyser.minDecibels = -85;
    this.analyser.maxDecibels = -14;

    this.preludeBus = ctx.createGain();
    this.preludeBus.gain.value = 1.0;
    this.songBus = ctx.createGain();
    this.songBus.gain.value = 0.95;

    this.preludeBus.connect(this.master);
    this.songBus.connect(this.master);
    this.master.connect(this.analyser);
    this.analyser.connect(ctx.destination);
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  async resumeContext(): Promise<void> {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  getPosition(): number {
    if (!this._playing || !this.ctx) return this.pausedPos;
    return clamp(this.startPos + Math.max(0, this.ctx.currentTime - this.startCtxTime), 0, TL.totalDur);
  }

  private createSource(buffer: AudioBuffer, offset: number, when: number, bus: GainNode) {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    // Short fade-in so a start in the middle of a waveform does not click.
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + 0.008);
    source.connect(gain);
    gain.connect(bus);
    const entry: ActiveSource = { source, gain };
    source.onended = () => {
      try {
        source.disconnect();
        gain.disconnect();
      } catch {
        /* already disconnected */
      }
      this.active = this.active.filter((a) => a !== entry);
    };
    source.start(when, offset);
    this.active.push(entry);
    return entry;
  }

  private schedule(position: number) {
    if (!this.ctx || !this.preludeBuffer || !this.songBuffer) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Fade out anything still sounding from a pause or seek before the new audio begins.
    this.stopActive(0.006, 0.014);

    const when = now + 0.018;
    const pos = clamp(position, 0, TL.totalDur);
    this.startCtxTime = when;
    this.startPos = pos;
    this._playing = true;

    const endOfSong = this.songBuffer.duration;
    if (pos < TL.preludeDur - 0.012) {
      this.createSource(this.preludeBuffer, pos, when, this.preludeBus!);
      const songWhen = when + (TL.preludeDur - pos);
      if (TL.songStart < endOfSong - 0.02) {
        this.createSource(this.songBuffer, TL.songStart, songWhen, this.songBus!);
      }
    } else {
      const songOffset = TL.songStart + (pos - TL.preludeDur);
      if (songOffset < endOfSong - 0.02) {
        this.createSource(this.songBuffer, songOffset, when, this.songBus!);
      } else {
        this._playing = false;
        this.pausedPos = TL.totalDur;
      }
    }
  }

  /**
   * Fade every active source to silence so it reaches zero exactly at `stopAt`.
   * The last `fade` seconds before `stopAt` are the ramp; before that the gain holds.
   */
  private stopActive(fade = 0.02, delay = 0) {
    if (!this.ctx || this.active.length === 0) {
      this.active = [];
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const stopAt = now + Math.max(0, delay);
    const entries = this.active;
    this.active = [];
    for (const { source, gain } of entries) {
      const param = gain.gain;
      const rampStart = Math.max(now, stopAt - fade);
      try {
        if (typeof param.cancelAndHoldAtTime === 'function') {
          param.cancelAndHoldAtTime(rampStart);
        } else {
          param.cancelScheduledValues(now);
          param.setValueAtTime(param.value, now);
          if (rampStart > now) param.setValueAtTime(param.value, rampStart);
        }
        param.linearRampToValueAtTime(0, stopAt);
      } catch {
        /* ignore */
      }
      try {
        source.onended = null;
        source.stop(stopAt + 0.006);
      } catch {
        /* already stopped */
      }
      window.setTimeout(
        () => {
          try {
            source.disconnect();
            gain.disconnect();
          } catch {
            /* ignore */
          }
        },
        (stopAt - now + 0.16) * 1000,
      );
    }
  }

  async play(): Promise<void> {
    if (!this._ready) return;
    await this.resumeContext();
    if (this.pausedPos >= TL.totalDur - 0.04) this.pausedPos = 0;
    this.schedule(this.pausedPos);
  }

  pause(): void {
    if (!this._playing || !this.ctx) return;
    // The fade ends 24 ms from now. Freeze the timeline at that same point,
    // so resuming starts on the very next sample and does not repeat audio.
    const stopIn = 0.024;
    const stopAt = this.ctx.currentTime + stopIn;
    const pos = this.startPos + Math.max(0, stopAt - this.startCtxTime);
    this.pausedPos = clamp(pos, 0, TL.totalDur);
    this._playing = false;
    this.stopActive(0.012, stopIn);
  }

  seek(position: number): void {
    const pos = clamp(position, 0, TL.totalDur);
    if (pos >= TL.totalDur - 0.01) {
      this.stopActive(0.012, 0.02);
      this._playing = false;
      this.pausedPos = TL.totalDur;
      return;
    }
    if (this._playing) {
      this.schedule(pos);
    } else {
      this.pausedPos = pos;
    }
  }

  /** Jump back to zero without starting playback. */
  reset(): void {
    this.stopActive(0.012, 0.02);
    this._playing = false;
    this.pausedPos = 0;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.86, now, 0.025);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }
}
