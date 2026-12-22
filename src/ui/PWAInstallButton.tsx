import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 bg-[#111526]/85 px-4 py-2 text-xs font-medium text-[#f8f9fc] transition hover:bg-[#1b213a] active:scale-95 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 text-[#f6c95b]" />
        {compact ? 'Zainstaluj' : 'Dodaj do ekranu głównego'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 bg-[#111526]/85 px-4 py-2 text-xs font-medium text-[#f8f9fc] transition hover:bg-[#1b213a] active:scale-95 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#f6c95b]" />
          {compact ? 'Ekran główny' : 'Dodaj na iPhone / iPad'}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060812]/85 p-4">
            <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#121629] p-6 text-left shadow-2xl">
              <h3 className="font-display text-lg font-semibold text-[#f8f9fc]">
                Dodaj do ekranu głównego
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#c6cde0]">
                1. Dotknij ikony <strong>Udostępnij</strong> na pasku Safari.
                <br />
                2. Przewiń w dół i wybierz <strong>Do ekranu początkowego</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#f6c95b] px-4 py-2.5 text-sm font-semibold text-[#16120a] transition active:scale-95"
              >
                Rozumiem
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
