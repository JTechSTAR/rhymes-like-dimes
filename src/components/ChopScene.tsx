import type { CSSProperties } from 'react';
import { SRC, TL, WAVE, formatSourceStamp } from '../data/experience';
import { BreakdownDoom } from './DoomCharacters';
import { SpectrumBars } from './SpectrumBars';
import { Waveform } from './Waveform';

interface ChopSceneProps {
  time: number;
  playing: boolean;
  getAnalyser: () => AnalyserNode | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const SLICE = 0.75;
const TOTAL_BEATS = 16;

export function ChopScene({ time, playing, getAnalyser }: ChopSceneProps) {
  const local = Math.min(TL.chopDur, Math.max(0, time - TL.chopStart));

  let activeIdx = -1;
  let joined = false;
  let status = 'One cut at a time';
  let sliceProgress = 0;

  if (local < 4.8) {
    const cell = Math.min(3, Math.floor(local / 1.2));
    const phase = local - cell * 1.2;
    if (phase <= SLICE + 0.025) {
      activeIdx = cell;
      sliceProgress = clamp01(phase / SLICE);
      status = `Cut 0${cell + 1} — ${'ABCD'[cell]} alone`;
    } else {
      status = 'Breath between cuts';
    }
  } else if (local < 7.84) {
    joined = true;
    const inRun = local - 4.8;
    activeIdx = Math.min(3, Math.floor(inRun / SLICE));
    sliceProgress = clamp01((inRun - activeIdx * SLICE) / SLICE);
    status = 'All four, joined';
  } else {
    status = 'Breath — the phrase is whole';
  }

  const beatIndex = Math.min(TOTAL_BEATS - 1, Math.floor(local / 0.6));
  const counter = Math.min(16, Math.floor(local / 0.6) + 1);

  return (
    <section className="scene chop-scene grain" aria-labelledby="chop-heading">
      <div className="chop-head">
        <div className="chop-head-copy">
          <div className="eyebrow dark">
            <span>02</span> The chop
          </div>
          <h2 id="chop-heading" className="display chop-title">
            <span>Four cuts.</span>
            <span>
              <em>Then stop.</em>
            </span>
          </h2>
        </div>
        <BreakdownDoom className="chop-host" playing={playing} energy={1.05} />
        <div className="chop-head-side">
          <p className="lede dark">
            Each block is a real slice of the original record, sped up with the rest of the sample. First they play
            alone, with air between them. Then they join into one phrase.
          </p>
          <div className="chop-facts" aria-label="Chop facts">
            <span>4 × 0.75 sec</span>
            <span>+2 semitones</span>
            <span>0.45 sec gaps</span>
          </div>
        </div>
      </div>

      <div className="chop-board">
        <div className="chop-status">
          <div className="chop-status-left">
            <span className="micro">Cutting table</span>
            <strong key={status} className="chop-status-text">
              {status}
            </strong>
          </div>

          <div className="chop-beat-counter" aria-hidden="true">
            <div className="chop-beat-dots">
              {Array.from({ length: TOTAL_BEATS }, (_, i) => (
                <span key={i} className={i === beatIndex ? 'is-on' : ''} />
              ))}
            </div>
            <span className="chop-beat-count">
              Beat {String(counter).padStart(2, '0')} <i>/ 16</i>
            </span>
          </div>
        </div>

        <div className={`chop-pieces ${joined ? 'is-joined' : ''}`}>
          {SRC.slices.map((slice, k) => {
            const live = activeIdx === k;
            const vars = {
              '--wf-base': 'rgba(18, 17, 15, 0.26)',
              '--wf-accent': '#12110f',
              '--wf-played': '#12110f',
            } as CSSProperties;
            return (
              <article
                key={slice.label}
                className={`chop-piece chop-piece--${k} ${live ? 'is-live' : ''} ${activeIdx === -1 ? 'is-resting' : ''}`}
              >
                <div className="chop-piece-top">
                  <span className="chop-letter">{slice.label}</span>
                  <span className="chop-cut-label">Cut 0{k + 1}</span>
                </div>

                <div className="chop-wave">
                  <Waveform peaks={WAVE.slicePeaks[k]} played={live ? sliceProgress : 0} id={`slice-wave-${k}`} style={vars} />
                </div>

                <div className="chop-piece-foot">
                  <span>{formatSourceStamp(slice.start)}</span>
                  <i aria-hidden="true">→</i>
                  <span>{formatSourceStamp(slice.end)}</span>
                </div>

                <span className="chop-piece-duration">0.75s</span>
                <span className="chop-live-tag" aria-hidden="true">
                  <i />
                  Live
                </span>
              </article>
            );
          })}
        </div>

        <div className="chop-strip">
          <div className="chop-strip-label">
            <span className="micro">Live signal</span>
            <b>{joined ? 'A + B + C + D' : activeIdx >= 0 ? `Slice ${'ABCD'[activeIdx]}` : 'Silence'}</b>
          </div>
          <div className="chop-strip-spectrum">
            <SpectrumBars getAnalyser={getAnalyser} active={playing} bars={64} from="#12110f" to="#12110f" />
          </div>
          <div className="chop-strip-rule" aria-hidden="true">
            <span className={local < 4.8 ? 'is-on' : ''}>1 · Cut</span>
            <i />
            <span className={joined ? 'is-on' : ''}>2 · Join</span>
            <i />
            <span className={local >= 7.84 && local > 0 ? 'is-on' : ''}>3 · Breathe</span>
          </div>
        </div>
      </div>
    </section>
  );
}
