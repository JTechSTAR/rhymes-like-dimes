import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { CHAPTERS, NOTES, chapterAt, formatTime, TL } from '../data/experience';

interface TransportProps {
  position: number;
  playing: boolean;
  ended: boolean;
  muted: boolean;
  chapterIndex: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onToggleMute: () => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function Transport({
  position,
  playing,
  ended,
  muted,
  chapterIndex,
  onTogglePlay,
  onSeek,
  onPrevChapter,
  onNextChapter,
  onToggleMute,
}: TransportProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);

  const total = TL.totalDur;
  const displayPos = drag ?? position;
  const pct = clamp(displayPos / total, 0, 1) * 100;
  const chapter = chapterAt(displayPos);
  const activeChapter = CHAPTERS[chapterIndex] ?? chapter;

  const posFromPointer = (clientX: number) => {
    const el = barRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return clamp((clientX - rect.left) / rect.width, 0, 1) * total;
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = posFromPointer(e.clientX);
    dragRef.current = p;
    setDrag(p);
    e.currentTarget.focus({ preventScroll: true });
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current === null) return;
    const p = posFromPointer(e.clientX);
    dragRef.current = p;
    setDrag(p);
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current === null) return;
    const p = posFromPointer(e.clientX);
    dragRef.current = null;
    setDrag(null);
    onSeek(p);
  };

  const cancelDrag = () => {
    if (dragRef.current === null) return;
    dragRef.current = null;
    setDrag(null);
  };

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    let target: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') target = displayPos + 5;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') target = displayPos - 5;
    if (e.key === 'Home') target = 0;
    if (e.key === 'End') target = total - 0.5;
    if (e.key === 'PageUp') target = displayPos + 30;
    if (e.key === 'PageDown') target = displayPos - 30;
    if (target !== null) {
      e.preventDefault();
      onSeek(clamp(target, 0, total - 0.05));
    }
  };

  return (
    <footer className={`transport-wrap transport-wrap--${activeChapter.tone}`}>
      <div className="transport" role="group" aria-label="Playback controls">
        <div className="transport-controls">
          <button type="button" className="t-btn t-btn-small" onClick={onPrevChapter} aria-label="Previous chapter" title="Previous chapter">
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button
            type="button"
            className="t-btn t-btn-play"
            onClick={onTogglePlay}
            aria-label={ended ? 'Replay from the start' : playing ? 'Pause' : 'Play'}
            title={ended ? 'Replay' : playing ? 'Pause (space)' : 'Play (space)'}
          >
            {ended ? (
              <RotateCcw size={21} />
            ) : playing ? (
              <Pause size={21} fill="currentColor" />
            ) : (
              <Play size={21} fill="currentColor" />
            )}
          </button>
          <button type="button" className="t-btn t-btn-small" onClick={onNextChapter} aria-label="Next chapter" title="Next chapter">
            <SkipForward size={17} fill="currentColor" />
          </button>
        </div>

        <div className="transport-main">
          <div className="transport-readout">
            <span className="transport-chapter">
              <b>{activeChapter.n}</b>
              {activeChapter.label}
            </span>
            <span className="transport-time" aria-live="off">
              {formatTime(displayPos)} <i>/ {formatTime(total)}</i>
            </span>
          </div>

          <div
            ref={barRef}
            className="scrubber"
            role="slider"
            tabIndex={0}
            aria-label="Timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(total)}
            aria-valuenow={Math.round(displayPos)}
            aria-valuetext={`${formatTime(displayPos)} of ${formatTime(total)}, ${chapter.label}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={cancelDrag}
            onKeyDown={handleKey}
          >
            <div className="scrub-track">
              {CHAPTERS.map((c) => (
                <span
                  key={c.id}
                  className={`scrub-chapter scrub-chapter--${c.tone}`}
                  style={{ left: `${(c.start / total) * 100}%`, width: `${((c.end - c.start) / total) * 100}%` }}
                />
              ))}
              <span className="scrub-fill" style={{ width: `${pct}%` }} />
              {CHAPTERS.slice(1).map((c) => (
                <span key={c.id} className="scrub-cut" style={{ left: `${(c.start / total) * 100}%` }} />
              ))}
              {NOTES.map((n) => (
                <span
                  key={n.id}
                  className={`scrub-note ${displayPos >= n.time && displayPos < n.time + n.display ? 'is-near' : ''}`}
                  style={{ left: `${(n.time / total) * 100}%` }}
                />
              ))}
              <span className="scrub-thumb" style={{ left: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="transport-side">
          <span className="transport-key" aria-hidden="true">
            space
          </span>
          <button
            type="button"
            className="t-btn t-btn-small"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            aria-pressed={muted}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </div>
    </footer>
  );
}
