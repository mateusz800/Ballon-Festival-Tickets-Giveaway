import React, { useEffect, useState } from 'react';
import { Download, Gift, LoaderCircle, Ticket } from 'lucide-react';
import { TicketManager, UnlockResult } from '../tickets/TicketManager';
import { EncryptedPdf, TicketIndex, TicketRecord } from '../types/experience';

function ticketLabel(ticket: TicketRecord, tickets: TicketRecord[]): string {
  const sameType = tickets.filter(({ type }) => type === ticket.type);
  const number = sameType.length > 1 ? ` ${sameType.indexOf(ticket) + 1}` : '';
  return `Tylko bilet ${ticket.type}${number}`;
}

export const TicketWallet: React.FC<{ manager: TicketManager }> = ({ manager }) => {
  const [wallet, setWallet] = useState<TicketIndex | null>(null);
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  const show = ({ wallet: opened, error }: UnlockResult) => {
    if (opened) setWallet(opened);
    setNotice(error ?? null);
    setBusy(false);
  };

  useEffect(() => {
    let cancelled = false;
    void manager.restore().then((result) => {
      if (!cancelled) show(result);
    });
    return () => {
      cancelled = true;
    };
  }, [manager]);

  const unlock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password.trim()) {
      setNotice('Wpisz hasło do prezentu.');
      return;
    }
    setNotice(null);
    setBusy(true);
    show(await manager.unlock(password));
  };

  const download = async (pdf: EncryptedPdf) => {
    setNotice(null);
    setBusy(true);
    const result = await manager.downloadPdf(pdf);
    if (!result.ok) setNotice(result.error ?? 'Nie udało się pobrać biletu.');
    setBusy(false);
  };

  const busyIcon = <LoaderCircle className="h-5 w-5 animate-spin" />;

  return (
    <section aria-label="Bilety" className="text-left">
      {!wallet && (
        <form onSubmit={(event) => void unlock(event)} noValidate>
          <label className="block">
            <span className="block text-center text-sm font-semibold">Wpisz hasło, aby otworzyć prezent</span>
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 h-12 w-full select-text rounded-[10px] border-2 border-black bg-white px-3 text-center text-base font-semibold outline-none focus:border-festival-amber"
            />
          </label>
          <button type="submit" disabled={busy} className="festival-button mt-3 w-full text-lg">
            {busy ? busyIcon : <Gift className="h-5 w-5" />}
            Otwórz prezent
          </button>
        </form>
      )}

      {wallet && (
        <>
          <button type="button" disabled={busy} onClick={() => void download(wallet.allTickets)} className="festival-button w-full text-lg">
            {busy ? busyIcon : <Download className="h-5 w-5" />}
            Pobierz wszystkie bilety
          </button>
          <ul className="mt-2 space-y-2">
            {wallet.tickets.map((ticket) => (
              <li key={ticket.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void download(ticket)}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-[10px] bg-festival-yellow px-4 text-left font-bold transition active:scale-[0.98]"
                >
                  <Ticket className="h-5 w-5 shrink-0" />
                  <span className="grow">{ticketLabel(ticket, wallet.tickets)}</span>
                  <Download className="h-5 w-5 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {notice && (
        <p role="alert" className="mt-3 rounded-[10px] bg-[#ffe3ec] px-4 py-3 text-sm font-medium text-[#8a0f3c]">
          {notice}
        </p>
      )}
    </section>
  );
};
