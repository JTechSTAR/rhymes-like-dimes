"""Build the prelude audio and waveform data from the supplied recordings.

Requires: ffmpeg on PATH (or FFMPEG env var), numpy, scipy.
Usage: python3 scripts/build_audio.py

What ends up in the prelude (43.2 s, then the finished song takes over):

  0.0 – 19.2   SOURCE     the original "One Hundred Ways" excerpt
 19.2 – 28.8   CHOP       four solo cuts, then the four cuts joined
 28.8 – 33.6   ASSEMBLE   pass 1: the bare loop (A B C D, then 1.8 s of air)
 33.6 – 43.2   ASSEMBLE   passes 2 and 3: the record's own loop with the drums DOOM added

Passes 2 and 3 are lifted from an instrumental pass of the loop inside the supplied
"Rhymes Like Dimes" MP3 (at about 2:38). They already contain the sample plus DOOM's drums,
so the last pass runs straight into the finished song at 4.60 s without a seam.

The script also packs the download kit into public/audio/kit/: one WAV one-shot per
sample (sample-a.wav ... sample-d.wav) and the drum loop (drums-loop.wav, 4.8 s), zipped
with a short README. The files use the same levels as the loop in the prelude.
"""
import io
import json
import os
import subprocess
import zipfile
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent.parent
SR = 44100
FFMPEG = os.environ.get("FFMPEG", "ffmpeg")

# --- Timeline (seconds) ------------------------------------------------------
SOURCE_START = 0.0
SOURCE_DUR = 19.2
CHOP_START = 19.2
CHOP_DUR = 9.6
ASSEMBLE_START = 28.8
ASSEMBLE_DUR = 14.4
PRELUDE_DUR = 43.2
SONG_START = 4.60          # where the record's main loop begins
BPM = 100.0
BEAT = 60.0 / BPM
BAR = BEAT * 4
LOOP = BAR * 2             # 4.8 s
SPEED = 1.11               # sample playback speed (+~2 semitones)
SOURCE_EXCERPT_START = 179.6
SOURCE_EXCERPT_END = SOURCE_EXCERPT_START + SOURCE_DUR

# The lifted phrase starts at 187.15 s in "One Hundred Ways".
LIFT_START = 187.15
SLICE_SRC = 0.8325         # 0.75 s at 1.11x speed, five 16th notes
SLICE_OUT = 0.75

# The record keeps the loop going from SONG_START on the same 4.8 s grid. The pass 32 loops
# later is instrumental (DOOM's verse has not come back in yet), so it gives a clean
# "sample + drums" two bars that sits on exactly the same clock as the start of the song.
DRUM_LOOP_START = SONG_START + 32 * LOOP   # 158.2 s in the MP3
DRUM_LOOP_GAIN_PEAK = 0.965                # keep the loop just under the prelude's headroom

# --- Download kit ------------------------------------------------------------
KIT_DIR = ROOT / "public" / "audio" / "kit"
KIT_ZIP = KIT_DIR / "rhymes-like-dimes-kit.zip"
KIT_README = """Rhymes Like Dimes - sample kit
==============================

Five WAV files cut to the 100 BPM grid of the flip (44.1 kHz, 16-bit stereo).

One-shots
  sample-a.wav   five sixteenth notes = 0.75 s
  sample-b.wav   five sixteenth notes = 0.75 s
  sample-c.wav   five sixteenth notes = 0.75 s
  sample-d.wav   five sixteenth notes = 0.75 s
  Lay them in order on a 100 BPM grid: A at 0.00 s, B at 0.75 s, C at 1.50 s, D at 2.25 s.

Loop
  drums-loop.wav   two bars = 4.8 s
  The record's own loop with the drums DOOM added: kick on beats 1 and 3, snare on
  2 and 4, hi-hats on every eighth note. Start it on beat 1 together with sample A.

Grid
  1 beat = 0.60 s, 1 bar = 2.40 s, 1 sixteenth note = 0.15 s.
  The one-shots and the drum loop use the same levels as the loop in the breakdown,
  so they line up as heard there.

Sources: "One Hundred Ways" (Quincy Jones, 1981) and "Rhymes Like Dimes"
(MF DOOM feat. DJ Cucumber Slice). For personal listening and study.
"""


def decode(path: Path, channels: int = 2) -> np.ndarray:
    cmd = [FFMPEG, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", str(channels), "-ar", str(SR), "pipe:1"]
    raw = subprocess.run(cmd, check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, channels).astype(np.float64)


def db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def rms_normalize(x, target_db):
    return x * (10 ** (target_db / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-12))


def fade(x, fin=0.0, fout=0.0):
    y = x.copy()
    def curve(n, down):
        c = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n)) if down else 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, n))
        return c[:, None] if y.ndim > 1 else c
    if fin > 0:
        n = min(int(fin * SR), len(y))
        y[:n] *= curve(n, True)
    if fout > 0:
        n = min(int(fout * SR), len(y))
        y[-n:] *= curve(n, False)
    return y


def place(mix, clip, at):
    i = int(round(at * SR))
    j = min(len(mix), i + len(clip))
    if j > i:
        mix[i:j] += clip[: j - i]


def make_slice(source, start, n_out):
    """Take one source slice, resample it to n_out samples (speed +1.11x)."""
    n_in = int(round(n_out * SPEED))
    i0 = int(round(start * SR))
    seg = source[i0:i0 + n_in]
    if len(seg) < n_in:
        seg = np.pad(seg, ((0, n_in - len(seg)), (0, 0)))
    out = signal.resample(seg, n_out, axis=0)
    return fade(out, 0.004, 0.012)


def wav_bytes(x):
    """Encode stereo float samples (-1..1) as a 16-bit PCM WAV file in memory."""
    buf = io.BytesIO()
    wavfile.write(buf, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    return buf.getvalue()


def write_kit(cuts, loop_gain, rec):
    """Write the download kit: four one-shots (A-D) and the drum loop, zipped with a README."""
    KIT_DIR.mkdir(parents=True, exist_ok=True)
    entries = [(f"sample-{label.lower()}.wav", f"Sample {label} - one-shot", SLICE_OUT, cuts[k] * loop_gain)
               for k, label in enumerate("ABCD")]
    entries.append(("drums-loop.wav", "Drum loop - 2 bars", LOOP, rec))
    files, packed = [], []
    for name, label, seconds, x in entries:
        assert len(x) == int(round(seconds * SR)), f"{name} has the wrong length"
        assert np.max(np.abs(x)) < 0.99, f"{name} is clipping"
        data = wav_bytes(x)
        packed.append((name, data))
        files.append({"name": name, "label": label, "seconds": round(seconds, 2), "bytes": len(data)})
        print(f"  kit {name}: {seconds:.2f} s, peak {np.max(np.abs(x)):.3f}, rms {db(x):.1f} dB, {len(data) // 1024} KB")
    packed.append(("README.txt", KIT_README.encode("utf-8")))
    with zipfile.ZipFile(KIT_ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in packed:
            info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data)
    size = KIT_ZIP.stat().st_size
    print("kit zip", KIT_ZIP.relative_to(ROOT), f"{size / 1024:.0f} KB")
    return {"zip": "/audio/kit/" + KIT_ZIP.name, "zipBytes": size, "files": files}


def peaks(x, n):
    mono = x.mean(axis=1) if x.ndim > 1 else x
    edges = np.linspace(0, len(mono), n + 1).astype(int)
    out = []
    for a, b in zip(edges[:-1], edges[1:]):
        seg = mono[a:b]
        out.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0)
    arr = np.array(out)
    arr = arr / (np.percentile(arr, 98) + 1e-9)
    return [round(float(min(v, 1.15)), 3) for v in arr]


def band_lag(a, b, lo, hi, max_ms=25):
    """Lag (seconds) of mono `b` inside mono `a` within one frequency band, and their correlation."""
    x = signal.sosfilt(signal.butter(4, [lo, hi], "bp", fs=SR, output="sos"), a)
    y = signal.sosfilt(signal.butter(4, [lo, hi], "bp", fs=SR, output="sos"), b)
    cc = signal.correlate(x, y, mode="full", method="fft")
    lags = signal.correlation_lags(len(x), len(y), mode="full")
    sel = (lags >= -int(max_ms / 1000 * SR)) & (lags <= int(max_ms / 1000 * SR))
    k = int(lags[sel][np.argmax(cc[sel])])
    return k / SR, float(np.max(cc[sel]) / np.sqrt(np.sum(x * x) * np.sum(y * y)))


def band_env(x, lo, hi, win=0.02, hop=0.005):
    """Short-time RMS envelope of a band-passed mono signal, in dB."""
    y = signal.sosfilt(signal.butter(4, [lo, hi], "bp", fs=SR, output="sos"), x)
    w = int(win * SR)
    h = int(hop * SR)
    c = np.concatenate([[0.0], np.cumsum(y * y)])
    starts = np.arange(0, len(y) - w, h)
    env = np.sqrt((c[starts + w] - c[starts]) / w + 1e-14)
    return starts / SR + win / 2, 20 * np.log10(env + 1e-9)


def pick_onsets(t, env, rel_db, min_gap, rise_db, hop=0.005, win=0.02):
    """Onsets (time, peak dB) of envelope peaks within `rel_db` of the loudest peak.

    `t` holds the centres of the RMS windows, so the onset is half a window before the crossing.
    """
    floor = env.max() + rel_db
    idx, _ = signal.find_peaks(env, height=floor, distance=int(min_gap / hop))
    out = []
    for p in idx:
        q = p
        while q > 0 and env[q - 1] > env[p] - rise_db:
            q -= 1
        out.append((float(t[q]) - win / 2, float(env[p])))
    return out


def read_drums(loop_mono):
    """Measure the drum pattern of the extracted record loop for the on-screen drum lane."""
    t, env = band_env(loop_mono, 30, 110)
    kicks = pick_onsets(t, env, -4, 0.5, 10)
    assert len(kicks) == 4, f"expected 4 kicks, found {len(kicks)}"

    t, env = band_env(loop_mono, 170, 260)
    snares = pick_onsets(t, env, -6, 0.5, 8)
    assert len(snares) == 4, f"expected 4 snares, found {len(snares)}"

    # Hi-hats run as eighth notes (0.3 s). Some sit too low to detect reliably, so take the
    # spacing and start from the detected hits and lay them on the eighth-note grid.
    t, env = band_env(loop_mono, 7000, 13000)
    hats_found = pick_onsets(t, env, -16, 0.12, 8)
    assert len(hats_found) >= 12, f"expected most of the hi-hats, found {len(hats_found)}"
    gaps = np.diff([h[0] for h in hats_found])
    assert abs(np.median(gaps) - 0.3) < 0.02, f"hi-hat spacing looks wrong: {np.round(gaps, 3)}"
    hat0 = hats_found[0][0] - 0.3
    hats = [hat0 + 0.3 * k for k in range(16)]
    for h in hats_found:
        assert min(abs(h[0] - g) for g in hats) < 0.05, f"off-grid hi-hat at {h[0]:.3f} s"

    # Low pickup near the end of the loop: the sub band is loud for a quarter second before beat 8.
    t, env = band_env(loop_mono, 25, 65, 0.04, 0.01)
    m = (t > 4.2) & (t < 4.6) & (env > -22)
    idx = np.flatnonzero(m)
    assert len(idx) > 5, "sub pickup not found"
    sub_t = float(t[idx[0]] - 0.02)
    sub_dur = float(t[idx[-1]] - t[idx[0]] + 0.04)

    hits = [{"t": round(h[0], 3), "kind": "kick"} for h in kicks]
    hits += [{"t": round(h[0], 3), "kind": "snare"} for h in snares]
    hits += [{"t": round(h, 3), "kind": "hat"} for h in hats]
    hits.append({"t": round(sub_t, 3), "dur": round(sub_dur, 3), "kind": "sub"})
    hits.sort(key=lambda h: (h["t"], h["kind"]))
    return hits


def main():
    source = decode(ROOT / "One Hundred Ways.mp3")
    song = decode(ROOT / "MF DOOM - Rhymes Like Dimes (feat. DJ Cucumber Slice) [Official Audio].mp3")
    print("decoded", len(source) / SR, len(song) / SR)
    print("source excerpt dB", round(db(source[int(SOURCE_EXCERPT_START * SR):int(SOURCE_EXCERPT_END * SR)]), 2),
          "song dB", round(db(song[int(SONG_START * SR):int((SONG_START + 4.8) * SR)]), 2))

    prelude = np.zeros((int(round(PRELUDE_DUR * SR)), 2), dtype=np.float64)

    # 1) SOURCE — let the original record play, with gentle fades.
    a = int(SOURCE_EXCERPT_START * SR)
    b = int(SOURCE_EXCERPT_END * SR)
    excerpt = source[a:b].copy()
    excerpt = rms_normalize(excerpt, -19.6)
    # Add a little lift as the solo enters, then ease off at the end.
    t = np.arange(len(excerpt)) / SR
    excerpt *= (0.86 + 0.14 * np.clip((t - 2.0) / 3.0, 0, 1))[:, None]
    excerpt = fade(excerpt, 0.35, 0.55)
    place(prelude, excerpt, SOURCE_START)

    # Four cuts of the lifted phrase. Each is 0.75 s at 1.11x speed.
    n_slice = int(round(SLICE_OUT * SR))
    cuts = [make_slice(source, LIFT_START + k * SLICE_SRC, n_slice) for k in range(4)]
    cut_gain = 10 ** ((3.2) / 20)     # lifts the original from about -20 dBFS to about -17 dBFS

    # 2) CHOP — pieces alone, with air around them, then joined for the first time.
    for k in range(4):
        place(prelude, cuts[k] * cut_gain, CHOP_START + k * 1.2)
    for k in range(4):
        place(prelude, cuts[k] * cut_gain, CHOP_START + 4.8 + k * SLICE_OUT)

    # 3) ASSEMBLE — three passes of the two-bar loop.
    loop_gain = 10 ** ((3.8) / 20)   # about -15 dBFS for the phrase
    # Pass 1: the bare loop made from the four cuts, A B C D, then 1.8 s of air (silence).
    for k in range(4):
        place(prelude, cuts[k] * loop_gain, ASSEMBLE_START + k * SLICE_OUT)

    # Passes 2 and 3: the same loop in the record, with the drums DOOM added over the sample.
    i0 = int(round(DRUM_LOOP_START * SR))
    record_loop = song[i0:i0 + int(round(LOOP * SR))].copy()
    assert len(record_loop) == int(round(LOOP * SR)), "record loop is short"
    # The loop two passes after SONG_START plays the same bars. Use it to confirm that the
    # extracted loop sits on the record's own grid (so the handoff at 4.60 s has no offset).
    check = song[int(round((SONG_START + 2 * LOOP) * SR)):][: len(record_loop)]
    lag, corr = band_lag(check[:, 0] + check[:, 1], record_loop[:, 0] + record_loop[:, 1], 35, 150)
    print("record loop at", round(DRUM_LOOP_START, 3), "s; low-band lag vs the record:",
          round(lag * 1000, 2), "ms, corr", round(corr, 3))
    assert abs(lag) < 0.006 and corr > 0.9, "record loop is off the record's grid"
    drum_gain = min(0.90, DRUM_LOOP_GAIN_PEAK / np.max(np.abs(record_loop)))
    rec = record_loop * drum_gain
    print("record loop gain", round(float(drum_gain), 3), "rms", round(db(rec), 2), "dB peak", round(float(np.max(np.abs(rec))), 3))
    # A few milliseconds of fade-in when the loop first enters from the silent air.
    place(prelude, fade(rec, 0.005, 0.0), ASSEMBLE_START + LOOP)
    place(prelude, rec, ASSEMBLE_START + 2 * LOOP)

    # Final short safety fade. The record loop runs to the very end of the prelude and the
    # finished song is scheduled on the same clock right after it, so no long fade is wanted.
    prelude = fade(prelude, 0.0, 0.004)
    peak = np.max(np.abs(prelude))
    print("prelude peak", round(float(peak), 3), "dBFS")
    assert peak < 0.985, "prelude is clipping"
    starts = (SOURCE_START, CHOP_START, ASSEMBLE_START)
    ends = (CHOP_START, ASSEMBLE_START, PRELUDE_DUR)
    for k, label in enumerate(("source", "chop", "assemble")):
        seg = prelude[int(starts[k] * SR):int(ends[k] * SR)]
        print(f"  {label:8s} rms {db(seg):6.1f} dB  peak {np.max(np.abs(seg)):.3f}")
    for k in range(3):
        seg = prelude[int((ASSEMBLE_START + k * LOOP) * SR):int((ASSEMBLE_START + (k + 1) * LOOP) * SR)]
        print(f"  pass {k + 1}   rms {db(seg):6.1f} dB  peak {np.max(np.abs(seg)):.3f}")
    wavfile.write(ROOT / "public" / "audio" / "prelude.wav", SR, (np.clip(prelude, -1, 1) * 32767).astype(np.int16))

    # Drum pattern of the record loop, for the sequencer's drum lane.
    hits = read_drums(record_loop.mean(axis=1))
    print("drum hits:", " | ".join(
        f"{kind} " + " ".join(f"{h['t']:.2f}" for h in hits if h["kind"] == kind)
        + (" (" + " ".join(f"{h.get('dur', 0):.2f}s" for h in hits if h["kind"] == kind) + ")" if kind == "sub" else "")
        for kind in ("kick", "snare", "hat", "sub")))

    # Download kit: the four one-shots and the drum loop that the prelude plays.
    kit = write_kit(cuts, loop_gain, rec)

    # Waveform data for the static strips.
    full_peaks = peaks(source, 220)
    excerpt_peaks = peaks(prelude[: int(SOURCE_DUR * SR)], 132)
    lift_a = (LIFT_START - SOURCE_EXCERPT_START) / SOURCE_DUR
    lift_b = (LIFT_START + 4 * SLICE_SRC - SOURCE_EXCERPT_START) / SOURCE_DUR
    loop_peaks = peaks(prelude[int(ASSEMBLE_START * SR):int((ASSEMBLE_START + LOOP) * SR)], 64)
    loop_drums_peaks = peaks(prelude[int((ASSEMBLE_START + LOOP) * SR):int((ASSEMBLE_START + 2 * LOOP) * SR)], 64)
    song_mono = song[int(SONG_START * SR):]
    song_peaks = peaks(song_mono, 360)
    data = {
        "sr": SR,
        "bpm": BPM,
        "beat": BEAT,
        "bar": BAR,
        "loop": LOOP,
        "speed": SPEED,
        "source": {
            "trackDuration": round(len(source) / SR, 3),
            "excerptStart": SOURCE_EXCERPT_START,
            "excerptEnd": SOURCE_EXCERPT_END,
            "liftStart": LIFT_START,
            "liftEnd": round(LIFT_START + 4 * SLICE_SRC, 4),
            "slices": [{"label": l, "start": round(LIFT_START + k * SLICE_SRC, 4), "end": round(LIFT_START + (k + 1) * SLICE_SRC, 4)}
                       for k, l in enumerate("ABCD")],
            "fullPeaks": full_peaks,
            "excerptPeaks": excerpt_peaks,
            "liftA": round(lift_a, 5),
            "liftB": round(lift_b, 5),
        },
        "timeline": {
            "sourceStart": SOURCE_START, "sourceDur": SOURCE_DUR,
            "chopStart": CHOP_START, "chopDur": CHOP_DUR,
            "assembleStart": ASSEMBLE_START, "assembleDur": ASSEMBLE_DUR,
            "preludeDur": PRELUDE_DUR, "songStart": SONG_START,
            "songDur": round(len(song) / SR, 4),
            "totalDur": round(PRELUDE_DUR + (len(song) / SR - SONG_START), 4),
        },
        "drums": {
            "loopStart": round(DRUM_LOOP_START, 3),
            "gain": round(float(drum_gain), 4),
            "hits": hits,
        },
        "kit": kit,
        "slicePeaks": [peaks(cuts[k], 18) for k in range(4)],
        "loopPeaks": loop_peaks,
        "loopDrumsPeaks": loop_drums_peaks,
        "songPeaks": song_peaks,
        "levels": {
            "sourceDb": round(float(db(excerpt)), 2),
            "loopDb": round(float(db(np.concatenate([cuts[k] * loop_gain for k in range(4)]))), 2),
            "drumLoopDb": round(float(db(rec)), 2),
            "songDb": round(float(db(song[int(SONG_START * SR):int((SONG_START + 4.8) * SR)])), 2),
        },
    }
    (ROOT / "src" / "data" / "waveforms.json").write_text(json.dumps(data))
    print("timeline", data["timeline"])
    print("levels", data["levels"])
    print("wrote prelude.wav and waveforms.json")


if __name__ == "__main__":
    main()
