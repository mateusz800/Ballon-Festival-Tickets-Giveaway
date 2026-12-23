import { readStoredList, writeStoredList } from '../util/storage';

const GIFT_KEY_STORAGE = 'balloon-world.gift-key';
const GIFT_KEY_IN_LINK = /^#k=([A-Za-z0-9_-]{43})$/;

function keyFromLink(): string | null {
  return GIFT_KEY_IN_LINK.exec(window.location.hash)?.[1] ?? null;
}

export function rememberGiftKey(): void {
  const key = keyFromLink();
  if (key) writeStoredList(GIFT_KEY_STORAGE, [key]);
}

export function currentGiftKey(): string | null {
  return keyFromLink() ?? readStoredList(GIFT_KEY_STORAGE)[0] ?? null;
}
