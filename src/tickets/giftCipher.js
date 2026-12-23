const PASSWORD_ITERATIONS = 310000;
const KEY_BITS = 256;

export function normalizePassword(password) {
  return password.normalize('NFC').trim().toLocaleLowerCase('pl');
}

export async function derivePasswordKey(giftKey, password, usage) {
  const typed = new TextEncoder().encode(normalizePassword(password));
  const material = await globalThis.crypto.subtle.importKey('raw', typed, 'PBKDF2', false, ['deriveKey']);
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: giftKey, iterations: PASSWORD_ITERATIONS },
    material,
    { name: 'AES-GCM', length: KEY_BITS },
    false,
    [usage],
  );
}
