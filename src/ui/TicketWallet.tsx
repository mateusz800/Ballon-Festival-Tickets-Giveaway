import React, { useEffect, useState } from 'react';
import { Download, LoaderCircle, Plus, Ticket } from 'lucide-react';
import { TicketManager } from '../tickets/TicketManager';
import { TicketRecord } from '../types/experience';

const BIRTH_DATE_FIELDS = [
  { name: 'day', label: 'Dzień', placeholder: 'DD', maxLength: 2 },
  { name: 'month', label: 'Miesiąc', placeholder: 'MM', maxLength: 2 },
  { name: 'year', label: 'Rok', placeholder: 'RRRR', maxLength: 4 },
] as const;

const EMPTY_BIRTH_DATE = { day: '', month: '', year: '' };

export const TicketWallet: React.FC<{ manager: TicketManager }> = ({ manager }) => {
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [birthDate, setBirthDate] = useState(EMPTY_BIRTH_DATE);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void manager.load().then(({ wallet, error }) => {
      if (cancelled) return;
      if (!wallet) {
        setNotice(error ?? 'Nie udało się otworzyć biletów.');
        return;
      }
      setTickets(wallet.unlocked);
      setTotal(wallet.total);
      setFormOpen(wallet.unlocked.length === 0);
    });
    return () => {
      cancelled = true;
    };
  }, [manager]);

  const unlock = (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);
    const result = manager.checkBirthDate(Number(birthDate.day), Number(birthDate.month), Number(birthDate.year));
    if (!result.ticket) {
      setNotice(result.message ?? 'Niepoprawna data urodzenia.');
      return;
    }
    const unlocked = result.ticket;
    setTickets((current) => (current.some(({ id }) => id === unlocked.id) ? current : [...current, unlocked]));
    setBirthDate(EMPTY_BIRTH_DATE);
    setFormOpen(false);
  };

  const download = async (requested: TicketRecord[]) => {
    setNotice(null);
    setDownloading(true);
    for (const ticket of requested) {
      const result = await manager.downloadPdf(ticket);
      if (!result.ok) {
        setNotice(result.error ?? 'Nie udało się pobrać biletu.');
        break;
      }
    }
    setDownloading(false);
  };

  return (
    <section aria-label="Bilety" className="text-left">
      {tickets.length > 0 && (
        <button type="button" disabled={downloading} onClick={() => void download(tickets)} className="festival-button w-full text-lg">
          {downloading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
          {tickets.length === 1 ? `Pobierz bilet (${tickets[0].ageLabel})` : `Pobierz bilety (${tickets.length})`}
        </button>
      )}

      {tickets.length > 1 && (
        <ul className="mt-2 space-y-2">
          {tickets.map((ticket, index) => (
            <li key={ticket.id}>
              <button
                type="button"
                disabled={downloading}
                onClick={() => void download([ticket])}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-[10px] bg-festival-yellow px-4 text-left font-bold transition active:scale-[0.98]"
              >
                <Ticket className="h-5 w-5 shrink-0" />
                <span className="grow">
                  Bilet {index + 1} ({ticket.ageLabel})
                </span>
                <Download className="h-5 w-5 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!formOpen && tickets.length < total && (
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="mt-1 flex min-h-[44px] w-full items-center justify-center gap-2 text-sm font-semibold underline-offset-4 hover:underline"
        >
          <Plus className="h-4 w-4" />
          Dodaj kolejny bilet ({tickets.length} z {total})
        </button>
      )}

      {formOpen && (
        <form onSubmit={(event) => unlock(event)} className={tickets.length > 0 ? 'mt-4' : ''} noValidate>
          <p className="text-balance text-center text-sm">Wpisz datę urodzenia, a pojawi się Twój bilet.</p>
          <div className="mt-3 grid grid-cols-[1fr_1fr_1.35fr] gap-2">
            {BIRTH_DATE_FIELDS.map(({ name, label, placeholder, maxLength }) => (
              <label key={name} className="block">
                <span className="mb-1 block text-xs font-semibold">{label}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={maxLength}
                  placeholder={placeholder}
                  value={birthDate[name]}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '');
                    setBirthDate((current) => ({ ...current, [name]: digits }));
                  }}
                  className="tabular-nums h-12 w-full select-text rounded-[10px] border-2 border-black bg-white text-center text-base font-semibold outline-none placeholder:text-black/50 focus:border-festival-amber"
                />
              </label>
            ))}
          </div>
          <button type="submit" className="festival-button mt-3 w-full">
            <Ticket className="h-5 w-5" />
            Odblokuj bilet
          </button>
        </form>
      )}

      {notice && (
        <p role="alert" className="mt-3 rounded-[10px] bg-[#ffe3ec] px-4 py-3 text-sm font-medium text-[#8a0f3c]">
          {notice}
        </p>
      )}
    </section>
  );
};
