import { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import {
  CHAPTERS,
  NOTES,
  SOURCES,
  TL,
  formatTime,
  type Note,
} from '../data/experience';

interface NotesDrawerProps {
  open: boolean;
  onClose: () => void;
  onJump: (time: number) => void;
}

const CHAPTER_COPY: Record<string, string> = {
  source: 'The original record',
  chop: 'Cut into four',
  assemble: 'Locked to the grid',
  record: 'The finished song',
};

export function NotesDrawer({ open, onClose, onJump }: NotesDrawerProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => closeRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const jump = (note: Note) => {
    onJump(Math.max(0, note.time + 0.2));
    onClose();
  };

  return (
    <div className={`drawer-layer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <button type="button" className="drawer-backdrop" onClick={onClose} tabIndex={open ? 0 : -1} aria-label="Close liner notes" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Liner notes">
        <header className="drawer-head">
          <div>
            <span className="eyebrow dark drawer-eyebrow">Field notes · {NOTES.length} entries</span>
            <h2 className="drawer-title">Liner notes</h2>
          </div>
          <button ref={closeRef} type="button" className="drawer-close" onClick={onClose} aria-label="Close liner notes">
            <X size={20} />
          </button>
        </header>

        <div className="drawer-body">
          <p className="drawer-intro">
            Optional reading. Each note pops up as the story reaches it. Jump to any moment, or stay with the music.
          </p>

          {CHAPTERS.map((chapter) => {
            const notes = NOTES.filter((n) => n.chapter === chapter.id);
            return (
              <section className="drawer-section" key={chapter.id}>
                <div className="drawer-section-head">
                  <span className="drawer-section-num">{chapter.n}</span>
                  <h3>{CHAPTER_COPY[chapter.id]}</h3>
                  <span className="drawer-section-time">{formatTime(chapter.end - chapter.start)}</span>
                </div>
                <ol className="drawer-list">
                  {notes.map((note) => {
                    const index = NOTES.findIndex((n) => n.id === note.id);
                    return (
                      <li key={note.id}>
                        <article className="drawer-note">
                          <div className="drawer-note-meta">
                            <span>Note {String(index + 1).padStart(2, '0')} · {note.kicker}</span>
                            <button type="button" className="drawer-jump" onClick={() => jump(note)}>
                              {formatTime(note.time)}
                              <ArrowUpRight size={13} aria-hidden="true" />
                              <span className="sr-only"> — jump to “{note.title}”</span>
                            </button>
                          </div>
                          <h4>{note.title}</h4>
                          <p>{note.body}</p>
                          {note.source && <p className="drawer-note-source">{note.source}</p>}
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}

          <section className="drawer-section drawer-sources">
            <div className="drawer-section-head">
              <span className="drawer-section-num">+</span>
              <h3>Sources &amp; further reading</h3>
            </div>
            <ul className="source-list">
              {SOURCES.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noreferrer noopener">
                    <span>{s.label}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="drawer-credit">
              Audio: the supplied recordings of “One Hundred Ways” and “Rhymes Like Dimes.” The prelude was edited from
              those files: {formatTime(TL.preludeDur)} of source, cuts, a bare loop, then the same loop with the drums
              taken from the record, followed by the finished song from {TL.songStart.toFixed(2)}s. Tempo, speed and
              pitch figures come from analysis of these files.
            </p>
            <p className="drawer-credit">
              Unofficial, non-commercial listening guide. All recordings and compositions belong to their respective
              owners. Made for fans who like to hear how the seams are sewn.
            </p>
          </section>
        </div>
      </aside>
    </div>
  );
}
