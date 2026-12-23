import { EncryptedPdf, TicketIndex } from '../types/experience';
import { currentGiftKey } from './giftKey';

const VAULT_URL = `${import.meta.env.BASE_URL}tickets/`;
const INDEX_FILE = 'index.bin';
const IV_BYTES = 12;

export class MissingGiftKeyError extends Error {}

function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function importGiftKey(): Promise<CryptoKey> {
  const key = currentGiftKey();
  if (!key) throw new MissingGiftKeyError();
  return crypto.subtle.importKey('raw', decodeBase64Url(key), 'AES-GCM', false, ['decrypt']);
}

async function decryptFile(name: string): Promise<ArrayBuffer> {
  const key = await importGiftKey();
  const response = await fetch(`${VAULT_URL}${name}`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const sealed = await response.arrayBuffer();
  const iv = sealed.slice(0, IV_BYTES);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, sealed.slice(IV_BYTES));
}

export async function openTicketIndex(): Promise<TicketIndex> {
  return JSON.parse(new TextDecoder().decode(await decryptFile(INDEX_FILE))) as TicketIndex;
}

export async function openTicketPdf(pdf: EncryptedPdf): Promise<Blob> {
  return new Blob([await decryptFile(pdf.file)], { type: 'application/pdf' });
}
