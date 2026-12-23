import { EncryptedPdf, TicketIndex } from '../types/experience';
import { saveBlob } from '../util/saveBlob';
import { readStoredList, writeStoredList } from '../util/storage';
import { hasGiftKey, openTicketPdf, openVault, WrongPasswordError } from './TicketVault';

const PASSWORD_STORAGE = 'balloon-world.gift-password';
const MISSING_KEY_MESSAGE = 'Bilety otworzą się po wejściu z linku lub kodu QR z prezentu.';
const WRONG_PASSWORD_MESSAGE = 'To nie to hasło. Sprawdź je i spróbuj jeszcze raz.';
const UNREACHABLE_MESSAGE = 'Nie udało się otworzyć biletów. Sprawdź internet i otwórz ponownie link z prezentu.';

export interface UnlockResult {
  wallet?: TicketIndex;
  error?: string;
}

export class TicketManager {
  private key: CryptoKey | null = null;

  public async restore(): Promise<UnlockResult> {
    if (!hasGiftKey()) return { error: MISSING_KEY_MESSAGE };
    const [password] = readStoredList(PASSWORD_STORAGE);
    if (!password) return {};
    const result = await this.unlock(password);
    if (result.error === WRONG_PASSWORD_MESSAGE) {
      writeStoredList(PASSWORD_STORAGE, []);
      return {};
    }
    return result;
  }

  public async unlock(password: string): Promise<UnlockResult> {
    if (!hasGiftKey()) return { error: MISSING_KEY_MESSAGE };
    try {
      const { index, key } = await openVault(password);
      this.key = key;
      writeStoredList(PASSWORD_STORAGE, [password]);
      return { wallet: index };
    } catch (error) {
      if (error instanceof WrongPasswordError) return { error: WRONG_PASSWORD_MESSAGE };
      console.error(error);
      return { error: UNREACHABLE_MESSAGE };
    }
  }

  public async downloadPdf(pdf: EncryptedPdf): Promise<{ ok: boolean; error?: string }> {
    try {
      if (!this.key) throw new Error('Tickets are still locked');
      saveBlob(await openTicketPdf(this.key, pdf), pdf.downloadFilename);
      return { ok: true };
    } catch (error) {
      console.error(error);
      return {
        ok: false,
        error: 'Nie udało się pobrać pliku PDF. Sprawdź połączenie i spróbuj ponownie.',
      };
    }
  }
}
