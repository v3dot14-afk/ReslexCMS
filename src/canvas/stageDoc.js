// The stage document, inlined so the app can run straight from disk (file://)
// as well as from a web server. Kept in sync with public/canvas.html.
//
// Asset paths are resolved against `window.__RESLEX_BASE__` (set in index.html),
// so the same markup works for "/", "./" and a sub-folder deployment.

import { IMAGE_RUNTIME } from '../ui/imageRuntime.js';
import { BOOTSTRAP_JS } from '../ui/bootstrapJs.js';

const STAGE_STYLE = `
      /* Stage editing chrome — never exported */
      html { scroll-behavior: auto; }
      body { min-height: 100vh; }
      body.bss-editing [contenteditable="true"] { outline: 2px dashed #4f8cff; outline-offset: 2px; cursor: text; }
      #bss-overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2147483000; }
      #bss-overlay .bss-box { position: absolute; pointer-events: none; }
      #bss-overlay .bss-hover { border: 1px solid rgba(79, 140, 255, 0.75); background: rgba(79, 140, 255, 0.07); }
      #bss-overlay .bss-sel { border: 1.5px solid #4f8cff; background: transparent; box-shadow: 0 0 0 1px rgba(79,140,255,.25); }
      #bss-overlay .bss-label { position: absolute; font: 500 10px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; color: #fff; background: #4f8cff; padding: 0 6px; border-radius: 3px 3px 3px 0; white-space: nowrap; transform: translateY(-100%); }
      #bss-overlay .bss-label.bss-label-sel { background: #22a06b; }
      #bss-overlay .bss-drop { border: 1.5px dashed #ffb020; background: rgba(255, 176, 32, 0.15); border-radius: 2px; }
      #bss-overlay .bss-line { position: absolute; background: #ffb020; height: 3px; border-radius: 2px; box-shadow: 0 0 0 1px rgba(0,0,0,.15); }
      #bss-overlay .bss-line::before { content: ""; position: absolute; left: -4px; top: -3px; width: 9px; height: 9px; border-radius: 50%; background: #ffb020; }
      #bss-overlay .bss-guide { position: absolute; pointer-events: none; background: #ff3d9a; }
      #bss-overlay .bss-guide-v { width: 1px; }
      #bss-overlay .bss-guide-h { height: 1px; }
      #bss-overlay .bss-guide::after { content: ""; position: absolute; background: #ff3d9a; border-radius: 50%; width: 5px; height: 5px; }
      #bss-overlay .bss-guide-v::after { left: -2px; top: 0; }
      #bss-overlay .bss-guide-h::after { top: -2px; left: 0; }
      .bss-measure { position: absolute !important; left: -99999px !important; top: 0 !important; visibility: hidden !important; pointer-events: none !important; }
      body.bss-dragging, body.bss-dragging * { cursor: grabbing !important; }
      [data-bss-loop] > .bss-loop-badge { position: absolute; }
      .bss-reveal { opacity: 0; transform: translateY(24px); transition: opacity .7s ease, transform .7s ease; }
      .bss-reveal.bss-revealed { opacity: 1; transform: none; }
      @media (prefers-reduced-motion: reduce) { .bss-reveal { opacity: 1; transform: none; transition: none; } }`;

/** Absolute URL for a bundled asset (works from disk, from a server, and in a sub-folder). */
export function localUrl(relPath) {
  const base = typeof window !== 'undefined' && window.__RESLEX_BASE__ ? window.__RESLEX_BASE__ : './';
  return new URL(String(relPath).replace(/^\//, ''), new URL(base, window.location.href)).href;
}

export const STAGE_SRCDOC = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Stage</title>
    <link id="bss-theme" rel="stylesheet" />
    <link id="bss-icons" rel="stylesheet" />
    <link id="bss-fonts" rel="stylesheet" />
    <style id="bss-generated"></style>
    <style id="bss-runtime"></style>
    <style>${STAGE_STYLE}
    </style>
  </head>
  <body>
    <div id="bss-stage"></div>
    <div id="bss-overlay"></div>
    <script>${IMAGE_RUNTIME}<\/script>
    <script>${BOOTSTRAP_JS}<\/script>
    <script>
      // Guard: the stage is a design surface — block real navigation, keep it inert.
      document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a') : null;
        if (a) e.preventDefault();
      }, true);
      document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
    </script>
  </body>
</html>`;
