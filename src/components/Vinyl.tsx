import type { CSSProperties } from 'react';

interface VinylProps {
  spinning?: boolean;
  top: string;
  title: string;
  sub: string;
  labelColor?: string;
  titleColor?: string;
  className?: string;
}

/** A CSS-drawn record: grooves, sheen and a printed centre label. */
export function Vinyl({
  spinning = false,
  top,
  title,
  sub,
  labelColor = '#ff5a2b',
  titleColor = '#12110f',
  className,
}: VinylProps) {
  const style = {
    '--vinyl-label': labelColor,
    '--vinyl-title': titleColor,
  } as CSSProperties;
  return (
    <div className={`vinyl ${spinning ? 'is-spinning' : ''} ${className ?? ''}`} style={style} aria-hidden="true">
      <div className="vinyl-disc">
        <div className="vinyl-grooves" />
        <div className="vinyl-sheen" />
        <div className="vinyl-label">
          <span className="vinyl-label-top">{top}</span>
          <strong className="vinyl-label-title">{title}</strong>
          <span className="vinyl-label-sub">{sub}</span>
          <span className="vinyl-hole" />
        </div>
      </div>
    </div>
  );
}
