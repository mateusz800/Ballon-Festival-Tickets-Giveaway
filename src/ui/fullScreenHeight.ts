import { IS_IOS } from '../util/platform';
import { isRunningStandalone } from './installPrompt';

const FULL_SCREEN_CLASS = 'ios-full-screen';
const HEIGHT_VARIABLE = '--full-screen-height';

function physicalScreen(): { width: number; height: number } {
  const shorter = Math.min(window.screen.width, window.screen.height);
  const longer = Math.max(window.screen.width, window.screen.height);
  const isLandscape = window.matchMedia('(orientation: landscape)').matches;
  return isLandscape ? { width: longer, height: shorter } : { width: shorter, height: longer };
}

function fitToPhysicalScreen(): void {
  const { width, height } = physicalScreen();
  const appSpansScreenWidth = window.innerWidth === width;
  const root = document.documentElement;
  root.classList.toggle(FULL_SCREEN_CLASS, appSpansScreenWidth);
  root.style.setProperty(HEIGHT_VARIABLE, `${height}px`);
}

export function coverWholeScreenOnIos(): void {
  if (!IS_IOS || !isRunningStandalone()) return;
  fitToPhysicalScreen();
  window.addEventListener('resize', fitToPhysicalScreen);
}
