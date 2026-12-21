import { Headphones, LoaderCircle, Play } from 'lucide-react';
import { COVER_RUNTIME } from '../data/experience';
import { Vinyl } from './Vinyl';

interface CoverProps {
  onStart: () => void;
  loading: boolean;
  ready: boolean;
  error: string | null;
}

const MARQUEE_ITEMS = [
  'ONE HUNDRED WAYS',
  'QUINCY JONES · 1981',
  'GREG PHILLINGANES · SYNTH',
  '90.7 BPM',
  'CHOPPED',
  'PITCHED UP',
  '100 BPM',
  'RHYMES LIKE DIMES',
  'MF DOOM · 1999',
  'OPERATION: DOOMSDAY',
  "FONDLE 'EM RECORDS",
];

export function Cover({ onStart, loading, ready, error }: CoverProps) {
  return (
    <div className="cover grain">
      <header className="cover-top">
        <div className="brand brand-ink">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="brand-name">Flip Notes</span>
        </div>
        <span className="cover-top-mid">A listening guide in four parts</span>
        <span className="cover-top-right">Issue Nº 01 · 2026</span>
      </header>

      <main className="cover-main">
        <div className="cover-copy">
          <div className="cover-kicker">
            <span className="kicker-dot" aria-hidden="true" />
            One Hundred Ways <span aria-hidden="true">→</span> Rhymes Like Dimes
          </div>

          <h1 className="cover-title" aria-label="Rhymes Like Dimes">
            <span className="cover-title-line">RHYMES</span>
            <span className="cover-title-line cover-title-line-2">
              <em>like</em>
              <span className="cover-title-dimes">DIMES</span>
            </span>
          </h1>

          <p className="cover-dek">How a 1981 synth solo became a 1999 underground classic.</p>
          <p className="cover-blurb">
            Hear the original sample get cut, pitched up and rebuilt piece by piece — then let the finished MF DOOM
            record play.
          </p>

          <div className="cover-actions">
            <button className="start-btn" type="button" onClick={onStart} disabled={loading}>
              <span className="start-btn-icon" aria-hidden="true">
                {loading ? <LoaderCircle size={22} className="spin" /> : <Play size={22} fill="currentColor" />}
              </span>
              <span className="start-btn-label">
                {loading ? 'Loading the records…' : ready ? 'Start the breakdown' : 'Load the breakdown'}
              </span>
              <span className="start-btn-meta">{COVER_RUNTIME}</span>
            </button>
            <div className="cover-hint">
              <Headphones size={15} aria-hidden="true" />
              <span>Headphones on · 13 field notes to read along the way</span>
            </div>
          </div>

          {error && (
            <p className="cover-error" role="alert">
              The audio could not load ({error}). Refresh the page and try again.
            </p>
          )}

          <dl className="cover-stats">
            <div>
              <dt>Source</dt>
              <dd>“One Hundred Ways” · 1981</dd>
            </div>
            <div>
              <dt>The flip</dt>
              <dd>“Rhymes Like Dimes” · 1999</dd>
            </div>
            <div>
              <dt>Starring</dt>
              <dd>Quincy Jones, James Ingram, Greg Phillinganes, MF DOOM, DJ Cucumber Slice</dd>
            </div>
          </dl>
        </div>

        <div className="cover-art" aria-hidden="true">
          <div className="cover-halo" />
          <div className="cover-ring cover-ring-a" />
          <div className="cover-ring cover-ring-b" />

          <div className="cover-vinyl">
            <Vinyl
              spinning
              top="Original sample · 1981"
              title="One Hundred Ways"
              sub="Quincy Jones feat. James Ingram"
              labelColor="#12110f"
              titleColor="#f4efe2"
            />
          </div>

          <div className="cover-sleeve">
            <div className="sleeve-top">
              <span>THE ORIGINAL</span>
              <span>33⅓ · STEREO</span>
            </div>
            <div className="sleeve-title">
              <span>ONE</span>
              <em>hundred</em>
              <span>WAYS</span>
            </div>
            <div className="sleeve-bottom">
              <strong>QUINCY JONES</strong>
              <span>feat. James Ingram · The Dude</span>
            </div>
            <div className="sleeve-sticker">
              <span>SAMPLE</span>
              <span>INSIDE</span>
            </div>
            <div className="sleeve-sun" />
            <div className="sleeve-grooves" />
          </div>

          <div className="cover-tag cover-tag-a">
            <span className="cover-tag-small">tempo</span>
            <span className="cover-tag-big">
              90.7 <i>→</i> 100
            </span>
          </div>
          <div className="cover-tag cover-tag-b">
            <span className="cover-tag-small">pitch</span>
            <span className="cover-tag-big">+ 2 semitones</span>
          </div>
          <div className="cover-hand-note">
            <span className="hand-arrow">↳</span> press play. hear the seams.
          </div>
        </div>
      </main>

      <footer className="cover-marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div className="marquee-group" key={copy}>
              {MARQUEE_ITEMS.map((item) => (
                <span className="marquee-item" key={`${copy}-${item}`}>
                  {item}
                  <i>✦</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
