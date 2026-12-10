import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The desktop release is ONE self-contained index.html: browsers block ES module
// files and fetch() on file://, so everything (JS, CSS, icon font) is inlined and
// the bundle is emitted as a classic script. Serving over http still works.
//
// The iife/single-file settings apply to `vite build` only — the dev server keeps
// normal ESM so HMR and the React refresh preamble work.
const classicInlineScript = {
  name: 'reslex-classic-inline-script',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => {
      if (!html.includes('<script type="module"')) return html;
      const match = html.match(/<script type="module"[^>]*>[\s\S]*?<\/script>/);
      if (!match) return html;
      const bundle = match[0].replace('<script type="module"', '<script');
      return html.replace(match[0], '').replace('</body>', `    ${bundle}\n  </body>`);
    },
  },
};

export default defineConfig(({ command }) => {
  const build = command === 'build';
  return {
    base: './',
    plugins: build ? [react(), viteSingleFile({ removeViteModuleLoader: true }), classicInlineScript] : [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      strictPort: true,
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 8000,
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      modulePreload: false,
      target: 'es2019',
      rollupOptions: {
        output: { format: 'iife', inlineDynamicImports: true },
      },
    },
  };
});
