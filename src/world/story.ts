export type ChapterId = 'prologue' | 'jungle' | 'city' | 'ocean' | 'cosmos' | 'festival';

export interface ChapterSpan {
  id: ChapterId;
  start: number;
  end: number;
  title: string | null;
}

export const STORY_DURATION = 69;

export const STORY_TIMES = {
  inflateHold: 3.9,
  windowExit: 8.6,
  untangleHold: 50.2,
  chestHold: 66.8,
  finaleSkipTarget: 56.2,
} as const;

export const CHAPTERS: ChapterSpan[] = [
  { id: 'prologue', start: 0, end: 9.4, title: null },
  { id: 'jungle', start: 9.4, end: 21.2, title: 'Kraina I · Balonowa Dżungla' },
  { id: 'city', start: 21.2, end: 33.2, title: 'Kraina II · Powietrzna Architektura' },
  { id: 'ocean', start: 33.2, end: 45.2, title: 'Kraina III · Wodny Świat' },
  { id: 'cosmos', start: 45.2, end: 56.2, title: 'Kraina IV · Kosmos' },
  { id: 'festival', start: 56.2, end: STORY_DURATION, title: 'Kraina V · Festiwal Balonów' },
];

export interface Caption {
  from: number;
  to: number;
  text: string;
}

export const CAPTIONS: Caption[] = [
  { from: 0.4, to: 3.9, text: 'Gdańsk. Noc przed otwarciem miasta zbudowanego z balonów.' },
  { from: 3.9, to: 5.6, text: 'Na stole w pracowni czekał mały, złoty balonik…' },
  { from: 5.6, to: 9.2, text: '…który marzył, by zobaczyć wszystkie pięć krain. Nazywał się Iskierka.' },
  { from: 10.4, to: 15.2, text: 'Pierwsza brama prowadziła prosto do dżungli.' },
  { from: 15.4, to: 20.6, text: 'Małpy, papugi, słoń i lew — wszystko z tysięcy balonów.' },
  { from: 22.2, to: 27.4, text: 'Potem miasto marzeń: gdański Żuraw, Wieża Eiffla i Big Ben w jednym miejscu.' },
  { from: 27.6, to: 32.6, text: 'Nawet Koloseum ułożono tu z balonów.' },
  { from: 34.2, to: 39.4, text: 'Za błękitną bramą wszystko stało się lekkie jak woda.' },
  { from: 39.6, to: 44.6, text: 'Ośmiornica pomachała, a wieloryb zaśpiewał na powitanie.' },
  { from: 46.0, to: 50.2, text: 'W kosmosie zerwał się słoneczny wiatr i wplątał Iskierkę w satelitę!' },
  { from: 50.2, to: 51.4, text: 'Jedno ukłucie anteny i będzie po niej…' },
  { from: 51.6, to: 55.6, text: 'Udało się! Rakieta wystartowała, a Droga Mleczna zalśniła.' },
  { from: 57.2, to: 61.8, text: 'Wieczorem Iskierka dotarła na wielki Festiwal Balonów.' },
  { from: 62.0, to: 66.8, text: 'A na samym końcu drogi… niespodzianka. Dla Ciebie.' },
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
