import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, BookOpen, RotateCcw } from 'lucide-react';
import { AudioEngine } from './audio/engine';
import {
  CHAPTERS,
  NOTES,
  TL,
  chapterIndexAt,
  formatTime,
  type Note,
} from './data/experience';
import { AssembleScene } from './components/AssembleScene';
import { ChopScene } from './components/ChopScene';
import { Cover } from './components/Cover';
import { NotePopup } from './components/NotePopup';
import { NotesDrawer } from './components/NotesDrawer';
import { RecordScene } from './components/RecordScene';
import { SourceScene } from './components/SourceScene';
import { TopBar } from './components/TopBar';
import { Transport } from './components/Transport';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function App() {
  const engineRef = useRef<AudioEngine | null>(null);
  if (!engineRef.current) engineRef.current = new AudioEngine();
  const engine = engineRef.current;

  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  const getAnalyser = useCallback(() => engine.getAnalyser(), [engine]);

  // Start loading both recordings as soon as the cover appears.
  useEffect(() => {
    let alive = true;
    engine
      .load()
      .then(() => {
        if (!alive) return;
        setReady(true);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Could not load the audio.');
        setLoading(false);
        setReady(false);
      });
    return () => {
      alive = false;
    };
  }, [engine]);

  // Drive the timeline from the AudioContext clock while playing.
  useEffect(() => {
    if (!started || !playing) return;
    let raf = 0;
    const tick = () => {
      const p = engine.getPosition();
      if (p >= TL.totalDur - 0.035) {
        engine.pause();
        setPosition(TL.totalDur);
        setPlaying(false);
        setEnded(true);
        return;
      }
      setPosition(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, playing, engine]);

  const handleStart = useCallback(async () => {
    if (starting) return;
    setStarting(true);
    setError(null);
    try {
      if (!engine.ready) await engine.load();
      await engine.resumeContext();
      engine.reset();
      setDismissed(new Set());
      setEnded(false);
      setPosition(0);
      await engine.play();
      setPlaying(true);
      setStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start playback.');
      setPlaying(false);
    } finally {
      setStarting(false);
      setLoading(engine.loading);
      setReady(engine.ready);
    }
  }, [engine, starting]);

  const seek = useCallback(
    (target: number) => {
      const pos = clamp(target, 0, TL.totalDur);
      engine.seek(pos);
      setPosition(pos);
      if (pos >= TL.totalDur - 0.02) {
        setEnded(true);
        setPlaying(false);
      } else {
        setEnded(false);
      }
    },
    [engine],
  );

  const togglePlay = useCallback(async () => {
    if (!started) return;
    if (playing) {
      engine.pause();
      setPosition(engine.getPosition());
      setPlaying(false);
      return;
    }
    if (ended || engine.getPosition() >= TL.totalDur - 0.05) {
      engine.seek(0);
      setPosition(0);
      setEnded(false);
      setDismissed(new Set());
    }
    await engine.play();
    setPlaying(true);
  }, [started, playing, ended, engine]);

  const goChapter = useCallback(
    (index: number) => {
      const c = CHAPTERS[clamp(index, 0, CHAPTERS.length - 1)];
      seek(c.start + (c.id === 'record' ? 0.02 : 0));
    },
    [seek],
  );

  const prevChapter = useCallback(() => {
    const idx = chapterIndexAt(position);
    const c = CHAPTERS[idx];
    if (idx === 0 || position - c.start > 2.5) seek(c.start);
    else seek(CHAPTERS[idx - 1].start);
  }, [position, seek]);

  const nextChapter = useCallback(() => {
    const idx = chapterIndexAt(position);
    if (idx < CHAPTERS.length - 1) seek(CHAPTERS[idx + 1].start);
    else seek(TL.totalDur);
  }, [position, seek]);

  const toggleMute = useCallback(() => {
    setMuted(engine.toggleMute());
  }, [engine]);

  const backToCover = useCallback(() => {
    engine.pause();
    engine.reset();
    setPlaying(false);
    setPosition(0);
    setEnded(false);
    setDismissed(new Set());
    setNotesOpen(false);
    setStarted(false);
  }, [engine]);

  const dismissNote = useCallback((id: string) => {
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const jumpToNote = useCallback(
    (time: number) => {
      const note = NOTES.find((n) => Math.abs(n.time + 0.2 - time) < 0.02);
      if (note) {
        setDismissed((prev) => {
          if (!prev.has(note.id)) return prev;
          const next = new Set(prev);
          next.delete(note.id);
          return next;
        });
      }
      seek(time);
    },
    [seek],
  );

  // Keyboard shortcuts: space = play/pause, arrows = skip, N = notes, M = mute.
  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable === true;
      if (typing) return;

      if (e.key === 'Escape') {
        if (notesOpen) {
          e.preventDefault();
          setNotesOpen(false);
        }
        return;
      }

      if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setNotesOpen((v) => !v);
        return;
      }

      if (notesOpen) return;

      if (e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        void togglePlay();
        return;
      }

      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        toggleMute();
        return;
      }

      const onScrubber = target?.closest('.scrubber') !== null && target?.closest('.scrubber') !== undefined;
      if (onScrubber || tag === 'BUTTON' || tag === 'A') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        seek(engine.getPosition() + 5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seek(engine.getPosition() - 5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, notesOpen, togglePlay, toggleMute, seek, engine]);

  const chapterIndex = chapterIndexAt(position);
  const chapter = CHAPTERS[chapterIndex];

  const activeNote: Note | null = useMemo(
    () => NOTES.find((n) => position >= n.time && position < n.time + n.display && !dismissed.has(n.id)) ?? null,
    [position, dismissed],
  );
  const activeNoteIndex = activeNote ? NOTES.findIndex((n) => n.id === activeNote.id) : -1;

  if (!started) {
    return (
      <Cover
        onStart={() => void handleStart()}
        loading={loading || starting}
        ready={ready}
        error={error}
      />
    );
  }

  const experienceStyle = {
    '--scene-bg': chapter.bg,
    backgroundColor: chapter.bg,
  } as CSSProperties;

  return (
    <div className={`experience tone-${chapter.tone}`} style={experienceStyle}>
      <TopBar
        chapter={chapter}
        chapterIndex={chapterIndex}
        onChapter={goChapter}
        onOpenNotes={() => setNotesOpen(true)}
        onRestart={backToCover}
      />

      <main className="stage">
        <div className={`stage-inner stage-inner--${chapter.id}`} key={chapter.id}>
          {chapter.id === 'source' && <SourceScene time={position} playing={playing} getAnalyser={getAnalyser} />}
          {chapter.id === 'chop' && <ChopScene time={position} playing={playing} getAnalyser={getAnalyser} />}
          {chapter.id === 'assemble' && <AssembleScene time={position} playing={playing} getAnalyser={getAnalyser} />}
          {chapter.id === 'record' && <RecordScene time={position} playing={playing} getAnalyser={getAnalyser} />}
        </div>

        <NotePopup
          note={activeNote}
          index={activeNoteIndex}
          onDismiss={dismissNote}
          onOpenNotes={() => setNotesOpen(true)}
        />

        {ended && (
          <div className="end-card" role="dialog" aria-modal="true" aria-labelledby="end-title">
            <div className="end-card-inner">
              <span className="eyebrow dark">End of side A</span>
              <h2 id="end-title" className="display end-title">
                That’s <em>the record.</em>
              </h2>
              <p>
                One synth solo, four cuts and a loop. You just heard {formatTime(TL.totalDur)} of source, process and
                finished song.
              </p>
              <div className="end-actions">
                <button type="button" className="end-btn end-btn-primary" onClick={() => void togglePlay()}>
                  <RotateCcw size={17} aria-hidden="true" />
                  Run it back
                </button>
                <button type="button" className="end-btn" onClick={() => setNotesOpen(true)}>
                  <BookOpen size={17} aria-hidden="true" />
                  Read the liner notes
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <Transport
        position={position}
        playing={playing}
        ended={ended}
        muted={muted}
        chapterIndex={chapterIndex}
        onTogglePlay={() => void togglePlay()}
        onSeek={seek}
        onPrevChapter={prevChapter}
        onNextChapter={nextChapter}
        onToggleMute={toggleMute}
      />

      <NotesDrawer open={notesOpen} onClose={() => setNotesOpen(false)} onJump={jumpToNote} />
    </div>
  );
}
