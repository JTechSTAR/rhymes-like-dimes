/**
 * MF DOOM character web components.
 *
 *   <script type="module" src="./characters/mf-doom-characters.js"></script>
 *   <mf-doom-breakdown bpm="99.38" energy="1"></mf-doom-breakdown>
 *   <mf-doom-lipsync id="doom" mouth="r"></mf-doom-lipsync>
 *
 * Lipsync:
 *   const audio = document.querySelector('audio');
 *   await doom.connect(audio);            // precomputed timeline, live analyser fallback
 *   await doom.connect(audio, { live: true }); // force live analyser for any audio source
 *   doom.setMouth('a');                   // manual shape: r m a e i o u f w
 */

const ASSET_ROOT = new URL('./', import.meta.url);
const assetUrl = (name) => new URL(name, ASSET_ROOT).href;

export const MOUTH_NAMES = Object.freeze(['r', 'm', 'a', 'e', 'i', 'o', 'u', 'f', 'w']);
const DEFAULT_BPM = 99.38;
const TIMELINE_URL = assetUrl('lipsync-track.json');

const MOUTH_ALIASES = Object.freeze({
  rest: 'r', idle: 'r', closed_rest: 'r',
  closed: 'm', m: 'm', b: 'm', p: 'm',
  a: 'a', ah: 'a',
  e: 'e', eh: 'e',
  i: 'i', ee: 'i',
  o: 'o', oh: 'o',
  u: 'u', oo: 'u',
  f: 'f', fv: 'f', v: 'f',
  w: 'w',
});

const MOUTH_CODES = Object.freeze({ r: 0, m: 1, a: 2, e: 3, i: 4, o: 5, u: 6, f: 7, w: 8 });

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function normaliseMouth(value) {
  const key = String(value ?? '').trim().toLowerCase();
  return MOUTH_ALIASES[key] || null;
}

// One AudioContext/MediaElementSource per audio element. A media element can
// only be routed through one MediaElementSource in the whole page.
const audioGraphs = new WeakMap();

function getAudioGraph(audio) {
  const existing = audioGraphs.get(audio);
  if (existing) return existing;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error('Web Audio API is not available in this browser.');

  const ctx = new AudioCtx();
  let source;
  try {
    source = ctx.createMediaElementSource(audio);
  } catch (error) {
    ctx.close().catch(() => {});
    throw new Error('This audio element already has a MediaElementSource. Use the timeline mode or a fresh audio element.');
  }

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.42;
  analyser.minDecibels = -88;
  analyser.maxDecibels = -18;
  source.connect(analyser);
  analyser.connect(ctx.destination);

  const graph = { ctx, source, analyser };
  audioGraphs.set(audio, graph);
  return graph;
}

// ---------------------------------------------------------------------------
// <mf-doom-breakdown> — bobbing head + swinging chain, no audio required
// ---------------------------------------------------------------------------

const BREAKDOWN_STYLES = `
  :host {
    display: block;
    width: min(100%, var(--mf-doom-size, 380px));
    --mf-beat: 0.6037s;
  }
  :host([hidden]) { display: none; }
  .rig {
    position: relative;
    width: 100%;
    aspect-ratio: 600 / 720;
    --mf-tilt: 5deg;
    --mf-lift: -0.55%;
    --mf-dip: 0.7%;
    --mf-swing: 8deg;
    --mf-sway: 1.2deg;
    --mf-shift: 0.28%;
  }
  .layer {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
    user-select: none;
    -webkit-user-drag: none;
    will-change: transform;
  }
  .body {
    z-index: 1;
    transform-origin: 50% 77.78%;
    animation: mf-body calc(var(--mf-beat) * 2) cubic-bezier(.37, 0, .63, 1) infinite;
  }
  .chain {
    z-index: 2;
    transform-origin: 50% 48.61%;
    animation: mf-chain calc(var(--mf-beat) * 2) cubic-bezier(.45, .05, .55, .95) infinite;
  }
  .head {
    z-index: 3;
    transform-origin: 50% 48.61%;
    animation: mf-head calc(var(--mf-beat) * 2) cubic-bezier(.37, 0, .63, 1) infinite;
  }
  .rig.is-paused .layer { animation-play-state: paused; }

  @keyframes mf-head {
    0%, 50%, 100% { transform: translateY(var(--mf-dip)) rotate(0deg); }
    25% { transform: translateY(var(--mf-lift)) rotate(var(--mf-tilt)); }
    75% { transform: translateY(var(--mf-lift)) rotate(calc(var(--mf-tilt) * -1)); }
  }
  @keyframes mf-chain {
    0%, 100% { transform: rotate(calc(var(--mf-swing) * -1)); }
    50% { transform: rotate(var(--mf-swing)); }
  }
  @keyframes mf-body {
    0%, 50%, 100% { transform: translateY(var(--mf-shift)) rotate(0deg); }
    25% { transform: translateY(0) rotate(calc(var(--mf-sway) * -1)); }
    75% { transform: translateY(0) rotate(var(--mf-sway)); }
  }
  @media (prefers-reduced-motion: reduce) {
    .layer { animation: none !important; }
  }
`;

export class MFDoomBreakdown extends HTMLElement {
  static get observedAttributes() {
    return ['bpm', 'energy', 'paused'];
  }

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${BREAKDOWN_STYLES}</style>
      <div class="rig" part="rig" role="img" aria-label="MF DOOM bobbing his head and swinging his gold chain">
        <img class="layer body" part="body" src="${assetUrl('breakdown-body.svg')}" alt="" draggable="false">
        <img class="layer chain" part="chain" src="${assetUrl('breakdown-chain.svg')}" alt="" draggable="false">
        <img class="layer head" part="head" src="${assetUrl('breakdown-head.svg')}" alt="" draggable="false">
      </div>`;
    this._rig = root.querySelector('.rig');
    this._bpm = DEFAULT_BPM;
    this._energy = 1;
  }

  connectedCallback() {
    if (!this.hasAttribute('bpm')) this.setAttribute('bpm', String(DEFAULT_BPM));
    if (!this.hasAttribute('energy')) this.setAttribute('energy', '1');
    this._applyBpm(this._bpm);
    this._applyEnergy(this._energy);
    this._applyPaused(this.hasAttribute('paused'));
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    if (name === 'bpm') this._applyBpm(Number(newValue));
    if (name === 'energy') this._applyEnergy(Number(newValue));
    if (name === 'paused') this._applyPaused(newValue !== null);
  }

  get bpm() { return this._bpm; }
  set bpm(value) {
    const next = String(clamp(Number(value) || DEFAULT_BPM, 40, 220));
    if (this.getAttribute('bpm') !== next) this.setAttribute('bpm', next);
    else this._applyBpm(Number(next));
  }

  /** Groove intensity. 1 is the normal loop, 0.4 is a subtle nod, 1.6 is wild. */
  get energy() { return this._energy; }
  set energy(value) {
    const next = String(clamp(Number.isFinite(Number(value)) ? Number(value) : 1, 0.2, 1.6));
    if (this.getAttribute('energy') !== next) this.setAttribute('energy', next);
    else this._applyEnergy(Number(next));
  }

  get paused() { return this.hasAttribute('paused'); }
  set paused(value) {
    if (this.hasAttribute('paused') !== Boolean(value)) this.toggleAttribute('paused', Boolean(value));
    else this._applyPaused(Boolean(value));
  }

  _applyBpm(value) {
    this._bpm = clamp(Number.isFinite(value) && value > 0 ? value : DEFAULT_BPM, 40, 220);
    this.style.setProperty('--mf-beat', `${(60 / this._bpm).toFixed(4)}s`);
  }

  _applyEnergy(value) {
    const e = clamp(Number.isFinite(value) ? value : 1, 0.2, 1.6);
    this._energy = e;
    this._rig.style.setProperty('--mf-tilt', `${(5 * e).toFixed(2)}deg`);
    this._rig.style.setProperty('--mf-lift', `${(-0.55 * e).toFixed(3)}%`);
    this._rig.style.setProperty('--mf-dip', `${(0.7 * e).toFixed(3)}%`);
    this._rig.style.setProperty('--mf-swing', `${(8 * e).toFixed(2)}deg`);
    this._rig.style.setProperty('--mf-sway', `${(1.2 * e).toFixed(2)}deg`);
    this._rig.style.setProperty('--mf-shift', `${(0.28 * e).toFixed(3)}%`);
  }

  _applyPaused(paused) {
    this._rig.classList.toggle('is-paused', Boolean(paused));
  }
}

// ---------------------------------------------------------------------------
// <mf-doom-lipsync> — lipsync close-up driven by the track timeline or Web Audio
// ---------------------------------------------------------------------------

const LIPSYNC_STYLES = `
  :host {
    display: block;
    width: min(100%, var(--mf-doom-size, 420px));
    --mf-beat: 0.6037s;
  }
  :host([hidden]) { display: none; }
  .rig {
    position: relative;
    width: 100%;
    aspect-ratio: 600 / 720;
    --mf-groove: 1.1deg;
    transform-origin: 50% 86%;
    animation: mf-lip-groove calc(var(--mf-beat) * 2) ease-in-out infinite;
    will-change: transform;
  }
  .rig.is-paused { animation-play-state: paused; }
  .layer {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
    user-select: none;
    -webkit-user-drag: none;
  }
  .base { z-index: 1; }
  .mouth { z-index: 2; }
  @keyframes mf-lip-groove {
    0%, 100% { transform: translateY(0.2%) rotate(calc(var(--mf-groove) * -1)); }
    50% { transform: translateY(-0.3%) rotate(var(--mf-groove)); }
  }
  @media (prefers-reduced-motion: reduce) {
    .rig { animation: none !important; }
  }
`;

export class MFDoomLipSync extends HTMLElement {
  static get observedAttributes() {
    return ['mouth', 'bpm', 'paused'];
  }

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${LIPSYNC_STYLES}</style>
      <div class="rig" part="rig" data-mouth="r" role="img" aria-label="MF DOOM lip-syncing the lyrics">
        <img class="layer base" part="base" src="${assetUrl('lipsync-doom-base.svg')}" alt="" draggable="false">
        <img class="layer mouth" part="mouth" src="${assetUrl('mouths/r.svg')}" alt="" draggable="false">
      </div>`;
    this._rig = root.querySelector('.rig');
    this._mouthImg = root.querySelector('.mouth');
    this._mouth = 'r';
    this._source = 'manual';
    this._audio = null;
    this._mode = null;
    this._timeline = null;
    this._raf = 0;
    this._wasPlaying = false;
    this._lastChangeAt = 0;
    this._onPlay = () => {
      if (!this._audio) return;
      const graph = audioGraphs.get(this._audio);
      if (graph && graph.ctx.state === 'suspended') graph.ctx.resume().catch(() => {});
    };
    this._preloaded = MOUTH_NAMES.map((name) => {
      const image = new Image();
      image.src = assetUrl(`mouths/${name}.svg`);
      return image;
    });
  }

  connectedCallback() {
    if (!this.hasAttribute('bpm')) this.setAttribute('bpm', String(DEFAULT_BPM));
    if (!this.hasAttribute('mouth')) this.setAttribute('mouth', 'r');
    this._applyBpm(this._bpm);
    this._applyPaused(this.hasAttribute('paused'));
  }

  disconnectedCallback() {
    this.disconnect();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    if (name === 'mouth') {
      const next = normaliseMouth(newValue) || 'r';
      if (next !== this._mouth || this._mouthImg.getAttribute('src') !== assetUrl(`mouths/${next}.svg`)) {
        this._renderMouth(next, 'manual');
      }
    }
    if (name === 'bpm') this._applyBpm(Number(newValue));
    if (name === 'paused') this._applyPaused(newValue !== null);
  }

  /** Current mouth shape code: r m a e i o u f w. */
  get mouth() { return this._mouth; }
  set mouth(value) {
    this.setMouth(value);
  }

  get bpm() { return this._bpm ?? DEFAULT_BPM; }
  set bpm(value) {
    const next = String(clamp(Number(value) || DEFAULT_BPM, 40, 220));
    if (this.getAttribute('bpm') !== next) this.setAttribute('bpm', next);
    else this._applyBpm(Number(next));
  }

  get paused() { return this.hasAttribute('paused'); }
  set paused(value) {
    if (this.hasAttribute('paused') !== Boolean(value)) this.toggleAttribute('paused', Boolean(value));
    else this._applyPaused(Boolean(value));
  }

  /** How the mouth is currently driven: 'timeline', 'live', 'manual' or null. */
  get mode() { return this._mode; }

  /** True while audio is connected and playing. */
  get isSyncing() {
    return Boolean(this._audio && this._mode && !this._audio.paused && !this._audio.ended);
  }

  /** Set one of the nine mouth shapes by hand. Unknown shapes fall back to 'r'. */
  setMouth(value) {
    const next = normaliseMouth(value) || 'r';
    this._renderMouth(next, 'manual');
    return next;
  }

  _applyBpm(value) {
    this._bpm = clamp(Number.isFinite(value) && value > 0 ? value : DEFAULT_BPM, 40, 220);
    this.style.setProperty('--mf-beat', `${(60 / this._bpm).toFixed(4)}s`);
  }

  _applyPaused(paused) {
    this._rig.classList.toggle('is-paused', Boolean(paused));
  }

  _renderMouth(shape, source) {
    const previous = this._mouth;
    this._mouth = shape;
    this._source = source;
    const url = assetUrl(`mouths/${shape}.svg`);
    if (this._mouthImg.getAttribute('src') !== url) this._mouthImg.setAttribute('src', url);
    this._rig.dataset.mouth = shape;
    if (previous !== shape) {
      this.dispatchEvent(new CustomEvent('mouthchange', {
        bubbles: true,
        composed: true,
        detail: { mouth: shape, previous, source },
      }));
    }
  }

  _autoMouth(shape, { holdMs = 0 } = {}) {
    if (shape === this._mouth) return;
    const now = performance.now();
    if (holdMs > 0 && this._mode === 'live' && now - this._lastChangeAt < holdMs) return;
    this._lastChangeAt = now;
    this._renderMouth(shape, this._mode);
  }

  /**
   * Start lip-syncing to an audio element.
   *
   * By default this uses characters/lipsync-track.json (timed for the bundled
   * "Rhymes Like Dimes" track) and falls back to a live Web Audio analyser.
   * Pass { live: true } to always use the analyser, or { timelineUrl } to use a
   * different precomputed track. Pass { timelineUrl: false } to skip fetching.
   *
   * @returns {Promise<'timeline'|'live'|'unavailable'>}
   */
  async connect(audio, options = {}) {
    if (!(audio instanceof HTMLMediaElement)) {
      throw new TypeError('mf-doom-lipsync.connect(audio) needs an <audio> or <video> element.');
    }
    this.disconnect();
    this._audio = audio;
    this._wasPlaying = !audio.paused && !audio.ended;
    audio.addEventListener('play', this._onPlay);

    let timeline = null;
    if (!options.live && options.timelineUrl !== false) {
      const url = options.timelineUrl || TIMELINE_URL;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        timeline = this._parseTimeline(await response.json());
      } catch (error) {
        console.warn('[mf-doom-lipsync] Timeline unavailable, using live audio analysis.', error);
      }
    }

    // connect() is async; the caller may have disconnected in the meantime.
    if (this._audio !== audio) return this._mode || 'unavailable';

    if (timeline) {
      this._timeline = timeline;
      this._mode = 'timeline';
    } else {
      try {
        getAudioGraph(audio);
        this._mode = 'live';
      } catch (error) {
        console.warn('[mf-doom-lipsync]', error);
        this._mode = 'unavailable';
      }
    }

    this._lastChangeAt = 0;
    this._raf = requestAnimationFrame(this._tick);
    return this._mode;
  }

  /** Stop syncing. The audio element keeps playing normally. */
  disconnect() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this._audio) this._audio.removeEventListener('play', this._onPlay);
    this._audio = null;
    this._timeline = null;
    this._mode = null;
    this._wasPlaying = false;
    this._setRest();
  }

  _setRest() {
    if (this._mouth !== 'r') this._renderMouth('r', 'manual');
  }

  _parseTimeline(data) {
    if (!data || typeof data.frames !== 'string' || !Number.isFinite(data.fps) || data.fps <= 0) return null;
    const frames = data.frames;
    const codes = new Uint8Array(frames.length);
    for (let i = 0; i < frames.length; i++) {
      const code = MOUTH_CODES[frames[i]];
      codes[i] = code === undefined ? 0 : code;
    }
    return { fps: data.fps, codes, duration: Number(data.duration) || frames.length / data.fps, offset: Number(data.offset) || 0 };
  }

  _tick = () => {
    const audio = this._audio;
    if (!audio) return;
    this._raf = requestAnimationFrame(this._tick);

    const playing = !audio.paused && !audio.ended && audio.readyState >= 2;
    if (!playing) {
      // Close the mouth on a play → pause/end transition. A manual mouth set
      // while paused is left alone so shapes can be inspected.
      if (this._wasPlaying) {
        this._wasPlaying = false;
        this._autoMouth('r');
      }
      return;
    }

    this._wasPlaying = true;

    if (this._mode === 'timeline' && this._timeline) {
      const { fps, codes, offset } = this._timeline;
      const frame = Math.floor((audio.currentTime + offset) * fps);
      this._autoMouth(MOUTH_NAMES[codes[clamp(frame, 0, codes.length - 1)]] || 'r');
      return;
    }

    if (this._mode === 'live') {
      const graph = audioGraphs.get(audio);
      if (!graph) return;
      if (graph.ctx.state === 'suspended') graph.ctx.resume().catch(() => {});
      this._autoMouth(this._analyse(graph.analyser), { holdMs: 58 });
    }
  };

  /** Map live audio energy and spectral shape to one of the nine mouth shapes. */
  _analyse(analyser) {
    const freq = this._freq || (this._freq = new Uint8Array(analyser.frequencyBinCount));
    const wave = this._wave || (this._wave = new Uint8Array(analyser.fftSize));
    analyser.getByteFrequencyData(freq);
    analyser.getByteTimeDomainData(wave);

    const sampleRate = analyser.context.sampleRate;
    const binHz = sampleRate / analyser.fftSize;
    const band = (fromHz, toHz) => {
      const from = Math.max(1, Math.floor(fromHz / binHz));
      const to = Math.min(freq.length, Math.ceil(toHz / binHz));
      let sum = 0;
      for (let i = from; i < to; i++) sum += freq[i];
      return sum / Math.max(1, to - from) / 255;
    };

    let sumSquares = 0;
    for (let i = 0; i < wave.length; i++) {
      const v = (wave[i] - 128) / 128;
      sumSquares += v * v;
    }
    const rms = Math.sqrt(sumSquares / wave.length);

    const body = band(260, 950);
    const high = band(950, 2800);
    const sib = band(2800, 7000);
    const level = 0.55 * body + 0.32 * high + 0.13 * sib;

    if (rms < 0.026 || level < 0.2) return 'm';

    const bright = high / (body + high + 0.001);
    if (sib > 0.44 && bright > 0.42) return level > 0.54 ? 'i' : 'f';
    if (bright > 0.45) return level > 0.5 ? 'e' : 'i';
    if (bright < 0.29) {
      if (level > 0.5) return 'o';
      return level > 0.3 ? 'u' : 'w';
    }
    if (level > 0.56) return 'a';
    if (level > 0.44) return 'e';
    return level > 0.32 ? 'u' : 'm';
  }
}

if (!customElements.get('mf-doom-breakdown')) customElements.define('mf-doom-breakdown', MFDoomBreakdown);
if (!customElements.get('mf-doom-lipsync')) customElements.define('mf-doom-lipsync', MFDoomLipSync);
