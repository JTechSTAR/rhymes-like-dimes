import type { CSSProperties } from 'react';
import { SRC, TL, WAVE, formatTimePrecise } from '../data/experience';
import { BreakdownDoom } from './DoomCharacters';
import { SpectrumBars } from './SpectrumBars';
import { Waveform } from './Waveform';

interface SourceSceneProps {
  time: number;
  playing: boolean;
  getAnalyser: () => AnalyserNode | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function SourceScene({ time, playing, getAnalyser }: SourceSceneProps) {
  const local = Math.min(TL.sourceDur, Math.max(0, time));
  const progress = clamp01(local / TL.sourceDur);
  const sourceTime = SRC.excerptStart + local;

  const soloFrac = (183.6 - SRC.excerptStart) / TL.sourceDur;
  const liftA = SRC.liftA;
  const liftB = SRC.liftB;
  const cutPositions = [0, 1, 2, 3, 4].map((k) => liftA + ((liftB - liftA) * k) / 4);
  const cutsLabeled = local > 14.2;
  const fullProgress = clamp01(sourceTime / SRC.trackDuration);
  const liftOnFullA = SRC.liftStart / SRC.trackDuration;
  const liftOnFullB = SRC.liftEnd / SRC.trackDuration;

  const excerptVars = {
    '--wf-base': 'rgba(244, 239, 226, 0.22)',
    '--wf-accent': '#d9ff45',
    '--wf-played': '#ff5a2b',
  } as CSSProperties;

  const minimapVars = {
    '--wf-base': 'rgba(244, 239, 226, 0.18)',
    '--wf-accent': 'rgba(217, 255, 69, 0.95)',
    '--wf-played': 'rgba(255, 90, 43, 0.95)',
  } as CSSProperties;

  return (
    <section className="scene source-scene grain" aria-labelledby="source-heading">
      <div className="source-rail" aria-hidden="true">
        <span>SIDE A</span>
        <i />
        <span>ORIGINAL SAMPLE · 1981</span>
      </div>

      <div className="source-grid">
        <div className="source-copy">
          <div className="eyebrow light">
            <span>01</span> The source
          </div>
          <h2 id="source-heading" className="display source-title">
            <span>A solo</span>
            <span>
              <em>hiding</em> in
            </span>
            <span>the bridge.</span>
          </h2>
          <p className="lede light">
            Quincy Jones feat. James Ingram, “One Hundred Ways” (1981). At 3:04, Greg Phillinganes’ synth solo drifts
            through the bridge. DOOM heard the loop hiding inside it.
          </p>

          <dl className="source-meta">
            <div>
              <dt>Source</dt>
              <dd>“One Hundred Ways”</dd>
            </div>
            <div>
              <dt>Year</dt>
              <dd>1981 · <i>The Dude</i></dd>
            </div>
            <div>
              <dt>On keys</dt>
              <dd>Greg Phillinganes</dd>
            </div>
            <div>
              <dt>The lift</dt>
              <dd>3:07.15 · +11% speed</dd>
            </div>
          </dl>

          <div className="source-live">
            <span className="source-live-label">Original signal</span>
            <SpectrumBars
              getAnalyser={getAnalyser}
              active={playing}
              bars={34}
              from="#d9ff45"
              to="#ff5a2b"
              className="source-live-spectrum"
            />
          </div>
        </div>

        <div className="source-deck">
          <div className="deck-head">
            <div className="deck-time">
              <span className="micro">Source timecode</span>
              <span className="timecode" aria-label={`Source time ${formatTimePrecise(sourceTime)}`}>
                {formatTimePrecise(sourceTime)}
              </span>
            </div>
            <div className="deck-status">
              <span className={`live-pip ${playing ? 'is-on' : ''}`} aria-hidden="true" />
              <span>{playing ? 'Now spinning' : 'Paused'}</span>
              <span className="deck-pill">33⅓ RPM · 4:19</span>
            </div>
          </div>

          <div className="source-minimap">
            <div className="minimap-head">
              <span className="micro">The whole record</span>
              <span className="micro">One Hundred Ways · 4:19</span>
            </div>
            <div className="minimap-wave">
              <Waveform
                peaks={SRC.fullPeaks}
                played={fullProgress}
                accentRange={[liftOnFullA, liftOnFullB]}
                id="source-minimap-wave"
                style={minimapVars}
              />
              <span
                className="minimap-zone"
                style={{ left: `${liftOnFullA * 100}%`, width: `${(liftOnFullB - liftOnFullA) * 100}%` }}
                aria-hidden="true"
              />
              <span className="minimap-pin" style={{ left: `${fullProgress * 100}%` }} aria-hidden="true">
                <i />
                <b>3:04–3:10 · the lift</b>
              </span>
            </div>
            <div className="minimap-axis" aria-hidden="true">
              <span>0:00</span>
              <span>1:00</span>
              <span>2:00</span>
              <span>3:00</span>
              <span>4:00</span>
            </div>
          </div>

          <div className="source-excerpt">
            <div className="excerpt-head">
              <span className="micro">Excerpt · 3:00 — 3:19</span>
              <span className="excerpt-legend">
                <i className="legend-swatch legend-swatch-solo" /> solo enters
                <i className="legend-swatch legend-swatch-lift" /> the lift
              </span>
            </div>

            <div className="excerpt-stage">
              <div className="excerpt-markers" aria-hidden="true">
                <span className="solo-marker" style={{ left: `${soloFrac * 100}%` }}>
                  <b>3:04</b>
                  <i>solo</i>
                </span>
                <span
                  className={`lift-bracket ${cutsLabeled ? 'is-cut' : ''}`}
                  style={{ left: `${liftA * 100}%`, width: `${(liftB - liftA) * 100}%` }}
                >
                  <i />
                  <b>{cutsLabeled ? '4 slices marked' : 'The lift'}</b>
                </span>
              </div>

              <div className="excerpt-wave">
                <Waveform
                  peaks={SRC.excerptPeaks}
                  played={progress}
                  accentRange={[liftA, liftB]}
                  id="source-excerpt-wave"
                  style={excerptVars}
                />
                <div className="cut-lines" aria-hidden="true">
                  {cutPositions.map((pos, k) => {
                    const on = clamp01((local - 14.0 - k * 0.16) / 0.35);
                    return (
                      <span
                        key={k}
                        className="cut-line"
                        style={{ left: `${pos * 100}%`, opacity: on, transform: `scaleY(${on})` }}
                      >
                        {k < 4 && <i>{'ABCD'[k]}</i>}
                      </span>
                    );
                  })}
                </div>
                <span className="excerpt-playhead" style={{ left: `${progress * 100}%` }} aria-hidden="true" />
              </div>

              <div className="excerpt-axis" aria-hidden="true">
                <span>3:00</span>
                <span>3:05</span>
                <span>3:10</span>
                <span>3:15</span>
                <span>3:19</span>
              </div>
            </div>
          </div>

          <div className="deck-foot">
            <div className="deck-fact">
              <span className="micro">Artist</span>
              <b>Quincy Jones feat. James Ingram</b>
            </div>
            <div className="deck-fact">
              <span className="micro">Album</span>
              <b>The Dude · 1981</b>
            </div>
            <div className="deck-fact deck-fact-accent">
              <span className="micro">Lift length</span>
              <b>3.33 sec → 3.00 sec</b>
            </div>
          </div>

          <BreakdownDoom className="source-host" playing={playing} energy={0.9} />
        </div>
      </div>
    </section>
  );
}
