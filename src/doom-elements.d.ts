import type { DetailedHTMLProps, HTMLAttributes } from 'react';

interface DoomBreakdownAttributes extends DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> {
  bpm?: string | number;
  energy?: string | number;
  paused?: boolean;
}

interface DoomLipSyncAttributes extends DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> {
  bpm?: string | number;
  mouth?: string;
  paused?: boolean;
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'mf-doom-breakdown': DoomBreakdownAttributes;
      'mf-doom-lipsync': DoomLipSyncAttributes;
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'mf-doom-breakdown': HTMLElement & {
      bpm: number;
      energy: number;
      paused: boolean;
    };
    'mf-doom-lipsync': HTMLElement & {
      bpm: number;
      paused: boolean;
      mouth: string;
      setMouth: (value: string) => string;
    };
  }
}
