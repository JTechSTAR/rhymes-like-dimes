import type { CSSProperties } from 'react';
import { Download } from 'lucide-react';
import { TL, WAVE } from '../data/experience';
import { BreakdownDoom } from './DoomCharacters';
import { SpectrumBars } from './SpectrumBars';
import { Waveform } from './Waveform';

interface AssembleSceneProps {
  time: number;
  playing: boolean;
  getAnalyser: () => AnalyserNode | null;
}

interface DrumHit {
  t: number;
  kind: 'kick' | 'snare' | 'hat' | 'sub';
  dur?: number;
}

const LOOP = WAVE.loop; // 4.8 s
const STEP = 0.15; // one sixteenth at 100 BPM
const LOOP_PEAKS = WAVE.loopPeaks; // pass 1: the bare loop
const DRUM_PEAKS = WAVE.loopDrumsPeaks; // passes 2 and 3: the record's loop with drums
const DRUM_HITS = WAVE.drums.hits as DrumHit[];
const KIT = WAVE.kit;
const HIT_TAIL = 0.16; // how long a drum hit stays lit in the lane, in seconds

function fileSize(bytes: number) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

const BLOCKS: { label: string; row: 1 | 2; col: number; span: number; steps: number[]; part?: string }[] = [
  { label: 'A', row: 1, col: 1, span: 5, steps: [0, 1, 2, 3, 4] },
  { label: 'B', row: 1, col: 6, span: 5, steps: [5, 6, 7, 8, 9] },
  { label: 'C', row: 1, col: 11, span: 5, steps: [10, 11, 12, 13, 14] },
  { label: 'D', row: 1, col: 16, span: 1, steps: [15], part: '1/2' },
  { label: 'D', row: 2, col: 1, span: 4, steps: [16, 17, 18, 19], part: '2/2' },
];

export function AssembleScene({ time, playing, getAnalyser }: AssembleSceneProps) {
  const local = Math.min(TL.assembleDur, Math.max(0, time - TL.assembleStart));
  const loopIndex = Math.min(2, Math.floor(local / LOOP));
  const loopT = local - loopIndex * LOOP;
  const step = Math.min(31, Math.max(0, Math.floor(loopT / STEP)));
  const inBreath = step >= 20;
  // Pass 1 is the bare loop made from the cuts. From pass 2 on, the loop is the record's own
  // loop, with the drums DOOM added over the sample.
  const drumsOn = loopIndex >= 1;
  const breathProgress = inBreath ? Math.min(1, (loopT - 3.0) / 1.8) : 0;

  const waveVars = {
    '--wf-base': 'rgba(244, 239, 226, 0.28)',
    '--wf-accent': '#d9ff45',
    '--wf-played': '#d9ff45',
  } as CSSProperties;

  const takeLabel =
    loopIndex === 0
      ? 'Take 1 of 3 — the bare loop'
      : loopIndex === 1
        ? 'Take 2 of 3 — DOOM adds the drums'
        : 'Take 3 of 3 — straight into the record';

  const drumLabel = drumsOn
    ? 'Drum pattern of the record, playing: kick on beats one and three, snare on two and four, hi-hats on every eighth note, and a low pickup before beat eight.'
    : 'Drum pattern of the record. The drums enter on take 2: kick on beats one and three, snare on two and four, hi-hats on every eighth note, and a low pickup before beat eight.';

  return (
    <section className="scene assemble-scene grain" aria-labelledby="assemble-heading">
      <div className="assemble-head">
        <div className="assemble-head-copy">
          <div className="eyebrow light">
            <span>03</span> The assemble
          </div>
          <h2 id="assemble-heading" className="display assemble-title">
            <span>Two bars.</span>
            <span>
              <em>Endless</em> loop.
            </span>
          </h2>
        </div>

        <BreakdownDoom className="assemble-host" playing={playing} energy={1.1} />

        <div className="assemble-head-side">
          <p className="lede light">
            The four slices lock onto a 100 BPM grid: A, B, C, D, then three beats of air. On the second pass
            DOOM’s drums drop in over the loop. The last pass runs straight into the record.
          </p>
          <div className="bpm-lockup" aria-label="100 beats per minute, two bars, 4.8 seconds">
            <strong>100</strong>
            <span>
              <b>BPM</b>
              2 bars · 4.80 sec
            </span>
          </div>
        </div>
      </div>

      <div className="seq-shell">
        <div className="seq-top">
          <div className="seq-top-left">
            <span className="seq-live-dot" aria-hidden="true" />
            <strong>{takeLabel}</strong>
          </div>
          <div className="seq-top-right">
            <span>Loop {loopIndex + 1} / 3</span>
            <i>·</i>
            <span>
              {inBreath ? (drumsOn ? 'Drums only' : 'Breath') : `Step ${String(step + 1).padStart(2, '0')} / 32`}
            </span>
          </div>
        </div>

        <div className="seq-body">
          <div className="seq-row-labels" aria-hidden="true">
            <span>Bar 1</span>
            <span>Bar 2</span>
            <span>Drums</span>
          </div>

          <div
            className="seq-grid"
            role="img"
            aria-label="Two-bar, 32-step loop. A, B, C and D fill the first 20 steps. The last 12 steps are air: a rest on take 1, filled by the drums from take 2."
          >
            {Array.from({ length: 32 }, (_, i) => {
              const row = i < 16 ? 1 : 2;
              const col = (i % 16) + 1;
              const isNow = i === step;
              const isBeat = i % 4 === 0;
              return (
                <span
                  key={i}
                  className={`seq-cell ${isNow ? 'is-current' : ''} ${isBeat ? 'is-beat' : ''} ${row === 2 && col >= 5 && !drumsOn ? 'is-breath-cell' : ''}`}
                  style={{ gridRow: row, gridColumn: col }}
                />
              );
            })}

            {BLOCKS.map((block, i) => {
              const live = block.steps.includes(step);
              const passed = step > block.steps[block.steps.length - 1];
              return (
                <div
                  key={`${block.label}-${block.row}`}
                  className={`seq-block seq-block--${block.label} ${block.span === 1 ? 'seq-block--slim' : ''} ${live ? 'is-live' : ''} ${passed ? 'is-past' : ''}`}
                  style={{
                    gridRow: block.row,
                    gridColumn: `${block.col} / span ${block.span}`,
                    animationDelay: `${i * 70}ms`,
                  }}
                >
                  <div className="seq-block-inner">
                    <span className="seq-block-letter">{block.label}</span>
                    <span className="seq-block-meta">
                      {block.part ? (block.span === 1 ? '' : `cont. ${block.part}`) : '5 steps'}
                    </span>
                    <span className="seq-block-pulse" aria-hidden="true" />
                  </div>
                </div>
              );
            })}

            <div
              className={`seq-breath ${drumsOn ? 'is-drums' : ''}`}
              style={{ gridRow: 2, gridColumn: '5 / span 12' }}
            >
              {drumsOn ? (
                loopIndex === 2 ? (
                  <>
                    <span className="seq-breath-label">Next stop: the record</span>
                    <span className="seq-breath-sub">same loop, same clock</span>
                  </>
                ) : (
                  <>
                    <span className="seq-breath-label">The drums</span>
                    <span className="seq-breath-sub">fill the air</span>
                  </>
                )
              ) : (
                <>
                  <span className="seq-breath-label">Breath</span>
                  <span className="seq-breath-sub">three beats of air</span>
                </>
              )}
              <div className="seq-breath-meter" aria-hidden="true">
                <span style={{ width: `${breathProgress * 100}%` }} />
              </div>
            </div>

            <div className={`seq-drums ${drumsOn ? 'is-on' : ''}`} style={{ gridRow: 3, gridColumn: '1 / -1' }} role="img" aria-label={drumLabel}>
              {DRUM_HITS.map((hit, i) => {
                const live = drumsOn && loopT >= hit.t - 0.01 && loopT < hit.t + (hit.dur ?? HIT_TAIL);
                const pct = Math.min(99, Math.max(0.8, (hit.t / LOOP) * 100));
                const style: CSSProperties = { left: `${pct}%` };
                if (hit.kind === 'sub') style.width = `${((hit.dur ?? 0.27) / LOOP) * 100}%`;
                return <span key={i} className={`drum-hit drum-hit--${hit.kind} ${live ? 'is-live' : ''}`} style={style} />;
              })}
              <span className="seq-drums-head" style={{ left: `${(loopT / LOOP) * 100}%` }} aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="seq-live">
          <div className="seq-live-meta">
            <span className="micro">Loop monitor</span>
            <b>{inBreath ? (drumsOn ? 'Drums only' : 'Breath · 3 beats') : `${loopT.toFixed(2)} sec`}</b>
          </div>
          <div className="seq-wave">
            <Waveform peaks={drumsOn ? DRUM_PEAKS : LOOP_PEAKS} played={loopT / LOOP} id="assemble-loop-wave" style={waveVars} />
          </div>
          <div className="seq-spectrum">
            <SpectrumBars getAnalyser={getAnalyser} active={playing} bars={48} from="#d9ff45" to="#ff5a2b" />
          </div>
        </div>

        <div className="seq-kit">
          <div className="seq-kit-copy">
            <span className="micro">Take it with you</span>
            <b>
              <span className="seq-kit-long">
                5 WAV files: sample-a to sample-d one-shots + drums-loop.wav (4.8 s loop)
              </span>
              <span className="seq-kit-short">Sample one-shots + drum loop · ZIP</span>
            </b>
          </div>
          <a
            className="seq-kit-btn"
            href={KIT.zip}
            download="rhymes-like-dimes-kit.zip"
            title="sample-a.wav, sample-b.wav, sample-c.wav, sample-d.wav, drums-loop.wav, README.txt"
            aria-label="Save the kit: four sample one-shots and the drum loop as WAV files in one ZIP file"
          >
            <Download size={15} strokeWidth={2.6} aria-hidden="true" />
            <span>Save the kit</span>
            <em>ZIP · {fileSize(KIT.zipBytes)}</em>
          </a>
        </div>
      </div>
    </section>
  );
}
