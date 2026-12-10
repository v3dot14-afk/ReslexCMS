// ESLint flat config — code-quality gate for Reslex Studio.
import reactHooks from 'eslint-plugin-react-hooks';

const browserGlobals = {
  window: 'readonly', document: 'readonly', navigator: 'readonly',
  localStorage: 'readonly', sessionStorage: 'readonly',
  fetch: 'readonly', URL: 'readonly', URLSearchParams: 'readonly',
  Blob: 'readonly', FileReader: 'readonly', File: 'readonly',
  setTimeout: 'readonly', clearTimeout: 'readonly',
  setInterval: 'readonly', clearInterval: 'readonly',
  requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly',
  console: 'readonly', performance: 'readonly', btoa: 'readonly', atob: 'readonly',
  getComputedStyle: 'readonly', matchMedia: 'readonly', alert: 'readonly', confirm: 'readonly',
  DOMParser: 'readonly', MutationObserver: 'readonly',
  IntersectionObserver: 'readonly', ResizeObserver: 'readonly', requestIdleCallback: 'readonly',
  MouseEvent: 'readonly', KeyboardEvent: 'readonly', Event: 'readonly', CustomEvent: 'readonly',
  DragEvent: 'readonly', DataTransfer: 'readonly', Image: 'readonly',
  HTMLElement: 'readonly', Element: 'readonly', Node: 'readonly',
  HTMLInputElement: 'readonly', HTMLTextAreaElement: 'readonly', HTMLIFrameElement: 'readonly',
  getSelection: 'readonly', scrollTo: 'readonly', open: 'readonly',
  CSS: 'readonly', process: 'readonly', globalThis: 'readonly',
  TextEncoder: 'readonly', TextDecoder: 'readonly', Uint8Array: 'readonly', Uint32Array: 'readonly',
  ArrayBuffer: 'readonly', DataView: 'readonly', Buffer: 'readonly',
  DecompressionStream: 'readonly', CompressedStream: 'readonly', Response: 'readonly',
  FileReaderSync: 'readonly', ReadableStream: 'readonly',
};

export default [
  {
    ignores: ['node_modules/**', 'dist/**', 'shots/**', 'public/**'],
  },
  {
    files: ['src/**/*.{js,jsx}', 'scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: browserGlobals,
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-debugger': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-console': 'warn',
      'no-duplicate-case': 'error',
      'no-empty': ['warn', { allowEmptyCatch: true }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      // classic hooks rules only — the strict v6 additions (refs-in-render,
      // set-state-in-effect) flag legitimate patterns used throughout this app
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // test & verification scripts print results by design
    files: ['scripts/**/*.mjs'],
    rules: { 'no-console': 'off' },
  },
];
