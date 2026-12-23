import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { rememberGiftKey } from './tickets/giftKey';
import { keepGiftKeyInIosHomeScreenLink } from './tickets/iosHomeScreenLink';
import { captureInstallPrompt } from './ui/installPrompt';

rememberGiftKey();
keepGiftKeyInIosHomeScreenLink();
captureInstallPrompt();
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
