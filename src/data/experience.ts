import raw from './waveforms.json';

export type WaveData = typeof raw;
export const WAVE: WaveData = raw;
export const TL = raw.timeline;
export const SRC = raw.source;

export type ChapterId = 'source' | 'chop' | 'assemble' | 'record';

export interface Chapter {
  id: ChapterId;
  n: string;
  label: string;
  short: string;
  start: number;
  end: number;
  bg: string;
  tone: 'ink' | 'acid' | 'cobalt';
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'source',
    n: '01',
    label: 'The source',
    short: 'Source',
    start: TL.sourceStart,
    end: TL.chopStart,
    bg: '#12110f',
    tone: 'ink',
  },
  {
    id: 'chop',
    n: '02',
    label: 'The chop',
    short: 'Chop',
    start: TL.chopStart,
    end: TL.assembleStart,
    bg: '#d9ff45',
    tone: 'acid',
  },
  {
    id: 'assemble',
    n: '03',
    label: 'The assemble',
    short: 'Assemble',
    start: TL.assembleStart,
    end: TL.preludeDur,
    bg: '#2146ff',
    tone: 'cobalt',
  },
  {
    id: 'record',
    n: '04',
    label: 'The record',
    short: 'Record',
    start: TL.preludeDur,
    end: TL.totalDur,
    bg: '#12110f',
    tone: 'ink',
  },
];

export function chapterIndexAt(time: number): number {
  if (time < TL.chopStart) return 0;
  if (time < TL.assembleStart) return 1;
  if (time < TL.preludeDur) return 2;
  return 3;
}

export function chapterAt(time: number): Chapter {
  return CHAPTERS[chapterIndexAt(time)];
}

export interface Note {
  id: string;
  time: number;
  /** How long the pop-up stays on screen while the audio plays, in seconds. */
  display: number;
  chapter: ChapterId;
  kicker: string;
  title: string;
  body: string;
  source?: string;
}

/** Convert a timestamp in the finished track to a position on the experience timeline. */
const fromRecord = (songSeconds: number) => TL.preludeDur + (songSeconds - TL.songStart);

export const NOTES: Note[] = [
  {
    id: 'n01',
    time: 1.3,
    display: 5.2,
    chapter: 'source',
    kicker: 'The source',
    title: 'A 1981 quiet storm classic',
    body: "Quincy Jones feat. James Ingram, 'One Hundred Ways,' from The Dude. James Ingram sings. Greg Phillinganes plays the synth solo.",
    source: 'Quincy Jones feat. James Ingram — “One Hundred Ways” (1981)',
  },
  {
    id: 'n02',
    time: 6.3,
    display: 5.0,
    chapter: 'source',
    kicker: 'The solo',
    title: 'Buried in the bridge',
    body: "At 3:04, Phillinganes' synth solo drifts into the bridge. DOOM lifts the last part of it: a short phrase that can become a loop.",
    source: 'WhoSampled lists the sample at 3:04',
  },
  {
    id: 'n03',
    time: 11.6,
    display: 7.4,
    chapter: 'source',
    kicker: 'The lift',
    title: 'Faster, higher, tighter',
    body: 'DOOM speeds the passage up by about 11% and raises it roughly two semitones. The easygoing solo becomes a 100 BPM loop.',
    source: 'Measured from the supplied recordings',
  },
  {
    id: 'n04',
    time: 19.75,
    display: 5.1,
    chapter: 'chop',
    kicker: 'The chop',
    title: 'Stop. Start. Repeat.',
    body: 'Every block here is a real slice of the original record, cut on the beat. The gaps do as much work as the notes.',
    source: 'Prelude edited from “One Hundred Ways”',
  },
  {
    id: 'n05',
    time: 25.2,
    display: 4.0,
    chapter: 'chop',
    kicker: 'The instrumental',
    title: 'The beat has another life',
    body: "Without the vocals, the same beat was released as 'Monosodium Glutamate' on Special Herbs, Vol. 1.",
    source: 'Special Herbs, Vol. 1 — Metal Fingers',
  },
  {
    id: 'n06',
    time: 29.55,
    display: 4.9,
    chapter: 'assemble',
    kicker: 'The tempo',
    title: 'From 91 to 100',
    body: 'The source moves near 91 BPM. The flip sits at 100. When you speed up a sample, the pitch rises with it.',
    source: 'Tempo analysis of both recordings',
  },
  {
    id: 'n07',
    time: 34.7,
    display: 4.6,
    chapter: 'assemble',
    kicker: 'The drums',
    title: 'Metal Fingers Doom',
    body: "DOOM produced the track himself, credited on the 2001 Sub Verse pressing as 'Metal Fingers Doom' for writing, mixing and arranging. Over the loop he lays a drum beat: kick on beats one and three, snare on two and four, hi-hats on every eighth note.",
    source: 'Discogs — 2001 Sub Verse pressing · measured from the supplied recording',
  },
  {
    id: 'n08',
    time: 39.65,
    display: 4.7,
    chapter: 'assemble',
    kicker: 'The release',
    title: 'October 19, 1999',
    body: "'Rhymes Like Dimes' is track three on Operation: Doomsday, DOOM's debut solo album, released on Fondle 'Em Records.",
    source: 'Fondle ’Em Records / official Bandcamp',
  },
  {
    id: 'n09',
    time: fromRecord(6.4),
    display: 7.6,
    chapter: 'record',
    kicker: 'The record',
    title: 'The record takes over',
    body: 'What you hear now is the finished recording. The same loop and drums run on, now with DOOM’s voice and DJ Cucumber Slice’s scratches on top.',
    source: 'Official audio supplied with this project',
  },
  {
    id: 'n10',
    time: fromRecord(34),
    display: 8.6,
    chapter: 'record',
    kicker: 'The album',
    title: 'A villain is born',
    body: "Operation: Doomsday introduced DOOM's metal-mask persona. Before it, he recorded as Zev Love X with KMD.",
    source: 'Operation: Doomsday (1999)',
  },
  {
    id: 'n11',
    time: fromRecord(78),
    display: 8.8,
    chapter: 'record',
    kicker: 'The guest',
    title: 'DJ Cucumber Slice is Bobbito Garcia',
    body: "Bobbito founded Fondle 'Em Records and executive-produced the album. On this track he gets scratches, vocals and the last word.",
    source: 'Discogs credits · Red Bull Music Academy lecture',
  },
  {
    id: 'n12',
    time: fromRecord(136),
    display: 8.4,
    chapter: 'record',
    kicker: 'The afterlife',
    title: 'Reissued and remastered',
    body: 'Sub Verse reissued Operation: Doomsday in 2001. Metal Face Records remastered it in 2011 with instrumentals, alternates and B-sides.',
    source: 'Operation: Doomsday reissue history',
  },
  {
    id: 'n13',
    time: fromRecord(223),
    display: 10.5,
    chapter: 'record',
    kicker: 'The outro',
    title: 'That laugh was not planned',
    body: "DOOM and Bobbito cut the song in Bobbito's bedroom. For the ending, DOOM told him to just talk. The riffing and laughter stayed in.",
    source: 'Will Hagle, Madvillain’s Madvillainy (2023)',
  },
];

export const SOURCES: { label: string; href: string }[] = [
  {
    label: 'WhoSampled — “Rhymes Like Dimes” sample of “One Hundred Ways”',
    href: 'https://www.whosampled.com/sample/1023/MF-DOOM-Rhymes-Like-Dimes-Quincy-Jones-James-Ingram-One-Hundred-Ways',
  },
  {
    label: 'Wikipedia — “Rhymes Like Dimes”',
    href: 'https://en.wikipedia.org/wiki/Rhymes_Like_Dimes',
  },
  {
    label: 'Wikipedia — “One Hundred Ways”',
    href: 'https://en.wikipedia.org/wiki/One_Hundred_Ways',
  },
  {
    label: 'Wikipedia — Operation: Doomsday',
    href: 'https://en.wikipedia.org/wiki/Operation:_Doomsday',
  },
  {
    label: 'Pitchfork — Quincy Jones: The Dude',
    href: 'https://pitchfork.com/reviews/albums/quincy-jones-the-dude/',
  },
  {
    label: 'Mixmag — 10 of the best samples from MF DOOM',
    href: 'https://mixmag.net/feature/10-of-the-best-samples-from-mf-doom-madvillan',
  },
  {
    label: 'Discogs — Operation: Doomsday, 2001 Sub Verse pressing',
    href: 'https://www.discogs.com/release/246639-MFDoom-Operation-Doomsday',
  },
  {
    label: 'Red Bull Music Academy — Bobbito Garcia lecture',
    href: 'https://www.redbullmusicacademy.com/lectures/bobbito-garcia/',
  },
];

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds + 1e-6));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function formatTimePrecise(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10 + 1e-6);
  return `${m}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function formatSourceStamp(seconds: number): string {
  // Compact label like "3:07.15" used on cut sheets.
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const hundredths = Math.floor((rest - whole) * 100 + 1e-6);
  return `${m}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const COVER_RUNTIME = '≈ 5 min';
