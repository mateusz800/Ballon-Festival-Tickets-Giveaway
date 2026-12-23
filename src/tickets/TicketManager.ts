import { EncryptedPdf, TicketLookupResult, TicketRecord } from '../types/experience';
import { saveBlob } from '../util/saveBlob';
import { readStoredList, writeStoredList } from '../util/storage';
import { MissingGiftKeyError, openTicketIndex, openTicketPdf } from './TicketVault';

const UNLOCKED_TICKETS_KEY = 'balloon-world.unlocked-tickets';

export interface WalletContents {
  unlocked: TicketRecord[];
  allTickets: EncryptedPdf;
  total: number;
}

export class TicketManager {
  private tickets: TicketRecord[] = [];

  public async load(): Promise<{ wallet?: WalletContents; error?: string }> {
    try {
      const { tickets, allTickets } = await openTicketIndex();
      this.tickets = tickets;
      return { wallet: { unlocked: this.unlockedTickets(), allTickets, total: this.tickets.length } };
    } catch (error) {
      if (error instanceof MissingGiftKeyError) {
        return { error: 'Bilety otworzą się po wejściu z linku lub kodu QR z prezentu.' };
      }
      console.error(error);
      return { error: 'Nie udało się otworzyć biletów. Sprawdź internet i otwórz ponownie link z prezentu.' };
    }
  }

  public checkBirthDate(day: number, month: number, year: number): TicketLookupResult {
    if (
      !Number.isInteger(day) ||
      !Number.isInteger(month) ||
      !Number.isInteger(year) ||
      day < 1 ||
      day > 31 ||
      month < 1 ||
      month > 12 ||
      year < 1900 ||
      year > 2030
    ) {
      return {
        found: false,
        message: 'Wpisz poprawny dzień, miesiąc oraz pełny rok urodzenia (np. 1996).',
      };
    }
    const birthDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const ticket = this.tickets.find((candidate) => candidate.birthDate === birthDate);
    if (!ticket) {
      return {
        found: false,
        message: 'Nie znaleźliśmy biletu dla tej daty urodzenia. Sprawdź wpisane dane i spróbuj ponownie.',
      };
    }
    this.rememberUnlocked(ticket);
    return { found: true, ticket };
  }

  public async downloadPdf(pdf: EncryptedPdf): Promise<{ ok: boolean; error?: string }> {
    try {
      saveBlob(await openTicketPdf(pdf), pdf.downloadFilename);
      return { ok: true };
    } catch (error) {
      console.error(error);
      return {
        ok: false,
        error: 'Nie udało się pobrać pliku PDF. Sprawdź połączenie i spróbuj ponownie.',
      };
    }
  }

  private unlockedTickets(): TicketRecord[] {
    const ids = readStoredList(UNLOCKED_TICKETS_KEY);
    return this.tickets.filter((ticket) => ids.includes(ticket.id));
  }

  private rememberUnlocked(ticket: TicketRecord): void {
    const ids = new Set([...readStoredList(UNLOCKED_TICKETS_KEY), ticket.id]);
    writeStoredList(UNLOCKED_TICKETS_KEY, [...ids]);
  }
}
