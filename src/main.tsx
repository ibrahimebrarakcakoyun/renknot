import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clean up cache-busting query param after a forced Web/PWA update reload
try {
  const url = new URL(window.location.href);
  if (url.searchParams.has('_u')) {
    url.searchParams.delete('_u');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }
} catch {
  // ignore
}

createRoot(document.getElementById('root')!).render(<App />);
