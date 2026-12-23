import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, RotateCcw, Ticket, X, Download, CheckCircle2 } from 'lucide-react';
import { EVENT_CONFIG } from './config/eventConfig';
import { TicketManager } from './tickets/TicketManager';
import { ExperienceUIState } from './types/experience';
import { OfflineIndicator } from './ui/OfflineIndicator';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { UIManager } from './ui/UIManager';
import { Engine } from './world/Engine';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const flashOverlayRef = useRef<HTMLDivElement | null>(null);
  const ticketManager = useMemo(() => new TicketManager(), []);
  const uiManager = useMemo(() => new UIManager(), []);

  const engineRef = useRef<Engine | null>(null);

  const [uiState, setUiState] = useState<ExperienceUIState>({
    loadingProgress: 0,
    isReady: false,
    webglError: false,
    activeScene: 'prologue',
    elapsed: 0,
    isMuted: false,
    interactionHint: null,
    showInvitation: false,
    showInvitationDetails: false,
    caption: null,
    chapterTitle: null,
  });

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [ticketVerified, setTicketVerified] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = uiManager.subscribe(setUiState);
    return () => {
      unsub();
      uiManager.dispose();
    };
  }, [uiManager]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    if (!Engine.isSupported()) {
      uiManager.showWebGLError();
      return;
    }
    let cancelled = false;
    const engine = new Engine(mount, {
      onProgress: (pct) => uiManager.setLoadingProgress(pct),
      onReady: () => {
        if (cancelled) return;
        uiManager.markReady();
        engine.start();
      },
      onHint: (hint) => uiManager.setInteractionHint(hint),
      onCaption: (caption) => uiManager.setCaption(caption),
      onChapter: (id, title) => uiManager.setChapter(id, title),
      onFlash: (intensity) => {
        if (flashOverlayRef.current) flashOverlayRef.current.style.opacity = String(Math.min(0.85, intensity * 0.55));
      },
      onChestOpened: () => uiManager.revealInvitationAfterChest(),
    });
    engineRef.current = engine;
    if (import.meta.env.DEV) Object.assign(window, { balloonEngine: engine });
    engine.init().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) uiManager.showWebGLError();
    });
    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
  }, [uiManager]);

  const handleToggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    uiManager.setMuted(engine.toggleMute());
  };

  const handleSkipToInvitation = () => {
    engineRef.current?.skipToFinale();
  };

  const handleReplay = () => {
    setTicketModalOpen(false);
    setTicketVerified(false);
    setTicketError(null);
    setDownloadNotice(null);
    ticketManager.clearVerified();
    uiManager.hideInvitation();
    if (flashOverlayRef.current) flashOverlayRef.current.style.opacity = '0';
    engineRef.current?.restart();
  };

  const handleVerifyDob = async (e: React.FormEvent) => {
    e.preventDefault();
    setTicketError(null);
    setDownloadNotice(null);
    setTicketVerified(false);

    const res = await ticketManager.checkBirthDate(
      Number(dobDay),
      Number(dobMonth),
      Number(dobYear)
    );

    if (res.found) {
      setTicketVerified(true);
    } else {
      setTicketError(res.message ?? 'Niepoprawna data urodzenia.');
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadNotice(null);
    const res = await ticketManager.downloadVerifiedPdf();
    if (!res.ok && res.error) {
      setDownloadNotice(res.error);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0d18] text-[#f8f9fc]">
      {/* Izolowany kontener WebGL */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      <div
        ref={flashOverlayRef}
        className="pointer-events-none fixed inset-0 z-20 bg-[radial-gradient(circle_at_50%_20%,rgba(235,240,255,0.9)_0%,rgba(200,215,255,0.4)_55%,rgba(180,200,255,0.1)_100%)] mix-blend-screen"
        style={{ opacity: 0 }}
      />

      {/* Ekran ładowania */}
      {!uiState.isReady && !uiState.webglError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d18] p-6">
          <div className="w-full max-w-xs text-center">
            <div className="animate-gentle-float mx-auto mb-5 h-14 w-11 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff6c2,#f6c95b_55%,#d99b26)] shadow-[0_0_28px_rgba(246,201,91,0.4)]" />
            <p className="mb-4 text-sm tracking-wide text-[#c6cde0]">
              Pompujemy balony i budzimy świat…
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#f6c95b] via-[#ff8fab] to-[#7bdff2] transition-all duration-300"
                style={{ width: `${uiState.loadingProgress}%` }}
              />
            </div>
            <span className="tabular-nums mt-2 inline-block text-xs text-[#9aa5c4]">
              {uiState.loadingProgress}%
            </span>
          </div>
        </div>
      )}

      {/* Minimalistyczny HUD w trakcie filmu */}
      {uiState.isReady && !uiState.showInvitation && !uiState.webglError && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 pb-7 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={uiState.isMuted ? 'Włącz dźwięk' : 'Wycisz dźwięk'}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-[#101424]/80 text-[#f8f9fc] transition hover:bg-[#1a2038] active:scale-95"
              >
                {uiState.isMuted ? (
                  <VolumeX className="h-4 w-4 text-[#c6cde0]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#f6c95b]" />
                )}
              </button>
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={handleSkipToInvitation}
              className="pointer-events-auto min-h-[44px] rounded-full border border-white/15 bg-[#101424]/80 px-4 py-2 text-xs font-medium tracking-wide text-[#f8f9fc] transition hover:bg-[#1a2038] active:scale-95 whitespace-nowrap shrink-0"
            >
              Pomiń film
            </button>
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-[22%] flex justify-center px-6">
            <h2
              key={uiState.chapterTitle ?? 'none'}
              className={`font-display text-center text-2xl italic tracking-wide text-[#fff4d6] drop-shadow-[0_2px_18px_rgba(0,0,0,0.7)] sm:text-4xl ${uiState.chapterTitle ? 'animate-chapter-title' : 'opacity-0'}`}
            >
              {uiState.chapterTitle}
            </h2>
          </div>

          <div className="flex flex-col items-center gap-3">
            {uiState.interactionHint && (
              <div className="animate-gentle-float rounded-full border border-[#f6c95b]/45 bg-[#101424]/80 px-5 py-2.5 text-sm font-medium tracking-wide text-[#fff8de] shadow-xl backdrop-blur-sm">
                {uiState.interactionHint}
              </div>
            )}
            <p
              key={uiState.caption ?? 'empty'}
              className={`font-display max-w-2xl text-balance text-center text-base italic leading-snug text-[#f8f3e6] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-xl ${uiState.caption ? 'animate-caption' : 'opacity-0'}`}
            >
              {uiState.caption ?? '\u00a0'}
            </p>
          </div>
        </div>
      )}

      {/* Scena 6: Zaproszenie */}
      {uiState.showInvitation && !ticketModalOpen && (
        <div className="animate-fade-in fixed inset-0 z-20 flex items-center justify-center bg-[#090b15]/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#111526]/95 p-7 text-center shadow-2xl sm:p-8">
            <p className="font-display text-xl italic text-[#ffe8a3]">
              Mam dla Ciebie coś wyjątkowego…
            </p>

            {uiState.showInvitationDetails && (
              <div className="mt-5 transition-opacity duration-500">
                <p className="text-xs font-semibold tracking-[0.18em] text-[#f6c95b]">
                  ZAPROSZENIE
                </p>
                <h1 className="font-display mt-2 text-balance text-2xl font-bold tracking-wide text-[#fff8e1] sm:text-3xl">
                  {EVENT_CONFIG.title}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[#c6cde0]">
                  „{EVENT_CONFIG.subtitle}”
                </p>

                <div className="my-5 border-y border-white/10 py-4 text-sm text-[#e2e7f5]">
                  <p className="font-medium text-[#f8f9fc]">{EVENT_CONFIG.venue}</p>
                  <p className="tabular-nums mt-1 text-xs text-[#b7c0d8]">
                    {EVENT_CONFIG.dateText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setTicketModalOpen(true)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#ffe394] via-[#f6c95b] to-[#e09f2d] px-6 py-3.5 text-sm font-bold text-[#16120a] shadow-lg transition hover:brightness-105 active:scale-[0.98]"
                >
                  <Ticket className="h-4 w-4" />
                  Odbierz swój bilet
                </button>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[#c6cde0] underline-offset-4 hover:text-white hover:underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Obejrzyj podróż jeszcze raz
                  </button>
                  <PWAInstallButton compact />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal odbioru oryginalnego biletu PDF */}
      {ticketModalOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070912]/88 p-4">
          <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-[#121629] p-6 text-center shadow-2xl sm:p-7">
            <button
              type="button"
              onClick={() => setTicketModalOpen(false)}
              aria-label="Zamknij formularz biletu"
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-[#f8f9fc] transition hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="font-display text-2xl font-bold text-[#fff8e1]">Odbierz swój bilet</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#c6cde0]">
              Wpisz swoją datę urodzenia, aby pobrać przypisany oryginalny bilet PDF.
            </p>

            <form onSubmit={(e) => void handleVerifyDob(e)} className="mt-6" noValidate>
              <div className="grid grid-cols-[1fr_1fr_1.35fr] gap-2.5 text-left">
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[#b7c0d8]">Dzień</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={31}
                    placeholder="DD"
                    value={dobDay}
                    onChange={(e) => setDobDay(e.target.value)}
                    className="tabular-nums h-12 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-center text-base text-white outline-none focus:border-[#f6c95b]"
                    required
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[#b7c0d8]">Miesiąc</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={12}
                    placeholder="MM"
                    value={dobMonth}
                    onChange={(e) => setDobMonth(e.target.value)}
                    className="tabular-nums h-12 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-center text-base text-white outline-none focus:border-[#f6c95b]"
                    required
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[#b7c0d8]">Rok</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1900}
                    max={2030}
                    placeholder="RRRR"
                    value={dobYear}
                    onChange={(e) => setDobYear(e.target.value)}
                    className="tabular-nums h-12 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-center text-base text-white outline-none focus:border-[#f6c95b]"
                    required
                  />
                </label>
              </div>

              <button
                type="submit"
                className="mt-5 min-h-[48px] w-full rounded-2xl bg-gradient-to-br from-[#ffe394] via-[#f6c95b] to-[#e09f2d] px-5 py-3 text-sm font-bold text-[#16120a] transition hover:brightness-105 active:scale-[0.98]"
              >
                Sprawdź i przygotuj bilet
              </button>
            </form>

            {ticketError && (
              <p className="mt-4 rounded-xl border border-[#ff768a]/35 bg-[#ff768a]/15 px-3.5 py-2.5 text-xs leading-relaxed text-[#ffd5dc]">
                {ticketError}
              </p>
            )}

            {ticketVerified && (
              <div className="mt-5 border-t border-white/10 pt-5">
                <p className="mb-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#9bf6bb]">
                  <CheckCircle2 className="h-4 w-4" />
                  Twój bilet jest gotowy!
                </p>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#9bf6bb] px-5 py-3 text-sm font-bold text-[#0c2916] transition hover:brightness-105 active:scale-[0.98]"
                >
                  <Download className="h-4 w-4" />
                  Pobierz oryginalny bilet PDF
                </button>
                {downloadNotice && (
                  <p className="mt-3 text-xs leading-relaxed text-[#ffe8a3]">{downloadNotice}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Błąd WebGL */}
      {uiState.webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0d18] p-6">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#121629] p-7 text-center">
            <h2 className="font-display text-xl font-bold text-[#fff8e1]">
              Twoje urządzenie nie obsługuje WebGL
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#c6cde0]">
              Aby obejrzeć interaktywny film 3D, otwórz zaproszenie w aktualnej przeglądarce
              Chrome lub Safari z włączoną akceleracją sprzętową.
            </p>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
