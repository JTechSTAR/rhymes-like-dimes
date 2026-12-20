#!/usr/bin/env python3
"""Build characters/lipsync-track.json from faster-whisper word timings.

The mouth track is a 24 fps string of shape codes (r m a e i o u f w). Word
boundaries come from faster-whisper (small.en, word_timestamps=True); the
mouth shapes inside each word come from a small grapheme-to-mouth mapping.

Usage:
    python build-lipsync-track.py whisper-small.json ../lipsync-track.json

whisper-small.json format:
    {"duration": 258.7, "segments": [{"words": [{"w": " rhymes", "s": 1.0, "e": 1.2}]}]}
"""

import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

FPS = 24
DURATION = 258.717
BPM = 99.38
GAP_CLOSE = 0.14       # gaps shorter than this close the mouth (m), longer ones rest (r)
SHORT_WORD_GAP = 0.035  # stop one word before the next starts, so lips never smear

VOWELS = set("aeiouy")
MOUTH_CODES = {"r": 0, "m": 1, "a": 2, "e": 3, "i": 4, "o": 5, "u": 6, "f": 7, "w": 8}

# Mouth shapes for letters / digraphs:
#   vowels -> the matching open shape, bilabials -> closed m, labiodentals -> f,
#   w/qu -> puckered w, r -> round o, sibilants -> teeth i, other consonants ->
#   medium wide e. Silent letters are dropped.
SINGLE = {
    "a": "a", "e": "e", "i": "i", "o": "o", "u": "u", "y": "i",
    "m": "m", "b": "m", "p": "m",
    "f": "f", "v": "f",
    "w": "w",
    "r": "o",
    "s": "i", "z": "i", "c": "i", "x": "i", "j": "i",
    "d": "i", "t": "i", "n": "e", "l": "e",
    "k": "e", "g": "e", "h": "e", "q": "w",
}

DIGRAPHS = {
    "sh": ["i"], "ch": ["i"], "th": ["e"], "ph": ["f"], "wh": ["w"], "qu": ["w"],
    "ck": ["e"], "ng": ["e"], "gh": [], "kn": ["e"], "wr": ["o"],
    "ee": ["i"], "ea": ["i"], "ie": ["i"], "ey": ["i"],
    "oo": ["u"], "ou": ["u"], "ew": ["u"], "ue": ["u"],
    "ai": ["e"], "ay": ["e"], "ei": ["e"],
    "oa": ["o"], "ow": ["o"], "oe": ["o"],
    "au": ["o"], "aw": ["o"],
    "oi": ["o", "i"], "oy": ["o", "i"],
}


def phones_for_word(raw: str) -> list[str]:
    """Turn a word into a short list of mouth shapes (one per sound-ish unit)."""
    word = re.sub(r"[^a-z]", "", raw.lower())
    if not word:
        return []

    phones: list[str] = []
    i = 0
    while i < len(word):
        # Two-letter combinations first.
        pair = word[i:i + 2]
        if pair in DIGRAPHS:
            phones.extend(DIGRAPHS[pair])
            i += 2
            continue

        ch = word[i]
        if ch in VOWELS:
            # Final silent e after a consonant just softens the vowel; keep a
            # small "e" shape so the mouth does not stay open too long.
            phones.append(SINGLE[ch])
        elif ch in SINGLE:
            phones.append(SINGLE[ch])
        i += 1
        # Collapse doubled letters ("ll", "ss", "tt", ...) to one mouth shape.
        if i < len(word) and word[i] == word[i - 1] and word[i] not in "aeiou":
            i += 1

    if not phones:
        phones = ["e"]
    return phones


def load_words(whisper: dict) -> list[dict]:
    words: list[dict] = []
    for segment in whisper.get("segments", []):
        for w in segment.get("words", []):
            text = str(w.get("w", ""))
            start = float(w.get("s", 0.0))
            end = float(w.get("e", start))
            if not re.search(r"[a-z]", text.lower()):
                continue
            if end <= start:
                end = start + 0.08
            words.append({"w": text, "s": start, "e": end})
    words.sort(key=lambda w: w["s"])
    return words


def build_frames(words: list[dict], duration: float) -> tuple[list[str], list[list[str]]]:
    frame_count = math.ceil(duration * FPS)
    frames = ["r"] * frame_count
    phone_frames = [["r"] for _ in range(frame_count)]
    covered = [False] * frame_count

    filtered = []
    for idx, word in enumerate(words):
        start = max(0.0, word["s"])
        end = min(duration, word["e"], word["s"] + 2.4)  # guard against runaway timestamps
        # Do not run into the next word.
        if idx + 1 < len(words):
            next_start = words[idx + 1]["s"]
            if next_start > start + 0.06:
                end = min(end, next_start - SHORT_WORD_GAP)
        if end <= start:
            end = min(duration, start + 1.0 / FPS)
        phones = phones_for_word(word["w"]) or ["e"]
        filtered.append({"s": start, "e": end, "phones": phones})

        first = max(0, math.ceil(start * FPS - 0.5))
        last = min(frame_count - 1, math.floor(end * FPS - 0.5))
        if last < first:
            # Word is shorter than a frame: put its most open shape on the nearest frame.
            nearest = min(frame_count - 1, max(0, int(round((start + end) * 0.5 * FPS))))
            shape = next((p for p in phones if p in "aeiou"), phones[0])
            frames[nearest] = shape
            phone_frames[nearest] = phones
            covered[nearest] = True
            continue

        count = last - first + 1
        weights = []
        for p in phones:
            if p in "aeiou":
                weights.append(1.15)
            elif p in "mwf":
                weights.append(0.85)
            else:
                weights.append(0.8)
        total_weight = sum(weights)
        phone_idx = 0
        acc = weights[0]
        for f in range(first, last + 1):
            progress = ((f - first) + 0.5) / count * total_weight
            while phone_idx < len(phones) - 1 and progress > acc:
                phone_idx += 1
                acc += weights[phone_idx]
            frames[f] = phones[phone_idx]
            phone_frames[f] = phones
            covered[f] = True

    # Fill gaps. Short gaps close the mouth; long gaps rest with a brief close
    # at the start so words end cleanly.
    i = 0
    while i < frame_count:
        if covered[i]:
            i += 1
            continue
        start = i
        while i < frame_count and not covered[i]:
            i += 1
        end = i
        gap = (end - start) / FPS
        if gap > GAP_CLOSE:
            for f in range(start, end):
                frames[f] = "m" if f - start < 2 else "r"
        else:
            for f in range(start, end):
                frames[f] = "m"

    # A word that starts right after a plosive/bilabial gets one closing frame
    # before it only when there is room; this keeps the lips from freezing open.
    return frames, phone_frames


def smooth_impossible_runs(frames: list[str]) -> list[str]:
    """A single vowel frame sandwiched by identical consonants often reads as a
    glitch; leave real alternation alone but avoid 1-frame 'm' islands."""
    out = frames[:]
    for i in range(1, len(out) - 1):
        if out[i - 1] == out[i + 1] and out[i] != out[i - 1] and out[i] == "m":
            out[i] = out[i - 1]
    return out


def main() -> None:
    if len(sys.argv) < 3:
        raise SystemExit("usage: build-lipsync-track.py whisper.json output.json")
    src = Path(sys.argv[1])
    dst = Path(sys.argv[2])
    whisper = json.loads(src.read_text())
    duration = float(whisper.get("duration") or DURATION)
    words = load_words(whisper)
    frames, _ = build_frames(words, duration)
    frames = smooth_impossible_runs(frames)
    text = "".join(frames)
    counts = Counter(text)
    result = {
        "version": 1,
        "source": "MF DOOM - Rhymes Like Dimes (feat. DJ Cucumber Slice) [Official Audio].mp3",
        "generator": "faster-whisper small.en word timestamps + grapheme-to-mouth mapping",
        "fps": FPS,
        "duration": round(duration, 3),
        "bpm": BPM,
        "mouths": list(MOUTH_CODES.keys()),
        "frames": text,
    }
    dst.write_text(json.dumps(result, indent=1) + "\n")
    print(f"Wrote {dst} — {len(text)} frames, {len(words)} words, {duration:.2f}s")
    print("Mouth distribution:", {k: f"{counts[k]} ({counts[k] / len(text) * 100:.1f}%)" for k in MOUTH_CODES})
    for t in (1.0, 3.2, 5.0, 12.8, 14.0, 50.0, 70.0, 150.0, 170.0, 200.0):
        a = int(t * FPS)
        print(f"  {t:6.1f}s  {text[a:a + 60]}")


if __name__ == "__main__":
    main()
