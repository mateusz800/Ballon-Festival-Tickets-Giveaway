import { TICKETS_CONFIG } from '../config/ticketsConfig';
import { ITicketProvider, TicketLookupResult, TicketRecord } from '../types/experience';
import { saveBlob } from '../util/saveBlob';
import { readStoredList, writeStoredList } from '../util/storage';

const UNLOCKED_TICKETS_KEY = 'balloon-world.unlocked-tickets';

export class LocalConfigTicketProvider implements ITicketProvider {
  async verifyBirthDate(day: number, month: number, year: number): Promise<TicketLookupResult> {
    const normalized = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const match = TICKETS_CONFIG.find((t) => t.birthDate === normalized);

    if (!match) {
      return {
        found: false,
        message:
          'Nie znaleźliśmy biletu dla tej daty urodzenia. Sprawdź wpisane dane i spróbuj ponownie.',
      };
    }

    return {
      found: true,
      ticket: match,
    };
  }

  findByIds(ids: string[]): TicketRecord[] {
    return TICKETS_CONFIG.filter((ticket) => ids.includes(ticket.id));
  }

  totalCount(): number {
    return TICKETS_CONFIG.length;
  }
}

export class TicketManager {
  constructor(private readonly provider: ITicketProvider = new LocalConfigTicketProvider()) {}

  public async checkBirthDate(
    day: number,
    month: number,
    year: number
  ): Promise<TicketLookupResult> {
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
    const result = await this.provider.verifyBirthDate(day, month, year);
    if (result.ticket) this.rememberUnlocked(result.ticket);
    return result;
  }

  public unlockedTickets(): TicketRecord[] {
    return this.provider.findByIds(readStoredList(UNLOCKED_TICKETS_KEY));
  }

  public totalCount(): number {
    return this.provider.totalCount();
  }

  private rememberUnlocked(ticket: TicketRecord): void {
    const ids = new Set([...readStoredList(UNLOCKED_TICKETS_KEY), ticket.id]);
    writeStoredList(UNLOCKED_TICKETS_KEY, [...ids]);
  }

  /**
   * Pobiera oryginalny plik PDF z /tickets/ w sposób niezawodny na Android Chrome, iOS i desktopie.
   */
  public async downloadPdf(ticket: TicketRecord): Promise<{ ok: boolean; error?: string }> {
    try {
      const response = await fetch(ticket.pdfPath);
      const contentType = response.headers.get('content-type') ?? '';
      if (!response.ok || contentType.includes('text/html')) {
        return {
          ok: false,
          error:
            'Plik PDF biletu nie został jeszcze umieszczony w folderze /public/tickets/.',
        };
      }
      saveBlob(await response.blob(), ticket.downloadFilename);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Nie udało się pobrać pliku PDF. Sprawdź połączenie i spróbuj ponownie.',
      };
    }
  }
}
