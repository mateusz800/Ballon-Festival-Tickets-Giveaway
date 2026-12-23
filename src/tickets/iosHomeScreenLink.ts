import { IS_IOS } from '../util/platform';
import { currentGiftKey } from './giftKey';

export function keepGiftKeyInIosHomeScreenLink(): void {
  const key = currentGiftKey();
  if (!IS_IOS || !key) return;
  makeIosSaveCurrentAddressInsteadOfStartUrl();
  window.history.replaceState(window.history.state, '', `#k=${key}`);
}

function makeIosSaveCurrentAddressInsteadOfStartUrl(): void {
  document.querySelector('link[rel="manifest"]')?.remove();
}
