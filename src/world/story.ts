import lines from '../narration/lines.json';
import { smoothstep } from './util/math';

export type ChapterId = 'prologue' | 'jungle' | 'city' | 'sky' | 'cosmos' | 'dive' | 'ocean' | 'festival';

export interface ChapterSpan {
  id: ChapterId;
  start: number;
  end: number;
}

export const STORY_DURATION = 103;

export const STORY_TIMES = {
  inflateHold: 3.9,
  windowExit: 8.6,
  vineHold: 18.4,
  liftHold: 34.6,
  untangleHold: 51.2,
  diveHold: 59.6,
  pearlHold: 81.4,
  chestHold: 100.8,
  finaleSkipTarget: 90.2,
} as const;

export const CHAPTERS: ChapterSpan[] = [
  { id: 'prologue', start: 0, end: 9.4 },
  { id: 'jungle', start: 9.4, end: 21.2 },
  { id: 'city', start: 21.2, end: 34 },
  { id: 'sky', start: 34, end: 46.2 },
  { id: 'cosmos', start: 46.2, end: 59.6 },
  { id: 'dive', start: 59.6, end: 69.4 },
  { id: 'ocean', start: 69.4, end: 88 },
  { id: 'festival', start: 88, end: STORY_DURATION },
];

const SPOTLIGHTS: Array<[number, number]> = [
  [0, 9.8],
  [17.4, 19.6],
  [33.4, 36],
  [50.2, 53.4],
  [58.4, 60.8],
  [80.4, 84],
  [97, STORY_DURATION],
];
const SPOTLIGHT_APPROACH = 1.2;

export function spotlightAt(time: number): number {
  return SPOTLIGHTS.reduce((closest, [from, to]) => {
    const arriving = smoothstep(from - SPOTLIGHT_APPROACH, from, time);
    const leaving = to === STORY_DURATION ? 0 : smoothstep(to, to + SPOTLIGHT_APPROACH, time);
    return Math.max(closest, arriving * (1 - leaving));
  }, 0);
}

export interface Caption {
  id: string;
  from: number;
  to: number;
  text: string;
}

export const CAPTIONS: Caption[] = lines.story;

export function chapterAt(time: number): ChapterSpan {
  for (const chapter of CHAPTERS) {
    if (time < chapter.end) return chapter;
  }
  return CHAPTERS[CHAPTERS.length - 1];
}

export function captionAt(time: number): Caption | null {
  return CAPTIONS.find((caption) => time >= caption.from && time < caption.to) ?? null;
}
