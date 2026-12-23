const FONT_TIMEOUT_MS = 4000;
const FESTIVAL_FONTS = ['800 48px Poppins', '900 48px Poppins'];
const POLISH_SAMPLE = 'ABCŁĘŃŚŻ018';

export async function loadFestivalFont(): Promise<void> {
  const loading = Promise.allSettled(FESTIVAL_FONTS.map((font) => document.fonts.load(font, POLISH_SAMPLE)));
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS));
  await Promise.race([loading, timeout]);
}
