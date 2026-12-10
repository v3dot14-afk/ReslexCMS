import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { initUiPrefs } from './store.js';
import './styles/app.css';

// The UI icon font ships inside the bundle (base64), so the app has no external
// stylesheet dependency — it works from disk, from a server and offline.
async function mount() {
  // remember the interface theme and panel sizes between sessions
  initUiPrefs();
  try {
    const { INLINE_ICON_CSS } = await import('./ui/iconCss.js');
    if (INLINE_ICON_CSS && !document.getElementById('bss-ui-icons')) {
      const style = document.createElement('style');
      style.id = 'bss-ui-icons';
      style.textContent = INLINE_ICON_CSS;
      document.head.appendChild(style);
    }
  } catch {
    // icon font unavailable — the UI still works, icons fall back to text
  }
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

mount();
