import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, Hand, Heart, Play } from 'lucide-react';
import { rememberInvitationOpened, wasInvitationOpened } from './event/invitationMemory';
import { TicketManager } from './tickets/TicketManager';
import { ExperienceUIState } from './types/experience';
import { BalloonGarland } from './ui/BalloonGarland';
import { EventPanel, JourneyAction } from './ui/EventPanel';
import { OfflineIndicator } from './ui/OfflineIndicator';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { TouchMarkers } from './ui/TouchMarkers';
import { UIManager } from './ui/UIManager';
import { ZoneMarquee } from './ui/ZoneMarquee';
import { Engine } from './world/Engine';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const flashOverlayRef = useRef<HTMLDivElement | null>(null);
  const veilOverlayRef = useRef<HTMLDivElement | null>(null);
  const markerLayerRef = useRef<HTMLDivElement | null>(null);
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
    prompt: null,
    isStarted: false,
    friends: 0,
    showInvitation: false,
    caption: null,
    chapterTitle: null,
  });

  const [invitationOpened, setInvitationOpened] = useState(wasInvitationOpened);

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
    const markers = new TouchMarkers(markerLayerRef.current!);
    const engine = new Engine(mount, {
      onProgress: (pct) => uiManager.setLoadingProgress(pct),
      onReady: () => {
        if (cancelled) return;
        uiManager.markReady();
      },
      onPrompt: (prompt) => uiManager.setPrompt(prompt),
      onMarkers: (visible) => markers.update(visible),
      onFriends: (count) => uiManager.setFriends(count),
      onVeil: (opacity, night) => {
        const veil = veilOverlayRef.current;
        if (!veil) return;
        veil.style.opacity = String(opacity * 0.96);
        veil.style.backgroundColor = `color-mix(in srgb, #8d84c4 ${Math.round(night * 100)}%, #f3f6ff)`;
      },
      onCaption: (caption) => uiManager.setCaption(caption),
      onChapter: (id, title) => uiManager.setChapter(id, title),
      onFlash: (intensity) => {
        if (flashOverlayRef.current) flashOverlayRef.current.style.opacity = String(Math.min(0.85, intensity * 0.55));
      },
      onChestOpened: () => {
        rememberInvitationOpened();
        setInvitationOpened(true);
        uiManager.revealInvitationAfterChest();
      },
    });
    engineRef.current = engine;
    if (import.meta.env.DEV) Object.assign(window, { balloonEngine: engine });
    engine.init().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) uiManager.showWebGLError();
    });
    return () => {
      cancelled = true;
      markers.dispose();
      engine.dispose();
      engineRef.current = null;
    };
  }, [uiManager]);

  const handleStart = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    engine.start();
    uiManager.markStarted();
  };

  const handleToggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    uiManager.setMuted(engine.toggleMute());
  };

  const handleSkipToInvitation = () => {
    engineRef.current?.skipToFinale();
  };

  const handleReplay = () => {
    uiManager.hideInvitation();
    if (flashOverlayRef.current) flashOverlayRef.current.style.opacity = '0';
    engineRef.current?.restart();
  };

  const onHomeScreen = !uiState.isStarted;
  const showEventPanel = uiState.showInvitation || (onHomeScreen && invitationOpened);

  const journeyAction = (): JourneyAction | null => {
    if (uiState.webglError) return null;
    if (uiState.showInvitation) return { label: 'Obejrzyj podróż jeszcze raz', ready: true, start: handleReplay };
    if (!uiState.isReady) return { label: `Pompujemy balony… ${uiState.loadingProgress}%`, ready: false, start: handleStart };
    return { label: 'Wyrusz w podróż jeszcze raz', ready: true, start: handleStart };
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-white text-black">
      {/* Izolowany kontener WebGL */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      <div ref={veilOverlayRef} className="pointer-events-none fixed inset-0 z-[5]" style={{ opacity: 0 }} />

      <div ref={markerLayerRef} className={`pointer-events-none fixed inset-0 z-10 overflow-hidden ${uiState.showInvitation ? 'hidden' : ''}`} />

      <div
        ref={flashOverlayRef}
        className="pointer-events-none fixed inset-0 z-20 bg-[radial-gradient(circle_at_50%_20%,rgba(235,240,255,0.9)_0%,rgba(200,215,255,0.4)_55%,rgba(180,200,255,0.1)_100%)] mix-blend-screen"
        style={{ opacity: 0 }}
      />

      {/* Ekran ładowania */}
      {!uiState.isReady && !uiState.webglError && !showEventPanel && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between bg-white">
          <BalloonGarland className="w-full max-w-xl" />
          <div className="w-full max-w-sm px-6 text-center">
            <p className="text-balance text-4xl font-extrabold uppercase leading-none">World Balloon Festival</p>
            <p className="mb-4 mt-6 text-base">Pompujemy balony i budzimy świat…</p>
            <div className="h-3 w-full overflow-hidden rounded-full border-2 border-black bg-white">
              <div
                className="h-full bg-festival-yellow transition-all duration-300"
                style={{ width: `${uiState.loadingProgress}%` }}
              />
            </div>
            <span className="tabular-nums mt-2 inline-block text-sm font-bold">{uiState.loadingProgress}%</span>
          </div>
          <div className="mb-8 w-full">
            <ZoneMarquee />
          </div>
        </div>
      )}

      {uiState.isReady && onHomeScreen && !uiState.webglError && !showEventPanel && (
        <button
          type="button"
          onClick={handleStart}
          className="animate-fade-in fixed inset-0 z-30 flex flex-col items-center justify-end text-center"
        >
          <span className="block w-full bg-white pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <ZoneMarquee />
            <span className="mx-auto block max-w-md px-6 pt-6">
              <span className="block text-balance text-4xl font-extrabold uppercase leading-none">Iskierka szuka przyjaciół</span>
              <span className="mt-3 block text-balance text-base leading-relaxed">
                Znajdź trzy zagubione baloniki: w dżungli, w kosmosie i na dnie morza.
              </span>
              <span className="festival-button mt-5 text-lg">
                <Play className="h-5 w-5 fill-current" />
                Rozpocznij podróż
              </span>
              <span className="mt-3 block text-sm">Najlepiej z dźwiękiem</span>
            </span>
          </span>
        </button>
      )}

      {/* Minimalistyczny HUD w trakcie filmu */}
      {uiState.isReady && uiState.isStarted && !uiState.showInvitation && !uiState.webglError && (
        <div className="pointer-events-none safe-area film-hud fixed inset-0 z-10 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={uiState.isMuted ? 'Włącz dźwięk' : 'Wycisz dźwięk'}
                className="grid h-11 w-11 place-items-center rounded-full bg-black shadow-md text-white transition hover:bg-[#333333] active:scale-95"
              >
                {uiState.isMuted ? (
                  <VolumeX className="h-5 w-5" />
                ) : (
                  <Volume2 className="h-5 w-5" />
                )}
              </button>
              {uiState.friends > 0 && (
                <span
                  key={uiState.friends}
                  aria-label={`Zaczepieni przyjaciele: ${uiState.friends}`}
                  className="animate-fade-in tabular-nums inline-flex h-11 items-center gap-1.5 rounded-full bg-black shadow-md px-3.5 text-sm font-bold text-white"
                >
                  <Heart className="h-4 w-4 fill-[#e0187c] text-[#e0187c]" />
                  {uiState.friends}
                </span>
              )}
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={handleSkipToInvitation}
              className="pointer-events-auto min-h-[44px] rounded-full bg-black shadow-md px-4 py-2 text-sm font-bold text-white transition hover:bg-[#333333] active:scale-95 whitespace-nowrap shrink-0"
            >
              Pomiń film
            </button>
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-[22%] flex justify-center px-6">
            <h2
              key={uiState.chapterTitle ?? 'none'}
              className={`text-balance text-center text-4xl font-extrabold uppercase leading-none text-festival-yellow [text-shadow:0_2px_3px_rgba(0,0,0,0.85),0_0_22px_rgba(0,0,0,0.6)] sm:text-6xl ${uiState.chapterTitle ? 'animate-chapter-title' : 'opacity-0'}`}
            >
              {uiState.chapterTitle}
            </h2>
          </div>

          <div className="flex flex-col items-center gap-3">
            {uiState.prompt?.required && (
              <div
                role="status"
                className="animate-gentle-float flex items-center gap-2.5 rounded-[10px] bg-festival-yellow px-5 py-3 text-base font-bold leading-snug text-black shadow-lg"
              >
                <Hand className="h-5 w-5 shrink-0" />
                <span className="text-balance">{uiState.prompt.text}</span>
                {uiState.prompt.progress && (
                  <span className="tabular-nums shrink-0 rounded-md bg-black px-2.5 py-0.5 text-sm text-festival-yellow">{uiState.prompt.progress}</span>
                )}
              </div>
            )}
            {uiState.prompt && !uiState.prompt.required && (
              <div className="rounded-[10px] bg-black px-4 py-2 text-sm font-semibold text-white">
                {uiState.prompt.text}
              </div>
            )}
            <p
              key={uiState.caption ?? 'empty'}
              className={`max-w-2xl text-balance rounded-[10px] bg-white/95 px-4 py-2 text-center text-base font-medium leading-snug text-black sm:text-lg ${uiState.caption ? 'animate-caption' : 'opacity-0'}`}
            >
              {uiState.caption ?? '\u00a0'}
            </p>
          </div>
        </div>
      )}

      {showEventPanel && <EventPanel ticketManager={ticketManager} journey={journeyAction()} />}

      {/* Błąd WebGL */}
      {uiState.webglError && !showEventPanel && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-festival-yellow p-6">
          <div className="w-full max-w-md rounded-[20px] bg-white p-7 text-center">
            <h2 className="text-xl font-extrabold">
              Twoje urządzenie nie obsługuje WebGL
            </h2>
            <p className="mt-3 text-sm leading-relaxed">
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
