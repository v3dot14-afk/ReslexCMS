import { IMAGE_RUNTIME } from './ui/imageRuntime.js';

// Built-in component behaviors — injected into the stage and into exports.

export const BEHAVIOR_CSS = `
/* Reslex Studio component behaviors */
.bss-marquee { overflow: hidden; }
.bss-marquee .bss-marquee-track { display: flex; width: max-content; animation: bss-marquee var(--bss-marquee-speed, 18s) linear infinite; }
.bss-marquee:hover .bss-marquee-track { animation-play-state: paused; }
@keyframes bss-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }

.bss-preloader { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; background: var(--bs-body-bg, #fff); transition: opacity .45s ease, visibility .45s ease; }
.bss-preloader.bss-done { opacity: 0; visibility: hidden; }
.bss-spinner { width: 44px; height: 44px; border: 4px solid rgba(79,140,255,.25); border-top-color: #4f8cff; border-radius: 50%; animation: bss-spin .8s linear infinite; }
@keyframes bss-spin { to { transform: rotate(360deg); } }

.bss-scroll-top { position: fixed; right: 20px; bottom: 20px; z-index: 998; opacity: 0; visibility: hidden; transform: translateY(10px); transition: .3s ease; }
.bss-scroll-top.bss-show { opacity: 1; visibility: visible; transform: none; }

.bss-reveal { opacity: 0; transform: translateY(26px); transition: opacity .7s ease, transform .7s ease; }
.bss-reveal.bss-revealed { opacity: 1; transform: none; }
[data-anim="fade-in"] { opacity: 0; transition: opacity .8s ease; }
[data-anim="fade-in"].bss-revealed { opacity: 1; }
[data-anim="fade-up"] { opacity: 0; transform: translateY(28px); transition: opacity .7s ease, transform .7s ease; }
[data-anim="fade-up"].bss-revealed { opacity: 1; transform: none; }
[data-anim="fade-down"] { opacity: 0; transform: translateY(-28px); transition: opacity .7s ease, transform .7s ease; }
[data-anim="fade-down"].bss-revealed { opacity: 1; transform: none; }
[data-anim="fade-left"] { opacity: 0; transform: translateX(-32px); transition: opacity .7s ease, transform .7s ease; }
[data-anim="fade-left"].bss-revealed { opacity: 1; transform: none; }
[data-anim="fade-right"] { opacity: 0; transform: translateX(32px); transition: opacity .7s ease, transform .7s ease; }
[data-anim="fade-right"].bss-revealed { opacity: 1; transform: none; }
[data-anim="zoom-in"] { opacity: 0; transform: scale(.92); transition: opacity .6s ease, transform .6s ease; }
[data-anim="zoom-in"].bss-revealed { opacity: 1; transform: none; }
[data-anim="zoom-out"] { opacity: 0; transform: scale(1.08); transition: opacity .6s ease, transform .6s ease; }
[data-anim="zoom-out"].bss-revealed { opacity: 1; transform: none; }
[data-anim="bounce-in"] { opacity: 0; transform: scale(.7); transition: opacity .55s ease, transform .55s cubic-bezier(.34,1.56,.64,1); }
[data-anim="bounce-in"].bss-revealed { opacity: 1; transform: none; }
[data-anim="rotate-in"] { opacity: 0; transform: rotate(-8deg) scale(.95); transition: opacity .7s ease, transform .7s ease; }
[data-anim="rotate-in"].bss-revealed { opacity: 1; transform: none; }

/* ---- book typography & new component helpers ---- */
.has-dropcap::first-letter, .book-first::first-letter {
  float: left; font-size: 3.2em; line-height: .82; padding: .06em .12em 0 0; font-weight: 600;
}
.verse { line-height: 1.9; }
.epigraph { margin: 0; padding-left: 1rem; border-left: 2px solid var(--bs-border-color, #dee2e6); }
.epigraph .blockquote { font-size: 1.05rem; font-style: italic; margin: 0; }
.columns-2 { column-count: 2; column-gap: 2rem; }
/* subject index: printed-book look, sub-entries hang under their term */
.index-list { font-size: .95em; }
.index-list > li { break-inside: avoid; margin-bottom: .35em; }
.index-term { font-weight: 600; }
.index-see { color: var(--bs-secondary-color, #6c757d); }
.index-subs { list-style: none; padding-left: 1.1em; margin: .15em 0 0; }
.index-subs li { color: var(--bs-secondary-color, #6c757d); }
.index-subs li::before { content: '– '; color: var(--bs-tertiary-color, #999); }
@media (max-width: 575.98px) { .columns-2 { column-count: 1; } }
.chapter-title { margin-bottom: .4em; }
.chapter-lead { font-size: 1.15rem; color: var(--bs-secondary-color, #6c757d); }
[data-hover="lift"] { transition: transform .25s ease, box-shadow .25s ease; }
[data-hover="lift"]:hover { transform: translateY(-6px); box-shadow: 0 12px 28px rgba(0,0,0,.16); }
[data-hover="scale"] { transition: transform .25s ease; }
[data-hover="scale"]:hover { transform: scale(1.04); }
[data-hover="grow-shadow"] { transition: transform .25s ease, box-shadow .25s ease; }
[data-hover="grow-shadow"]:hover { transform: translateY(-4px); box-shadow: 0 16px 34px rgba(0,0,0,.2); }
[data-hover="glow"] { transition: box-shadow .3s ease; }
[data-hover="glow"]:hover { box-shadow: 0 0 0 4px rgba(79,140,255,.35); }
[data-hover="grayscale"] { transition: filter .35s ease; }
[data-hover="grayscale"]:hover { filter: grayscale(0); }
[data-hover="grayscale"] { filter: grayscale(1); }
[data-hover="underline"] { transition: color .2s ease; }
[data-hover="underline"]:hover { text-decoration: underline; text-underline-offset: 4px; }
[data-hover="blur-out"] { transition: filter .3s ease, opacity .3s ease; }
[data-hover="blur-out"]:hover { filter: blur(2px); opacity: .85; }

@media (prefers-reduced-motion: reduce) {
  .bss-reveal, [data-anim] { opacity: 1 !important; transform: none !important; transition: none !important; }
}
`;

export const BEHAVIOR_JS = `
(function () {
  // Scroll-triggered entrance animations
  var animEls = document.querySelectorAll('[data-anim], .bss-reveal');
  if ('IntersectionObserver' in window && animEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('bss-revealed'); io.unobserve(en.target); }
      });
    }, { threshold: 0.15 });
    animEls.forEach(function (el) { io.observe(el); });
  } else {
    animEls.forEach(function (el) { el.classList.add('bss-revealed'); });
  }

  // Scroll to top button
  var topBtns = document.querySelectorAll('[data-bss="scroll-top"], .bss-scroll-top');
  topBtns.forEach(function (btn) {
    var onScroll = function () {
      if (window.scrollY > 400) btn.classList.add('bss-show');
      else btn.classList.remove('bss-show');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  });

  // Preloader
  var hidePreloader = function () {
    document.querySelectorAll('.bss-preloader, [data-bss="preloader"]').forEach(function (p) {
      setTimeout(function () { p.classList.add('bss-done'); }, 350);
    });
  };
  if (document.readyState === 'complete') hidePreloader();
  else window.addEventListener('load', hidePreloader);
  setTimeout(hidePreloader, 2600);

  // Navbar sticky scroll transition (BSS-style): adds .scrolled past threshold
  document.querySelectorAll('[data-bss-sticky]').forEach(function (nav) {
    var threshold = parseInt(nav.getAttribute('data-bss-sticky'), 10) || 60;
    var onScroll = function () {
      if (window.scrollY > threshold) nav.classList.add('scrolled');
      else nav.classList.remove('scrolled');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  });

  // Multi-page navigation: links to another page ask the host to switch pages
  // (preview) instead of navigating away from the sandboxed frame.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!/\.html?$/i.test(href) || a.target === '_blank') return;
    // standalone page (exported site): let the browser navigate normally
    if (!window.parent || window.parent === window) return;
    // embedded (editor preview): ask the host to switch pages, stay in the frame
    e.preventDefault();
    try {
      window.parent.postMessage({ type: 'bss:navigate', slug: href.split('/').pop() }, '*');
    } catch (err) { /* cross-origin frame — nothing to do */ }
  }, true);

  // Smooth in-page anchors
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (id.length > 1) {
      var t = document.querySelector(id);
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); }
    }
  });
})();
${IMAGE_RUNTIME}`;
