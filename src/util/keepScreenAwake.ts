let lock: WakeLockSentinel | null = null;
let requesting = false;

async function holdScreenAwake(): Promise<void> {
  const alreadyHeld = lock !== null && !lock.released;
  if (alreadyHeld || requesting || document.visibilityState !== 'visible') return;
  requesting = true;
  try {
    lock = await navigator.wakeLock.request('screen');
  } catch (error) {
    console.warn('Nie udało się zablokować wygaszania ekranu', error);
  } finally {
    requesting = false;
  }
}

export function keepScreenAwake(): void {
  if (!('wakeLock' in navigator)) return;
  const hold = () => void holdScreenAwake();
  hold();
  document.addEventListener('visibilitychange', hold);
  document.addEventListener('click', hold, { capture: true });
  document.addEventListener('touchend', hold, { capture: true, passive: true });
}
