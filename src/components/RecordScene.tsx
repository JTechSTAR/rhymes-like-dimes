import type { CSSProperties } from 'react';
import { NOTES, TL, WAVE, formatTime } from '../data/experience';
import { LipSyncDoom } from './DoomCharacters';
import { SpectrumBars } from './SpectrumBars';
import { Vinyl } from './Vinyl';
import { Waveform } from './Waveform';

interface RecordSceneProps {
  time: number;
  playing: boolean;
  getAnalyser: () => AnalyserNode | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function RecordScene({ time, playing, getAnalyser }: RecordSceneProps) {
  const recordLocal = Math.max(0, time - TL.preludeDur);
  const songDuration = TL.songDur - TL.songStart;
  const progress = clamp01(recordLocal / songDuration);
  const songTime = TL.songStart + recordLocal;
  const recordMarkers = NOTES.filter((n) => n.chapter === 'record');

  const waveVars = {
    '--wf-base': 'rgba(244, 239, 226, 0.24)',
    '--wf-accent': 'rgba(244, 239, 226, 0.24)',
    '--wf-played': '#d9ff45',
  } as CSSProperties;

  return (
    <section className="scene record-scene grain" aria-labelledby="record-heading">
      <div className="record-curtain" aria-hidden="true">
        <span className="record-curtain-kicker">The loop is ready</span>
        <strong className="record-curtain-title">Drop the needle.</strong>
        <span className="record-curtain-sub">MF DOOM · Rhymes Like Dimes</span>
      </div>

      <div className="record-grid">
        <div className="record-copy">
          <div className="eyebrow light">
            <span>04</span> The record
          </div>

          <h2 id="record-heading" className="display record-title">
            <span>RHYMES</span>
            <span className="record-title-2">
              <em>like</em>
              <span>DIMES</span>
            </span>
          </h2>

          <p className="record-credit">
            MF DOOM <i>feat.</i> DJ Cucumber Slice
          </p>

          <p className="record-blurb">
            The finished record takes over on the same clock. DOOM’s voice and DJ Cucumber Slice’s scratches now
            join the loop and drums you just built.
          </p>

          <dl className="record-meta">
            <div>
              <dt>Album</dt>
              <dd>Operation: Doomsday</dd>
            </div>
            <div>
              <dt>Label</dt>
              <dd>Fondle ’Em Records</dd>
            </div>
            <div>
              <dt>Released</dt>
              <dd>October 19, 1999</dd>
            </div>
            <div>
              <dt>Runtime</dt>
              <dd>4:18</dd>
            </div>
          </dl>

          <div className="record-playing">
            <span className="record-playing-state">
              <i className={playing ? 'is-on' : ''} aria-hidden="true" />
              {playing ? 'Now playing' : 'Paused'}
            </span>
            <span className="record-playing-time">
              <b>{formatTime(songTime)}</b>
              <i>/ 4:18</i>
            </span>
          </div>
        </div>

        <div className="record-art">
          <div className="record-stage">
            <div className="record-halo" aria-hidden="true" />
            <div className="record-vinyl-wrap" aria-hidden="true">
              <Vinyl
                spinning={playing}
                top="Operation: Doomsday · 1999"
                title="Rhymes Like Dimes"
                sub="MF DOOM feat. DJ Cucumber Slice"
                labelColor="#d9ff45"
                titleColor="#12110f"
              />
            </div>
            <LipSyncDoom className="record-host" playing={playing} time={time} />
            <div className="record-live" aria-hidden="true">
              <div className="record-live-head">
                <span className="micro">Live signal</span>
                <span className="micro">33⅓ · stereo</span>
              </div>
              <div className="record-spectrum">
                <SpectrumBars getAnalyser={getAnalyser} active={playing} bars={44} from="#d9ff45" to="#ff5a2b" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="record-timeline">
        <div className="record-timeline-head">
          <span className="micro">The full track</span>
          <span className="micro">0:05 → 4:18</span>
        </div>
        <div className="record-wave">
          <Waveform peaks={WAVE.songPeaks} played={progress} id="record-full-wave" style={waveVars} />
          {recordMarkers.map((n) => {
            const frac = (n.time - TL.preludeDur) / songDuration;
            const active = recordLocal >= n.time - TL.preludeDur && recordLocal < n.time - TL.preludeDur + n.display;
            return <span key={n.id} className={`record-note-tick ${active ? 'is-on' : ''}`} style={{ left: `${frac * 100}%` }} />;
          })}
          <span className="record-wave-head" style={{ left: `${progress * 100}%` }} />
        </div>
        <div className="record-axis" aria-hidden="true">
          <span>0:04.6</span>
          <span>1:09</span>
          <span>2:13</span>
          <span>3:18</span>
          <span>4:18</span>
        </div>
      </div>
    </section>
  );
}
