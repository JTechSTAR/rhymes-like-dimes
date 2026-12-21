import type { CSSProperties } from 'react';

interface WaveformProps {
  peaks: number[];
  /** Fraction (0-1) of the waveform that has already played. */
  played?: number;
  /** Fraction (0-1) range that should use the accent colour on the base layer. */
  accentRange?: [number, number];
  id: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Lightweight SVG bar waveform. A clipped second copy shows the played portion,
 * so moving the playhead only changes one rectangle width per frame.
 */
export function Waveform({ peaks, played = 0, accentRange, id, className, style }: WaveformProps) {
  const W = 1000;
  const H = 160;
  const n = peaks.length;
  const step = W / n;
  const bw = Math.max(1.4, step * 0.6);
  const maxH = (H - 8) / 2;
  const p = Math.min(1, Math.max(0, played));

  const renderBars = (layer: 'base' | 'played') =>
    peaks.map((value, i) => {
      const h = Math.max(2, Math.min(value, 1.05) * maxH);
      const inAccent = accentRange ? i / n >= accentRange[0] && i / n < accentRange[1] : false;
      const fill =
        layer === 'played' ? 'var(--wf-played)' : inAccent ? 'var(--wf-accent)' : 'var(--wf-base)';
      return (
        <rect
          key={`${layer}-${i}`}
          x={i * step + (step - bw) / 2}
          y={H / 2 - h}
          width={bw}
          height={h * 2}
          rx={Math.min(bw / 2, 1.8)}
          fill={fill}
        />
      );
    });

  return (
    <svg
      className={`waveform ${className ?? ''}`}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {p > 0.0005 && (
        <defs>
          <clipPath id={id}>
            <rect x="0" y="0" width={p * W} height={H} />
          </clipPath>
        </defs>
      )}
      <g>{renderBars('base')}</g>
      {p > 0.0005 && <g clipPath={`url(#${id})`}>{renderBars('played')}</g>}
    </svg>
  );
}
