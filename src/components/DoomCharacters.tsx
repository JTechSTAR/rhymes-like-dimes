import { useEffect, useRef, useState } from 'react';
import { TL } from '../data/experience';

/**
 * Loads the MF DOOM character web components and drives them from the site's
 * own playback clock. The assets in public/characters come from the
 * "mf doom animated character assets" workspace.
 */

const CHARACTERS_SCRIPT = '/characters/mf-doom-characters.js';
const MOUTH_TRACK_URL = '/characters/lipsync-track.json';
const BPM = 100;
const SHAPES = ['r', 'm', 'a', 'e', 'i', 'o', 'u', 'f', 'w'] as const;
const SHAPE_CODES: Record<string, number> = { r: 0, m: 1, a: 2, e: 3, i: 4, o: 5, u: 6, f: 7, w: 8 };

type BreakdownElement = HTMLElementTagNameMap['mf-doom-breakdown'];
type LipSyncElement = HTMLElementTagNameMap['mf-doom-lipsync'];

let charactersPromise: Promise<void> | null = null;

function loadCharacters(): Promise<void> {
  if (typeof window === 'undefined' || !('customElements' in window)) return Promise.resolve();
  if (customElements.get('mf-doom-breakdown') && customElements.get('mf-doom-lipsync')) return Promise.resolve();
  if (!charactersPromise) {
    charactersPromise = new Promise<void>((resolve, reject) => {
      const ready = () => {
        Promise.all([customElements.whenDefined('mf-doom-breakdown'), customElements.whenDefined('mf-doom-lipsync')])
          .then(() => resolve())
          .catch(reject);
      };
      const existing = document.querySelector<HTMLScriptElement>('script[data-doom-characters]');
      if (existing) {
        ready();
        return;
      }
      const script = document.createElement('script');
      script.type = 'module';
      script.src = CHARACTERS_SCRIPT;
      script.dataset.doomCharacters = 'true';
      script.addEventListener('load', ready);
      script.addEventListener('error', () => {
        charactersPromise = null;
        script.remove();
        reject(new Error('The character module could not load.'));
      });
      document.head.appendChild(script);
    });
  }
  return charactersPromise;
}

interface MouthTrack {
  fps: number;
  codes: Uint8Array;
}

let mouthTrackPromise: Promise<MouthTrack | null> | null = null;

function loadMouthTrack(): Promise<MouthTrack | null> {
  if (!mouthTrackPromise) {
    mouthTrackPromise = fetch(MOUTH_TRACK_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ frames?: unknown; fps?: unknown }>;
      })
      .then((data) => {
        if (typeof data.frames !== 'string' || typeof data.fps !== 'number' || !(data.fps > 0)) return null;
        const codes = new Uint8Array(data.frames.length);
        for (let i = 0; i < data.frames.length; i += 1) codes[i] = SHAPE_CODES[data.frames[i]] ?? 0;
        return { fps: data.fps, codes };
      })
      .catch(() => {
        mouthTrackPromise = null;
        return null;
      });
  }
  return mouthTrackPromise;
}

interface CharacterProps {
  playing: boolean;
  className?: string;
}

/** Head-bobbing, chain-swinging DOOM for the three breakdown chapters. */
export function BreakdownDoom({ playing, energy = 1, className }: CharacterProps & { energy?: number }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadCharacters()
      .then(() => {
        if (alive) setReady(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const el = wrapRef.current?.querySelector<BreakdownElement>('mf-doom-breakdown');
    if (!el) return;
    el.bpm = BPM;
    el.energy = energy;
    el.paused = !playing;
  }, [ready, playing, energy]);

  return (
    <div ref={wrapRef} className={`doom-host ${className ?? ''}`} data-ready={ready ? 'true' : 'false'}>
      <mf-doom-breakdown bpm={String(BPM)} energy={String(energy)} />
    </div>
  );
}

/** Close-up DOOM who lip-syncs the finished track from the 24 fps mouth timeline. */
export function LipSyncDoom({ playing, time, className }: CharacterProps & { time: number }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [track, setTrack] = useState<MouthTrack | null>(null);

  useEffect(() => {
    let alive = true;
    loadCharacters()
      .then(() => {
        if (alive) setReady(true);
      })
      .catch(() => {});
    loadMouthTrack().then((loaded) => {
      if (alive) setTrack(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  let shape: string = 'r';
  if (playing && track && time >= TL.preludeDur) {
    const songTime = TL.songStart + (time - TL.preludeDur);
    const frame = Math.min(track.codes.length - 1, Math.max(0, Math.floor(songTime * track.fps)));
    shape = SHAPES[track.codes[frame]] ?? 'r';
  }

  useEffect(() => {
    if (!ready) return;
    const el = wrapRef.current?.querySelector<LipSyncElement>('mf-doom-lipsync');
    if (!el) return;
    el.bpm = BPM;
    el.paused = !playing;
    if (typeof el.setMouth === 'function') el.setMouth(shape);
  }, [ready, playing, shape]);

  return (
    <div ref={wrapRef} className={`doom-host doom-lipsync ${className ?? ''}`} data-ready={ready ? 'true' : 'false'}>
      <mf-doom-lipsync bpm={String(BPM)} mouth={shape} />
    </div>
  );
}
