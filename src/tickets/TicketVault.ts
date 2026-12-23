import { EncryptedPdf, TicketIndex } from '../types/experience';
import { derivePasswordKey } from './giftCipher';
import { currentGiftKey } from './giftKey';

const VAULT_URL = `${import.meta.env.BASE_URL}tickets/`;
const INDEX_FILE = 'index.bin';
const IV_BYTES = 12;

export class MissingGiftKeyError extends Error {}
export class WrongPasswordError extends Error {}

export interface OpenedVault {
  index: TicketIndex;
  key: CryptoKey;
}

function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function hasGiftKey(): boolean {
  return currentGiftKey() !== null;
}

async function decryptFile(key: CryptoKey, name: string): Promise<ArrayBuffer> {
  const response = await fetch(`${VAULT_URL}${name}`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const sealed = await response.arrayBuffer();
  const iv = sealed.slice(0, IV_BYTES);
  try {
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed.slice(IV_BYTES));
  } catch (error) {
    if (error instanceof DOMException && error.name === 'OperationError') throw new WrongPasswordError();
    throw error;
  }
}

export async function openVault(password: string): Promise<OpenedVault> {
  const giftKey = currentGiftKey();
  if (!giftKey) throw new MissingGiftKeyError();
  const key = await derivePasswordKey(decodeBase64Url(giftKey), password, 'decrypt');
  const index = JSON.parse(new TextDecoder().decode(await decryptFile(key, INDEX_FILE))) as TicketIndex;
  return { index, key };
}

export async function openTicketPdf(key: CryptoKey, pdf: EncryptedPdf): Promise<Blob> {
  return new Blob([await decryptFile(key, pdf.file)], { type: 'application/pdf' });
}
