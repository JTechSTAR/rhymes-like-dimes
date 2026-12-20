# MF DOOM character assets

Two original, fan-made vector characters for the *Rhymes Like Dimes* visualizer:

1. **Beat breakdown** — a three-layer character who bobs his head and swings his gold chain on a two-beat loop.
2. **Final playthrough** — a close-up character with nine metal mouth shapes who lip-syncs the vocal in the finished track.

Everything is framework-free: SVG files plus one ES module with two web components. No build step or dependency is needed at runtime.

## Preview

Serve the project root and open [`characters/preview.html`](preview.html). The preview loads the real `MF DOOM - Rhymes Like Dimes ...mp3` from the project root, so use a local server (not `file://`).

```bash
python3 -m http.server 3000
# open http://localhost:3000/characters/preview.html
```

The preview page has two panels:

- **01 Beat breakdown** — energy slider and a pause control for the bob loop, with an equalizer and beat dots driven by the 99.38 BPM beat duration.
- **02 Final playthrough** — play/pause, seek bar, live mouth badge, sync status, and nine mouth-shape buttons that work while paused.

## Files

| File | What it is |
| --- | --- |
| `breakdown-doom.svg` | Standalone animated character (600 × 720, transparent background). Open it directly or use it as an `<img>`; the head bob, chain swing and body sway are CSS animations inside the SVG. |
| `breakdown-body.svg` | Transparent body layer only. |
| `breakdown-chain.svg` | Transparent chain + medallion layer only. |
| `breakdown-head.svg` | Transparent hood + mask head layer only. |
| `lipsync-doom-base.svg` | Static 600 × 720 close-up base artwork with **no mouth**. |
| `mouths/{r,m,a,e,i,o,u,f,w}.svg` | Transparent mouth overlays on the same 600 × 720 viewBox. Stack one over the base at 100% width/height. |
| `lipsync-track.json` | 24 fps mouth timeline for the bundled track: 6,210 frames, 665 words, 258.7 s. |
| `mf-doom-characters.js` | Registers `<mf-doom-breakdown>` and `<mf-doom-lipsync>`, including the lip-sync engine. |
| `preview.html` | Showcase page using both characters and the real audio file. |
| `src/build-assets.mjs` | Regenerates all SVGs from one source of truth. |
| `src/build-lipsync-track.py` | Regenerates `lipsync-track.json` from faster-whisper word timings. |

Mouth codes: `r` rest, `m` closed, `a` open, `e` wide, `i` teeth, `o` round, `u` small round, `f` F/V, `w` puckered.

## Drop-in components

```html
<script type="module" src="./characters/mf-doom-characters.js"></script>

<!-- Beat breakdown: infinite loop, no audio connection needed -->
<mf-doom-breakdown bpm="99.38" energy="1"></mf-doom-breakdown>

<!-- Final playthrough -->
<mf-doom-lipsync id="doom" bpm="99.38" mouth="r"></mf-doom-lipsync>
<audio id="track" src="./MF DOOM - Rhymes Like Dimes (feat. DJ Cucumber Slice) [Official Audio].mp3"></audio>
```

```js
const doom = document.querySelector('#doom');
const audio = document.querySelector('#track');

// Uses characters/lipsync-track.json and falls back to live Web Audio analysis.
const mode = await doom.connect(audio); // 'timeline' | 'live' | 'unavailable'

audio.play(); // connect() does not start playback
```

Both components are sized by width (default 380 px for breakdown, 420 px for lipsync) and keep the 600:720 aspect ratio. Override with `--mf-doom-size` or a normal width rule.

### `<mf-doom-breakdown>`

| Attribute / property | Default | Notes |
| --- | --- | --- |
| `bpm` | `99.38` | Beat length is `60 / bpm`; the full bob + chain swing loop is two beats. Range 40–220. |
| `energy` | `1` | Scales head tilt, lift, chain swing and body sway. Range 0.2–1.6. |
| `paused` | off | Boolean attribute. Freezes the loop without removing it. |

Parts exposed for styling: `part="rig"`, `part="body"`, `part="chain"`, `part="head"`.

```js
const breakdown = document.querySelector('mf-doom-breakdown');
breakdown.bpm = 99.38;
breakdown.energy = 1.25;
breakdown.paused = true; // freeze during silence or when the page is hidden
```

To start the loop when the breakdown section begins, just show or mount the element; to restart it, toggle `paused` off. With `prefers-reduced-motion: reduce`, the layers stay still.

### `<mf-doom-lipsync>`

| Attribute / property | Default | Notes |
| --- | --- | --- |
| `mouth` | `r` | Current shape code. Set by hand with the property or `setMouth()`; `connect()` takes over while audio plays. |
| `bpm` | `99.38` | Speed of the gentle close-up groove. |
| `paused` | off | Freezes the close-up groove. Lip-sync still follows the audio unless you call `disconnect()`. |

Parts: `part="rig"`, `part="base"`, `part="mouth"`.

```js
const doom = document.querySelector('mf-doom-lipsync');

// 1. Bundled-track timeline (best for the final playthrough).
await doom.connect(audio); // fetches characters/lipsync-track.json automatically

// 2. Any other audio source: live spectral analysis.
await doom.connect(audio, { live: true });

// 3. A different precomputed timeline.
await doom.connect(audio, { timelineUrl: '/path/to/other-track.json' });

// 4. Skip the JSON fetch and go straight to live analysis.
await doom.connect(audio, { timelineUrl: false });

doom.disconnect();          // stop syncing; audio keeps playing
doom.setMouth('a');         // manual preview: r m a e i o u f w
doom.mouth;                 // 'a'
doom.mode;                  // 'timeline' | 'live' | 'unavailable' | null
doom.isSyncing;             // true while connected audio is playing
```

Events: `mouthchange` bubbles and crosses the shadow boundary. `event.detail` is `{ mouth, previous, source }`, where `source` is `'timeline'`, `'live'` or `'manual'`.

Notes for live mode:

- Web Audio needs a user gesture in most browsers. Call `connect()` from the same click/tap that calls `audio.play()`.
- A media element can only be wired to one `MediaElementSource` on a page. The component reuses its own graph per element; if another script already wired the same element, live mode reports `'unavailable'` and leaves the audio playing. Use the timeline mode, a fresh `<audio>` element, or drive `setMouth()` from your own analyser.
- For cross-origin audio, add `crossorigin="anonymous"` to the `<audio>` element and serve CORS headers.

## How the lip-sync track is made

`lipsync-track.json` is a compact string of one character per 1/24 s frame. It is aligned to the bundled track at 99.38 BPM:

1. faster-whisper (`small.en`, word timestamps) finds word start/end boundaries on the isolated track, including the sung section around 2:25–2:39.
2. Each word is mapped to mouth shapes from its spelling: vowels to open shapes, `m/b/p` to closed, `f/v` to lip-bite, `w/qu` to pucker, `r` to round, sibilants and `t/d` to teeth, other consonants to wide.
3. Gaps under 140 ms close the mouth (`m`); longer gaps rest (`r`). The long instrumental stretch from about 2:48 to 3:18 is mostly rest.

Frame lookup in the component is `Math.floor(audio.currentTime * 24)`, clamped to the end. To re-time for a different edit, change `offset` in the JSON (seconds) or rebuild the track.

Live mode (no timeline) uses band averages from a Web Audio analyser: low body 260–950 Hz, brightness 950–2800 Hz and sibilance 2800–7000 Hz, plus RMS gating. It chooses among the same nine shapes with a 58 ms minimum hold to stop flicker. It follows energy well enough for arbitrary audio, but the precomputed timeline is the accurate mode for this song.

## Rebuilding

```bash
# SVGs (set the BPM used for the baked-in standalone loop and layer timings)
MF_DOOM_BPM=99.38 node characters/src/build-assets.mjs

# Mouth timeline from a faster-whisper JSON file
python3 characters/src/build-lipsync-track.py /path/to/whisper-small.json characters/lipsync-track.json
```

The whisper JSON needs `segments[].words[]` entries with `w`, `s` and `e` fields; the script also accepts a top-level `duration`. faster-whisper `small.en` with `word_timestamps=True` was used for the shipped file.

## Notes

- Artwork is original fan art drawn in SVG. It is not official artwork and is not affiliated with MF DOOM, his estate, or the rights holders of the recording.
- The character files contain no audio. The preview references the MP3 already in the project root.
- The artwork contains no text; the medallion uses a tiny mask emblem, not a wordmark.
