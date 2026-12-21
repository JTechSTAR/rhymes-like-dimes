# Rhymes Like Dimes — Anatomy of a Flip

An animated, audio-driven breakdown of how MF DOOM turned a Quincy Jones synth solo into “Rhymes Like Dimes”.

Press play and the page walks through four chapters in about five minutes:

1. **The Source** — the lift from “One Hundred Ways” (Quincy Jones feat. James Ingram, 1981).
2. **The Chop** — the passage is sped up and cut into four slices (A, B, C, D).
3. **The Assemble** — the four slices lock onto a 100 BPM grid and become a two-bar loop. The loop plays bare once, then DOOM’s drums drop in over it.
4. **The Record** — the loop hands off on the same clock to the finished MF DOOM song.

Small documentary-style notes pop up as the story reaches each moment. They can be dismissed or reopened from the “Liner notes” drawer, which holds all 13 notes with jump-to-time buttons, sources and credits.

## Run locally

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # type-check + production build in dist/
npm run preview   # serve the production build on http://localhost:4173
```

The app is best experienced with headphones. Click **Start the breakdown** to unlock audio.

## Controls

- **Space** — play / pause
- **← / →** — jump 5 seconds (on the timeline: 5 seconds, PageUp/PageDown: 30 seconds, Home/End: start/end)
- **N** — open or close the liner notes
- **M** — mute / unmute
- **Esc** — close the liner notes drawer
- Chapter tabs jump between chapters. The transport has previous chapter, play/pause, next chapter, a draggable scrubber and mute.

## How the audio works

The two supplied recordings are the only audio sources:

- `One Hundred Ways.mp3`
- `MF DOOM - Rhymes Like Dimes (feat. DJ Cucumber Slice) [Official Audio].mp3`

`scripts/build_audio.py` pre-renders a 43.2-second prelude into `public/audio/prelude.wav` and writes the waveform peaks and drum hits to `src/data/waveforms.json`. The prelude plays the source excerpt, four solo cuts, the joined loop, then three passes of the assembled loop: the first pass is the bare loop (A B C D, then 1.8 s of air); passes two and three are the same loop as it plays inside the finished song, with the drums DOOM added over the sample. Those two passes are lifted from an instrumental pass of the loop at 2:38 in the supplied MP3, so they sit on the record’s own clock. At 43.2 seconds the finished song is started from the same Web Audio clock at 4.60 seconds into the MP3, which is where the loop lands in the real recording. Because both buffers are scheduled on one clock and the last pass is the record’s own loop, the handoff has no gap.

The app loads the prelude and the finished MP3 as two AudioBuffers, plays them live through Web Audio, and uses an AnalyserNode to drive the spectrum bars. Seeking and pausing reschedule the buffers from the new position.

The same script packs a download kit into `public/audio/kit/rhymes-like-dimes-kit.zip`: one WAV one-shot per sample (`sample-a.wav` to `sample-d.wav`, 0.75 s each), the drum loop (`drums-loop.wav`, 4.8 s, two bars), and a short `README.txt`. All files use the same levels as the loop in the prelude. The **Save the kit** button at the bottom of chapter 03 downloads this ZIP.

To regenerate the prelude and waveform data:

```bash
FFMPEG="$PWD/node_modules/ffmpeg-static/ffmpeg" npm run audio
```

This needs `python3`, `numpy` and `scipy`. The generated files are already included in the repository.

## Characters

Two fan-made vector characters from the animated character assets workspace appear in the breakdown:

- **Beat breakdown** — `<mf-doom-breakdown>` bobs his head and swings his chain through chapters 01–03: on the Source deck corner, then above the cutting table and the sequencer. The loop runs at the site’s 100 BPM and freezes when playback pauses.
- **Final playthrough** — `<mf-doom-lipsync>` lip-syncs the finished track in chapter 04. Its nine metal mouth shapes come from the supplied `lipsync-track.json` 24 fps timeline, read against the site’s own playback clock (the song starts 4.60 s into the MP3).

The work is plain SVG and one ES module with two web components. The source assets live in `characters/` (including their standalone `preview.html`); the served copies live in `public/characters/`. `src/components/DoomCharacters.tsx` loads them and keeps them in step with play, pause and seek. The artwork is original fan art and is not affiliated with MF DOOM or the rights holders.

## Timing notes

- Tempo of the flip: 100 BPM. Beat = 0.6 s, bar = 2.4 s, two-bar loop = 4.8 s.
- Source lift: about 3:07 in “One Hundred Ways”; the loop is roughly 11% faster and about two semitones higher than the original.
- Four cuts of 0.75 s each (five sixteenth notes), with 0.45 s gaps between the solo cuts.
- Loop structure: A B C D, then 1.8 s of air (three passes total). Pass 1 is the bare loop; passes 2 and 3 are the record’s loop with DOOM’s drums: kick on beats 1 and 3, snare on 2 and 4, hi-hats on every eighth note, and a low pickup before beat 8.
- Finished song playback starts 4.60 s into the MP3; total experience length is 4:57.
- Chapter ends: Source 19.2 s, Chop 28.8 s, Assemble 43.2 s, Record to the end.

These figures come from analysis of the supplied files. Some warping of the original loop may differ by a few milliseconds.

## Project layout

```
public/audio/          prelude.wav, the download kit ZIP (audio/kit/) + web copies of the two source recordings
public/characters/     served DOOM character rigs, mouths, lip-sync track and component module
characters/            character source assets (SVGs, builder scripts, standalone preview)
src/audio/engine.ts    two-buffer Web Audio player, analysis, pause/seek
src/data/              chapter, note and source definitions + waveform peaks
src/components/        Cover, TopBar, Transport, scenes, note popup, notes drawer, DoomCharacters
src/index.css          shared layout, cover, notes, transport, responsive rules
src/scenes.css         per-scene layouts and responsive rules
scripts/build_audio.py offline prelude, waveform, drum-pattern and download-kit generator
```

Built with Vite, React, TypeScript and plain CSS. Fonts (Anton, Instrument Serif, DM Mono, Manrope) are bundled through Fontsource; icons are from lucide-react.

## Sources and credits

The liner notes drawer in the app lists the further reading used for the history notes. Those include:

- MF DOOM, “Rhymes Like Dimes” feat. DJ Cucumber Slice (Fondle ’Em, 1999; Sub Verse pressing credited to Metal Fingers Doom).
- Quincy Jones feat. James Ingram, “One Hundred Ways”, from *The Dude* (1981); Greg Phillinganes on synth.
- MF DOOM, “Monosodium Glutamate”, *Special Herbs, Vol. 1* (the instrumental version of the beat).
- WhoSampled lists for the sample and cover versions, plus interviews and liner-note references cited in the app.

This is an unofficial, non-commercial listening guide. All recordings and compositions belong to their respective owners.
