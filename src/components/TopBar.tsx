import { BookOpen, RotateCcw } from 'lucide-react';
import { CHAPTERS, type Chapter } from '../data/experience';

interface TopBarProps {
  chapter: Chapter;
  chapterIndex: number;
  onChapter: (index: number) => void;
  onOpenNotes: () => void;
  onRestart: () => void;
}

export function TopBar({ chapter, chapterIndex, onChapter, onOpenNotes, onRestart }: TopBarProps) {
  return (
    <header className={`topbar topbar--${chapter.tone}`}>
      <button type="button" className="brand brand-button" onClick={onRestart} aria-label="Back to the cover">
        <span className="brand-mark" aria-hidden="true">
          <span />
        </span>
        <span className="brand-name">Flip Notes</span>
      </button>

      <nav className="chapter-nav" aria-label="Chapters">
        {CHAPTERS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            className={`chapter-tab ${i === chapterIndex ? 'is-active' : ''} ${i < chapterIndex ? 'is-past' : ''}`}
            onClick={() => onChapter(i)}
            aria-current={i === chapterIndex ? 'step' : undefined}
          >
            <span className="chapter-tab-num">{c.n}</span>
            <span className="chapter-tab-label">{c.short}</span>
          </button>
        ))}
      </nav>

      <div className="topbar-tools">
        <button type="button" className="topbar-btn topbar-btn-notes" onClick={onOpenNotes}>
          <BookOpen size={15} aria-hidden="true" />
          <span>Liner notes</span>
          <span className="topbar-count">13</span>
        </button>
        <button type="button" className="topbar-btn topbar-btn-restart" onClick={onRestart}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>Cover</span>
        </button>
      </div>
    </header>
  );
}
