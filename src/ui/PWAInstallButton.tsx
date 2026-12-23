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
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-black shadow-md transition hover:bg-festival-yellow active:scale-95 whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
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
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-black shadow-md transition hover:bg-festival-yellow active:scale-95 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          {compact ? 'Ekran główny' : 'Dodaj na iPhone / iPad'}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-[20px] bg-white p-6 text-left shadow-2xl">
              <h3 className="text-lg font-extrabold text-black">
                Dodaj do ekranu głównego
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-black">
                1. Dotknij ikony <strong>Udostępnij</strong> na pasku Safari.
                <br />
                2. Przewiń w dół i wybierz <strong>Do ekranu początkowego</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="festival-button mt-5 w-full"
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
