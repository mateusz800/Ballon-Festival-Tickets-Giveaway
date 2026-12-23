export function normalizePassword(password: string): string;

export function derivePasswordKey(
  giftKey: Uint8Array<ArrayBuffer>,
  password: string,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey>;
