import { EVENT_CONFIG } from '../config/eventConfig';
import { saveBlob } from '../util/saveBlob';

const MAX_LINE_BYTES = 73;
const CALENDAR_TITLE = 'World Balloon Festival';
const CALENDAR_LOCATION = `${EVENT_CONFIG.venue}, ${EVENT_CONFIG.address}`;
const CALENDAR_DETAILS = [
  `Wejście o ${EVENT_CONFIG.timeText}, najpóźniej do ${EVENT_CONFIG.lastEntryText}.`,
  EVENT_CONFIG.directions.transit,
  'Pamiętaj o biletach!',
].join('\n');

function toUtcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function escapeIcsText(text: string): string {
  return text.replace(/[\\;,]/g, (char) => `\\${char}`).replace(/\n/g, '\\n');
}

function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  let folded = '';
  let lineBytes = 0;
  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (lineBytes + charBytes > MAX_LINE_BYTES) {
      folded += '\r\n ';
      lineBytes = 1;
    }
    folded += char;
    lineBytes += charBytes;
  }
  return folded;
}

function reminder(trigger: string): string[] {
  return ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${CALENDAR_TITLE}`, `TRIGGER:${trigger}`, 'END:VALARM'];
}

export function buildIcs(): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Balloon World//PL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:gdansk-2027-01-24@balloon-world',
    `DTSTAMP:${toUtcStamp(new Date())}`,
    `DTSTART:${toUtcStamp(new Date(EVENT_CONFIG.startsAt))}`,
    `DTEND:${toUtcStamp(new Date(EVENT_CONFIG.endsAt))}`,
    `SUMMARY:${escapeIcsText(CALENDAR_TITLE)}`,
    `LOCATION:${escapeIcsText(CALENDAR_LOCATION)}`,
    `DESCRIPTION:${escapeIcsText(CALENDAR_DETAILS)}`,
    ...reminder('-P1D'),
    ...reminder('-PT3H'),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(foldIcsLine)
    .join('\r\n');
}

export function saveCalendarFile(): void {
  saveBlob(new Blob([buildIcs()], { type: 'text/calendar;charset=utf-8' }), 'World-Balloon-Festival.ics');
}

export function googleCalendarUrl(): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: CALENDAR_TITLE,
    dates: `${toUtcStamp(new Date(EVENT_CONFIG.startsAt))}/${toUtcStamp(new Date(EVENT_CONFIG.endsAt))}`,
    location: CALENDAR_LOCATION,
    details: CALENDAR_DETAILS,
    ctz: 'Europe/Warsaw',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
