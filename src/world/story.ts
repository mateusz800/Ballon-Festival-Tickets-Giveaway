import { smoothstep } from './util/math';

export type ChapterId = 'prologue' | 'jungle' | 'city' | 'sky' | 'cosmos' | 'dive' | 'ocean' | 'festival';

export interface ChapterSpan {
  id: ChapterId;
  start: number;
  end: number;
  title: string | null;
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
  { id: 'prologue', start: 0, end: 9.4, title: null },
  { id: 'jungle', start: 9.4, end: 21.2, title: 'Balonowa Dżungla' },
  { id: 'city', start: 21.2, end: 34, title: 'Powietrzna Architektura' },
  { id: 'sky', start: 34, end: 46.2, title: 'W górę, ponad chmury' },
  { id: 'cosmos', start: 46.2, end: 59.6, title: 'Kosmos i Galaktyka' },
  { id: 'dive', start: 59.6, end: 69.4, title: 'W dół, aż na samo dno' },
  { id: 'ocean', start: 69.4, end: 88, title: 'Wodny Świat' },
  { id: 'festival', start: 88, end: STORY_DURATION, title: 'Festiwal Balonów' },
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
  from: number;
  to: number;
  text: string;
}

export const CAPTIONS: Caption[] = [
  { from: 0.4, to: 3.9, text: 'Gdańsk. Poranek przed wielkim Festiwalem Balonów.' },
  { from: 3.9, to: 5.6, text: 'Na stole w pracowni czekał mały, złoty balonik. Iskierka.' },
  { from: 5.6, to: 9.2, text: 'Marzyła o Festiwalu, ale nie chciała lecieć tam sama. Ruszyła więc szukać przyjaciół.' },
  { from: 10.4, to: 14.8, text: 'W dżungli wszystko biegało, skakało i fruwało.' },
  { from: 15.2, to: 18.7, text: '„Pomocy!” — zawołał ktoś z lian. To był Listek.' },
  { from: 19.0, to: 21.0, text: 'Od tej chwili lecieli już we dwoje.' },
  { from: 22.2, to: 27.4, text: 'W mieście pytali o drogę wszystkich: psy, koty, a nawet kaczki.' },
  { from: 27.6, to: 32.6, text: '„Jeden balonik mieszka wśród gwiazd” — wybił Big Ben.' },
  { from: 33.2, to: 35.4, text: 'Trzeba było wzbić się wyżej niż kiedykolwiek.' },
  { from: 36.4, to: 40.4, text: 'Miasto malało, a morze robiło się coraz większe…' },
  { from: 42.4, to: 46.0, text: '…aż ponad chmurami otworzył się kosmos.' },
  { from: 47.0, to: 51.4, text: 'A tam Kometka! Zaplątała się w anteny satelity.' },
  { from: 52.4, to: 55.6, text: 'Uwolniona! I było ich już troje.' },
  { from: 55.8, to: 58.6, text: '„Znam jeszcze kogoś” — szepnęła. — „Mieszka na dnie morza.”' },
  { from: 58.8, to: 61.2, text: 'A to znaczy: cała droga w dół.' },
  { from: 63.0, to: 67.6, text: 'Przez chmury, przez wiatr, prosto w morze!' },
  { from: 70.6, to: 75.4, text: 'Pod wodą zrobiło się cicho i błękitnie.' },
  { from: 75.6, to: 79.6, text: 'Wieloryb śpiewem wskazał drogę do starej muszli.' },
  { from: 80.0, to: 82.4, text: 'W środku spała Perełka.' },
  { from: 83.2, to: 87.0, text: 'Teraz była ich czwórka. Popłynęli razem ku światłu.' },
  { from: 89.0, to: 94.6, text: 'Na brzegu czekał Festiwal i wszyscy znajomi z podróży.' },
  { from: 95.0, to: 100.8, text: 'A w skrzyni cztery bilety. Po jednym dla każdego.' },
];

export function chapterAt(time: number): ChapterSpan {
  for (const chapter of CHAPTERS) {
    if (time < chapter.end) return chapter;
  }
  return CHAPTERS[CHAPTERS.length - 1];
}

export function captionAt(time: number): string | null {
  for (const caption of CAPTIONS) {
    if (time >= caption.from && time < caption.to) return caption.text;
  }
  return null;
}
