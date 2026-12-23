import { createCipheriv, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import QRCode from 'qrcode';
import { build } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE_DIR = path.join(ROOT, 'private/tickets');
const TICKET_LIST = path.join(SOURCE_DIR, 'tickets.json');
const KEY_FILE = path.join(ROOT, 'private/gift-key.txt');
const GIFT_DIR = path.join(ROOT, 'private/prezent');
const VAULT_DIR = path.join(ROOT, 'public/tickets');
const CARD_TEMPLATE = path.join(ROOT, 'scripts/templates/card.html');
const PREVIEW_IMAGE = path.join(ROOT, 'public/og-image.png');
const ALL_TICKETS = { file: 'bilety-wszystkie.bin', downloadFilename: 'World-Balloon-Festival-Bilety.pdf' };
const TICKET_TYPES = ['normalny', 'ulgowy'];
const NO_PASSWORD = '';
const KEY_BYTES = 32;
const IV_BYTES = 12;

function fail(message) {
  console.error(`\nBłąd: ${message}\n`);
  process.exit(1);
}

function readSiteUrl() {
  const address = process.argv[2];
  if (!address) fail('podaj adres strony, np. npm run gift -- https://moj-prezent.pages.dev');
  if (!URL.canParse(address) || new URL(address).protocol !== 'https:') {
    fail(`"${address}" nie jest adresem https://`);
  }
  return new URL(address).origin;
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function readTickets() {
  if (!fs.existsSync(TICKET_LIST)) {
    fs.mkdirSync(SOURCE_DIR, { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'scripts/tickets.example.json'), TICKET_LIST);
    fail(`utworzyłem ${TICKET_LIST}. Wpisz w nim daty urodzenia i dodaj obok pliki PDF.`);
  }
  const tickets = JSON.parse(fs.readFileSync(TICKET_LIST, 'utf8'));
  const usedDates = new Set();
  return tickets.map(({ type, birthDate, pdf }, index) => {
    if (!TICKET_TYPES.includes(type)) fail(`${pdf}: pole "type" musi mieć wartość ${TICKET_TYPES.join(' albo ')}, jest "${type}"`);
    if (!isRealDate(birthDate)) fail(`${pdf}: wpisz datę urodzenia jako RRRR-MM-DD, jest "${birthDate}"`);
    if (usedDates.has(birthDate)) fail(`data ${birthDate} powtarza się, więc drugi bilet byłby nieosiągalny`);
    usedDates.add(birthDate);
    const pdfPath = path.join(SOURCE_DIR, pdf);
    if (!fs.existsSync(pdfPath)) fail(`brakuje pliku ${pdfPath}`);
    const content = fs.readFileSync(pdfPath);
    if (!content.subarray(0, 1024).includes('%PDF-')) fail(`${pdf} nie jest plikiem PDF`);
    const number = index + 1;
    return {
      content,
      pdf,
      record: {
        id: `ticket-${number}`,
        type,
        birthDate,
        file: `bilet-${number}.bin`,
        downloadFilename: `World-Balloon-Festival-Bilet-${number}.pdf`,
      },
    };
  });
}

async function openPdf({ content, pdf }) {
  try {
    return await PDFDocument.load(content, { password: NO_PASSWORD });
  } catch (error) {
    return fail(`nie da się połączyć pliku ${pdf} z pozostałymi (${error.message})`);
  }
}

async function mergeTickets(tickets) {
  const merged = await PDFDocument.create();
  for (const ticket of tickets) {
    const source = await openPdf(ticket);
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }
  return merged.save();
}

function readOrCreateKey() {
  if (!fs.existsSync(KEY_FILE)) fs.writeFileSync(KEY_FILE, randomBytes(KEY_BYTES).toString('base64url'));
  const key = Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'base64url');
  if (key.length !== KEY_BYTES) fail(`${KEY_FILE} jest uszkodzony`);
  return key;
}

function encrypt(key, content) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, cipher.update(content), cipher.final(), cipher.getAuthTag()]);
}

function writeVault(key, tickets, mergedTickets) {
  fs.rmSync(VAULT_DIR, { recursive: true, force: true });
  fs.mkdirSync(VAULT_DIR, { recursive: true });
  for (const { record, content } of tickets) {
    fs.writeFileSync(path.join(VAULT_DIR, record.file), encrypt(key, content));
  }
  fs.writeFileSync(path.join(VAULT_DIR, ALL_TICKETS.file), encrypt(key, mergedTickets));
  const index = JSON.stringify({ tickets: tickets.map(({ record }) => record), allTickets: ALL_TICKETS });
  fs.writeFileSync(path.join(VAULT_DIR, 'index.bin'), encrypt(key, Buffer.from(index)));
}

async function writeGift(link) {
  fs.mkdirSync(GIFT_DIR, { recursive: true });
  const qr = await QRCode.toString(link, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' });
  const preview = `data:image/png;base64,${fs.readFileSync(PREVIEW_IMAGE).toString('base64')}`;
  const card = fs
    .readFileSync(CARD_TEMPLATE, 'utf8')
    .replace('{{PREVIEW}}', () => preview)
    .replace('{{QR}}', () => qr);
  fs.writeFileSync(path.join(GIFT_DIR, 'kartka.html'), card);
  fs.writeFileSync(path.join(GIFT_DIR, 'link.txt'), link);
  await QRCode.toFile(path.join(GIFT_DIR, 'qr.png'), link, { width: 1000, margin: 4 });
}

const siteUrl = readSiteUrl();
const tickets = readTickets();
const mergedTickets = await mergeTickets(tickets);
const key = readOrCreateKey();
writeVault(key, tickets, mergedTickets);
process.env.SITE_URL = siteUrl;
await build({ root: ROOT });
await writeGift(`${siteUrl}/#k=${key.toString('base64url')}`);

console.log(`
Gotowe (${tickets.length} bilety zaszyfrowane).
1. Wgraj folder dist na ${siteUrl}
2. Wydrukuj private/prezent/kartka.html albo wyślij link z private/prezent/link.txt
`);
