import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { IS_ANDROID } from '../util/platform';
import { usePWAInstall } from './usePWAInstall';

export const InstallNudge: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);

  if (!IS_ANDROID || !isInstallable || isInstalled || dismissed) return null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="install-nudge-title" className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/75">
      <div className="safe-area w-full max-w-sm">
        <div className="rounded-[20px] bg-white p-6 text-center text-black shadow-2xl">
          <span className="animate-gentle-float mx-auto grid h-16 w-16 place-items-center rounded-full bg-festival-yellow">
            <Smartphone className="h-8 w-8" />
          </span>
          <h2 id="install-nudge-title" className="mt-4 text-balance text-2xl font-extrabold uppercase leading-tight">
            Zapisz prezent w telefonie
          </h2>
          <p className="mt-3 text-balance text-base leading-relaxed">
            Zaproszenie i bilety zostaną na urządzeniu. Otworzysz je jednym dotknięciem ikony, także bez internetu.
          </p>
          <button type="button" onClick={() => void install()} className="festival-button mt-5 w-full text-lg">
            <Download className="h-5 w-5" />
            Zainstaluj
          </button>
          <button type="button" onClick={() => setDismissed(true)} className="mt-2 min-h-[44px] w-full text-sm underline underline-offset-4">
            Nie teraz
          </button>
        </div>
      </div>
    </div>
  );
};
