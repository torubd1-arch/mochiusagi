import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { VillageProvider } from './ui/store';
import { App } from './ui/App';
import './ui/style.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VillageProvider>
      <App />
    </VillageProvider>
  </StrictMode>,
);

// オフライン用（本番ビルドだけ）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
