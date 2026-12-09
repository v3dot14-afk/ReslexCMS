// Basics — blank canvas and utility pages.
import { block } from './helpers.js';

export const TEMPLATES_BASICS = [
  {
    key: 'blank',
    name: 'Blank',
    category: 'Basics',
    description: 'An empty page with a container. Start from scratch.',
    theme: 'flatly',
    font: '',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Home',
      html: `<div class="container py-5">
    <h1>Hello world</h1>
    <p>Start dragging components from the left panel.</p>
  </div>`,
    }],
  },
  {
    key: 'coming-soon',
    name: 'Coming Soon',
    category: 'Basics',
    description: 'Launch teaser with countdown styling, email signup and social links.',
    theme: 'darkly',
    font: 'Poppins',
    pages: [{
      name: 'Coming Soon',
      slug: 'index.html',
      title: 'Coming Soon — Northwind',
      html: `<section class="min-vh-100 d-flex align-items-center text-center" style="background: linear-gradient(160deg, #1a1c20 0%, #23272e 60%, #2c3e50 100%);">
  <div class="container py-5">
    <div class="display-6 fw-bold text-white mb-2">NORTHWIND</div>
    <div class="text-uppercase small letter-spacing text-white-50 mb-4">Something new is loading</div>
    <h1 class="display-4 fw-bold text-white mb-3">We open the doors soon</h1>
    <p class="lead text-white-50 mx-auto mb-4" style="max-width: 560px;">A new studio for makers is coming to town. Leave your email and be first in line for the founding-member offer.</p>
    <form class="d-flex gap-2 justify-content-center flex-wrap mx-auto mb-4" style="max-width: 480px;">
      <input type="email" class="form-control form-control-lg" placeholder="you@example.com">
      <button class="btn btn-primary btn-lg px-4" type="submit">Notify me</button>
    </form>
    <div class="d-flex justify-content-center gap-4 fs-5 text-white-50">
      <a href="#" class="text-white-50 text-decoration-none" aria-label="Twitter">✕</a>
      <a href="#" class="text-white-50 text-decoration-none" aria-label="Instagram">◎</a>
      <a href="#" class="text-white-50 text-decoration-none" aria-label="LinkedIn">in</a>
    </div>
    <div class="mt-5 small text-white-50">© 2026 Northwind Studio · <a href="#" class="text-white-50">Privacy</a></div>
  </div>
</section>`,
    }],
  },
  {
    key: 'error-404',
    name: '404 Error',
    category: 'Basics',
    description: 'Playful not-found page with search and helpful links.',
    theme: 'litera',
    font: '',
    pages: [{
      name: '404',
      slug: '404.html',
      title: 'Page not found',
      html: `${block('hdr-minimal')}
<section class="py-5 text-center">
  <div class="container py-5">
    <div class="display-1 fw-bold text-primary lh-1">404</div>
    <h1 class="fw-bold mb-3">This page wandered off</h1>
    <p class="lead text-secondary mx-auto mb-4" style="max-width: 520px;">The link may be broken or the page has moved. Try a search, or head back to safety.</p>
    <form class="d-flex gap-2 justify-content-center mx-auto mb-4" style="max-width: 440px;" role="search">
      <input type="search" class="form-control" placeholder="Search the site…">
      <button class="btn btn-primary" type="submit">Search</button>
    </form>
    <div class="d-flex gap-3 justify-content-center flex-wrap">
      <a href="index.html" class="btn btn-outline-secondary">← Home</a>
      <a href="#" class="btn btn-outline-secondary">Popular pages</a>
      <a href="#" class="btn btn-outline-secondary">Contact support</a>
    </div>
  </div>
</section>
${block('ftr-simple')}`,
    }],
  },
];
