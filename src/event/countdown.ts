import { EVENT_CONFIG } from '../config/eventConfig';

const DAY_MS = 24 * 60 * 60 * 1000;

function calendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function countdownText(now = new Date()): string | null {
  const days = Math.round((calendarDay(new Date(EVENT_CONFIG.startsAt)) - calendarDay(now)) / DAY_MS);
  if (days < 0) return null;
  if (days === 0) return 'To już dziś!';
  if (days === 1) return 'To już jutro!';
  return `Jeszcze ${days} dni`;
}
