import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { DesktopWidgetView } from './components/DesktopWidgetView.tsx';
import { isDesktopWidgetMode } from './lib/desktopControls.ts';
import './index.css';

// Clean up any cache-busting query param added by applyWebPwaUpdateNow().
try {
  const url = new URL(window.location.href);
  if (url.searchParams.has('_u')) {
    url.searchParams.delete('_u');
    window.history.replaceState({}, '', url.toString());
  }
} catch {
  // ignore URL cleanup error
}

const isWidget = isDesktopWidgetMode();

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isWidget ? <DesktopWidgetView /> : <App />}</StrictMode>
);
