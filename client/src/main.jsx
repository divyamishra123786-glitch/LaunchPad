import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/board.css';
import './styles/sheet.css';
import './styles/dashboard.css';
import './styles/dsa.css';
import './styles/resumes.css';
import './styles/calendar.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        const showUpdateBanner = (worker) => {
          const existing = document.getElementById('sw-update-toast');
          if (existing) return;
          const bar = document.createElement('div');
          bar.id = 'sw-update-toast';
          bar.setAttribute('role', 'status');
          bar.setAttribute('aria-live', 'polite');
          bar.style.cssText =
            'position:fixed;bottom:16px;right:16px;z-index:9999;display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--bg,#ffffff);color:var(--ink,#0b0b0c);border:1px solid var(--ink,#0b0b0c);font-size:0.9rem;';
          const msg = document.createElement('span');
          msg.textContent = 'Update available';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = 'Refresh';
          btn.style.cssText =
            'padding:4px 10px;background:var(--signal,#ff4a00);color:#fff;border:none;font-weight:600;cursor:pointer;';
          btn.addEventListener('click', () => {
            worker.postMessage({ type: 'SKIP_WAITING' });
          });
          bar.append(msg, btn);
          document.body.appendChild(bar);
        };

        if (reg.waiting) {
          showUpdateBanner(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const nextWorker = reg.installing;
          if (!nextWorker) return;
          nextWorker.addEventListener('statechange', () => {
            if (nextWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateBanner(nextWorker);
            }
          });
        });

        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });
      })
      .catch(() => {
        // Service worker registration failed; app continues normally
      });
  });
}
