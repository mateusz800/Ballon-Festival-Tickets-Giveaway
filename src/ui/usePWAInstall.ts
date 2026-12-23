import { useSyncExternalStore } from 'react';
import { IS_IOS } from '../util/platform';
import { install, installState, subscribeToInstallState } from './installPrompt';

export function usePWAInstall() {
  const { isInstallable, isInstalled } = useSyncExternalStore(subscribeToInstallState, installState);
  return { isInstallable, isInstalled, isIOS: IS_IOS, install };
}
