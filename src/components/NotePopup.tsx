import { BookOpen, X } from 'lucide-react';
import type { Note } from '../data/experience';

interface NotePopupProps {
  note: Note | null;
  index: number;
  onDismiss: (id: string) => void;
  onOpenNotes: () => void;
}

/** A small archival card that slides in while its moment is on screen. */
export function NotePopup({ note, index, onDismiss, onOpenNotes }: NotePopupProps) {
  if (!note) return null;
  return (
    <aside className="note-pop" key={note.id} aria-label="Field note">
      <div className="note-pop-pin" aria-hidden="true" />
      <div className="note-pop-head">
        <span className="note-pop-kicker">
          <span className="note-pop-num">Note {String(index + 1).padStart(2, '0')}</span>
          {note.kicker}
        </span>
        <div className="note-pop-tools">
          <button type="button" className="note-pop-icon" onClick={onOpenNotes} aria-label="Open all liner notes">
            <BookOpen size={14} />
          </button>
          <button
            type="button"
            className="note-pop-icon"
            onClick={() => onDismiss(note.id)}
            aria-label="Dismiss this note"
          >
            <X size={15} />
          </button>
        </div>
      </div>
      <h3 className="note-pop-title">{note.title}</h3>
      <p className="note-pop-body">{note.body}</p>
      {note.source && <p className="note-pop-source">{note.source}</p>}
    </aside>
  );
}
