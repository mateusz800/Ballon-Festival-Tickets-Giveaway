import React from 'react';
import { Bus, CalendarPlus, Car, Play } from 'lucide-react';
import { EVENT_CONFIG } from '../config/eventConfig';
import { googleCalendarUrl, saveCalendarFile } from '../event/calendar';
import { countdownText } from '../event/countdown';
import { routeUrl } from '../event/directions';
import { TicketManager } from '../tickets/TicketManager';
import { BalloonGarland } from './BalloonGarland';
import { PWAInstallButton } from './PWAInstallButton';
import { TicketWallet } from './TicketWallet';
import { ZoneMarquee } from './ZoneMarquee';

export interface JourneyAction {
  label: string;
  ready: boolean;
  start: () => void;
}

interface EventPanelProps {
  ticketManager: TicketManager;
  journey: JourneyAction | null;
}

const ROUTES = [
  { mode: 'transit', label: 'Komunikacją', Icon: Bus, hint: EVENT_CONFIG.directions.transit },
  { mode: 'driving', label: 'Samochodem', Icon: Car, hint: EVENT_CONFIG.directions.car },
] as const;

export const EventPanel: React.FC<EventPanelProps> = ({ ticketManager, journey }) => {
  const countdown = countdownText();

  return (
    <div className="animate-fade-in festival-scroll fixed inset-0 z-30 overflow-y-auto">
      <div className="safe-area flex min-h-full items-center justify-center">
        <main className="w-full max-w-md overflow-hidden rounded-[20px] bg-white text-center text-black shadow-2xl">
          <BalloonGarland className="w-full" />

          <div className="px-5 pb-5 pt-2 sm:px-7">
            <h1 className="text-balance text-3xl font-extrabold uppercase leading-none">World Balloon Festival</h1>
            <p className="mt-4 text-lg font-bold">{EVENT_CONFIG.dateText}</p>
            <p className="tabular-nums text-6xl font-extrabold leading-tight">{EVENT_CONFIG.timeText}</p>
            <p className="font-bold">{EVENT_CONFIG.venue}</p>
            <p className="text-sm">{EVENT_CONFIG.address}</p>
            <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span>
                Wejście najpóźniej do <strong className="tabular-nums">{EVENT_CONFIG.lastEntryText}</strong>
              </span>
              {countdown && <span className="rounded-md bg-festival-yellow px-2 py-0.5 font-bold">{countdown}</span>}
            </p>

            <div className="mt-5">
              <TicketWallet manager={ticketManager} />
            </div>
          </div>

          <ZoneMarquee />

          <div className="space-y-6 px-5 py-5 text-left sm:px-7">
            <section>
              <h2 className="text-xl font-extrabold uppercase">Dodaj do kalendarza</h2>
              <div className="mt-3 grid grid-cols-[2fr_3fr] gap-2">
                <a href={googleCalendarUrl()} target="_blank" rel="noopener noreferrer" className="festival-outline">
                  <CalendarPlus className="h-5 w-5 shrink-0" />
                  Google
                </a>
                <button type="button" onClick={saveCalendarFile} className="festival-outline">
                  <CalendarPlus className="h-5 w-5 shrink-0" />
                  Apple / Outlook
                </button>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-extrabold uppercase">Jak dojechać</h2>
              <div className="mt-3 grid grid-cols-2 gap-x-2">
                {ROUTES.map(({ mode, label, Icon, hint }) => (
                  <div key={mode}>
                    <a href={routeUrl(mode)} target="_blank" rel="noopener noreferrer" className="festival-outline">
                      <Icon className="h-5 w-5 shrink-0" />
                      {label}
                    </a>
                    <p className="mt-2 text-sm leading-snug">{hint}</p>
                  </div>
                ))}
              </div>
              <a
                href={EVENT_CONFIG.directions.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold underline underline-offset-4"
              >
                Dojazd na stronie AMBEREXPO
              </a>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 bg-festival-yellow px-5 py-3 empty:hidden">
            {journey && (
              <button
                type="button"
                disabled={!journey.ready}
                onClick={journey.start}
                className="inline-flex min-h-[44px] items-center gap-2 px-3 font-bold underline-offset-4 enabled:hover:underline"
              >
                <Play className="h-4 w-4 fill-current" />
                {journey.label}
              </button>
            )}
            <PWAInstallButton compact />
          </div>
        </main>
      </div>
    </div>
  );
};
