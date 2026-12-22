import { TICKETS_CONFIG } from '../config/ticketsConfig';
import { ITicketProvider, TicketLookupResult } from '../types/experience';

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
      pdfPath: match.pdfPath,
      downloadFilename: match.downloadFilename,
    };
  }
}

export class TicketManager {
  private lastVerified: TicketLookupResult | null = null;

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
    this.lastVerified = result.found ? result : null;
    return result;
  }

  public clearVerified(): void {
    this.lastVerified = null;
  }

  /**
   * Pobiera oryginalny plik PDF z /tickets/ w sposób niezawodny na Android Chrome, iOS i desktopie.
   */
  public async downloadVerifiedPdf(): Promise<{ ok: boolean; error?: string }> {
    if (!this.lastVerified?.found || !this.lastVerified.pdfPath) {
      return { ok: false, error: 'Najpierw zweryfikuj datę urodzenia.' };
    }

    const url = this.lastVerified.pdfPath;
    const filename = this.lastVerified.downloadFilename ?? 'World-Balloon-Festival-Bilet.pdf';

    try {
      const response = await fetch(url);
      const contentType = response.headers.get('content-type') ?? '';
      if (!response.ok || contentType.includes('text/html')) {
        return {
          ok: false,
          error:
            'Plik PDF biletu nie został jeszcze umieszczony w folderze /public/tickets/.',
        };
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Nie udało się pobrać pliku PDF. Sprawdź połączenie i spróbuj ponownie.',
      };
    }
  }
}
