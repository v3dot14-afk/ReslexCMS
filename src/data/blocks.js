// Page blocks — ready-made sections (headers, heroes, pricing, footers…).
import { ph } from './components.js';

const B = (key, name, group, icon, html, keywords = []) => ({ key, name, group, icon, html, keywords, block: true });

export const BLOCK_GROUPS = [
  'Headers', 'Heroes', 'Features', 'About', 'Stats', 'Testimonials',
  'Pricing', 'Team', 'Gallery', 'FAQ', 'Call to Action', 'Contact', 'Footers',
  'Book Pages', 'Full Pages',
];

export const BLOCKS = [
  /* ---------------------------------------------------------- Headers */
  B('hdr-minimal', 'Minimal Header', 'Headers', 'bi-window-top', `<header class="border-bottom bg-body">
    <div class="container py-3 d-flex align-items-center justify-content-between">
      <a href="index.html" class="fw-bold fs-4 text-decoration-none text-body">Studio<span class="text-primary">.</span></a>
      <nav class="d-none d-md-flex gap-4 small">
        <a href="#" class="text-decoration-none text-secondary">Work</a>
        <a href="#" class="text-decoration-none text-secondary">Services</a>
        <a href="#" class="text-decoration-none text-secondary">About</a>
      </nav>
      <a href="#contact" class="btn btn-sm btn-dark">Contact us</a>
    </div>
  </header>`, ['nav', 'top', 'menu']),
  B('hdr-center', 'Centered Header', 'Headers', 'bi-menu-button-wide', `<header class="py-4 border-bottom">
    <div class="container text-center">
      <a href="index.html" class="d-inline-block fs-3 fw-bold text-decoration-none text-body mb-3">MONOCHROME</a>
      <nav class="d-flex flex-wrap justify-content-center gap-4 small text-uppercase">
        <a href="#" class="text-decoration-none text-secondary">Home</a>
        <a href="#" class="text-decoration-none text-secondary">Projects</a>
        <a href="#" class="text-decoration-none text-secondary">Journal</a>
        <a href="#" class="text-decoration-none text-secondary">Contact</a>
      </nav>
    </div>
  </header>`, ['nav', 'center', 'menu']),
  B('hdr-transparent', 'Transparent Overlay Header', 'Headers', 'bi-arrows-fullscreen', `<header class="position-absolute top-0 start-0 end-0 z-1 py-3">
    <div class="container d-flex align-items-center justify-content-between">
      <a href="index.html" class="fw-bold fs-4 text-decoration-none text-white">NOVA</a>
      <nav class="d-none d-lg-flex gap-4">
        <a href="#" class="text-decoration-none text-white-50">Features</a>
        <a href="#" class="text-decoration-none text-white-50">Pricing</a>
        <a href="#" class="text-decoration-none text-white-50">Docs</a>
      </nav>
      <a href="#" class="btn btn-light btn-sm">Sign in</a>
    </div>
  </header>`, ['nav', 'over', 'hero-nav']),
  B('hdr-sticky-scroll', 'Sticky Scroll Header', 'Headers', 'bi-pin-angle', `<nav class="navbar navbar-expand-lg sticky-top bg-body border-bottom" data-bss-sticky="80">
    <div class="container">
      <a class="navbar-brand fw-bold" href="index.html">Reslex</a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#stickyNav"><span class="navbar-toggler-icon"></span></button>
      <div class="collapse navbar-collapse" id="stickyNav">
        <ul class="navbar-nav ms-auto mb-2 mb-lg-0">
          <li class="nav-item"><a class="nav-link" href="#features">Features</a></li>
          <li class="nav-item"><a class="nav-link" href="#pricing">Pricing</a></li>
          <li class="nav-item"><a class="nav-link" href="#faq">FAQ</a></li>
        </ul>
        <a href="#" class="btn btn-primary ms-lg-3">Get started</a>
      </div>
    </div>
  </nav>`, ['nav', 'sticky', 'scroll']),

  /* ---------------------------------------------------------- Heroes */
  B('hero-split', 'Split Hero', 'Heroes', 'bi-layout-text-window-reverse', `<section class="py-5">
    <div class="container py-4">
      <div class="row align-items-center g-5">
        <div class="col-lg-6">
          <span class="badge text-bg-primary mb-3 px-3 py-2">v2.0 is live</span>
          <h1 class="display-5 fw-bold lh-1 mb-3">Design & ship websites at the speed of thought</h1>
          <p class="lead text-secondary mb-4">Everything your team needs to plan, build and launch beautiful responsive sites — without the busywork.</p>
          <div class="d-flex gap-3 flex-wrap">
            <a href="#" class="btn btn-primary btn-lg px-4">Start free</a>
            <a href="#" class="btn btn-outline-secondary btn-lg px-4">Watch demo</a>
          </div>
          <div class="d-flex gap-4 mt-4 small text-secondary">
            <span><i class="bi bi-check2-circle text-success me-1"></i>No credit card</span>
            <span><i class="bi bi-check2-circle text-success me-1"></i>14-day trial</span>
          </div>
        </div>
        <div class="col-lg-6">
          <img src="${ph(960, 720, 'Dashboard', '#4f8cff', '#7c5cff')}" class="img-fluid rounded-4 shadow-lg" alt="Product screenshot">
        </div>
      </div>
    </div>
  </section>`, ['banner', 'intro', 'jumbotron']),
  B('hero-center', 'Centered Hero', 'Heroes', 'bi-stars', `<section class="py-5 text-center">
    <div class="container py-4">
      <div class="mx-auto" style="max-width: 780px;">
        <div class="display-5 fw-bold mb-3">The website builder your team will love</div>
        <p class="lead text-secondary mb-4">Craft responsive pages with drag-and-drop precision, clean Bootstrap markup and pixel-perfect control.</p>
        <form class="d-flex gap-2 justify-content-center flex-wrap" role="search">
          <input type="email" class="form-control form-control-lg" style="max-width: 320px;" placeholder="Work email">
          <button class="btn btn-primary btn-lg px-4" type="submit">Get access</button>
        </form>
        <div class="text-secondary small mt-3">Free forever plan · Cancel anytime</div>
      </div>
    </div>
  </section>`, ['banner', 'cta', 'signup']),
  B('hero-fullscreen', 'Fullscreen Hero', 'Heroes', 'bi-fullscreen', `<section class="d-flex align-items-center text-center text-white" style="min-height: 92vh; background: linear-gradient(160deg, rgba(20,22,26,.92), rgba(20,22,26,.75)), url('${ph(1600, 900, '', '#1d4ed8', '#7c3aed')}'); background-size: cover; background-position: center;">
    <div class="container">
      <div class="mx-auto" style="max-width: 820px;">
        <h1 class="display-3 fw-bold mb-3">Make something people remember</h1>
        <p class="lead opacity-75 mb-4">An immersive full-screen hero with a background image and gradient overlay.</p>
        <a href="#" class="btn btn-primary btn-lg px-5 me-2">Explore</a>
        <a href="#" class="btn btn-outline-light btn-lg px-5">Learn more</a>
      </div>
    </div>
  </section>`, ['background', 'immersive']),
  B('hero-cta-band', 'CTA Band Hero', 'Heroes', 'bi-band', `<section class="py-5" style="background: rgba(79,140,255,.08);">
    <div class="container py-3">
      <div class="row align-items-center g-4">
        <div class="col-lg-8">
          <h2 class="fw-bold mb-2">Ready when you are.</h2>
          <p class="text-secondary mb-0">Spin up your first project in under a minute — import a design or start from a template.</p>
        </div>
        <div class="col-lg-4 text-lg-end">
          <a href="#" class="btn btn-primary btn-lg px-4">Create a design</a>
        </div>
      </div>
    </div>
  </section>`, ['banner', 'promo']),

  /* ---------------------------------------------------------- Features */
  B('features-3', 'Three Feature Columns', 'Features', 'bi-grid', `<section class="py-5" id="features">
    <div class="container py-3">
      <div class="text-center mb-5">
        <div class="text-uppercase text-primary small fw-semibold mb-2">Features</div>
        <h2 class="fw-bold">Everything you need to launch</h2>
      </div>
      <div class="row g-4">
        <div class="col-md-4">
          <div class="p-4 rounded-4 h-100" style="background: rgba(0,0,0,.04);">
            <div class="fs-3 text-primary mb-2"><i class="bi bi-lightning-charge"></i></div>
            <h5 class="fw-semibold">Blazing fast</h5>
            <p class="text-secondary mb-0">Optimized assets and lazy loading keep every page under one second.</p>
          </div>
        </div>
        <div class="col-md-4">
          <div class="p-4 rounded-4 h-100" style="background: rgba(0,0,0,.04);">
            <div class="fs-3 text-primary mb-2"><i class="bi bi-phone"></i></div>
            <h5 class="fw-semibold">Fully responsive</h5>
            <p class="text-secondary mb-0">Layouts adapt beautifully from 4K displays down to small phones.</p>
          </div>
        </div>
        <div class="col-md-4">
          <div class="p-4 rounded-4 h-100" style="background: rgba(0,0,0,.04);">
            <div class="fs-3 text-primary mb-2"><i class="bi bi-shield-check"></i></div>
            <h5 class="fw-semibold">Secure by default</h5>
            <p class="text-secondary mb-0">Best practices baked in so you can focus on the design.</p>
          </div>
        </div>
      </div>
    </div>
  </section>`, ['columns', 'services', 'advantages']),
  B('features-icons', 'Icon Feature Grid', 'Features', 'bi-app-indicator', `<section class="py-5">
    <div class="container py-3">
      <div class="row g-4">
        <div class="col-sm-6 col-lg-3">
          <div class="mb-2 fs-3 text-primary"><i class="bi bi-palette"></i></div>
          <h5 class="fw-semibold">Design system</h5>
          <p class="text-secondary small mb-0">Consistent tokens, components and spacing rules.</p>
        </div>
        <div class="col-sm-6 col-lg-3">
          <div class="mb-2 fs-3 text-primary"><i class="bi bi-code-slash"></i></div>
          <h5 class="fw-semibold">Clean code</h5>
          <p class="text-secondary small mb-0">Semantic markup you would write by hand.</p>
        </div>
        <div class="col-sm-6 col-lg-3">
          <div class="mb-2 fs-3 text-primary"><i class="bi bi-kanban"></i></div>
          <h5 class="fw-semibold">Workflow</h5>
          <p class="text-secondary small mb-0">Plan, review and ship with your whole team.</p>
        </div>
        <div class="col-sm-6 col-lg-3">
          <div class="mb-2 fs-3 text-primary"><i class="bi bi-graph-up-arrow"></i></div>
          <h5 class="fw-semibold">Analytics</h5>
          <p class="text-secondary small mb-0">Understand visitors with built-in insights.</p>
        </div>
      </div>
    </div>
  </section>`, ['icons', 'grid']),
  B('features-list', 'Feature Checklist', 'Features', 'bi-check2-square', `<section class="py-5">
    <div class="container py-3">
      <div class="row g-5 align-items-center">
        <div class="col-lg-6">
          <h2 class="fw-bold mb-3">Built for modern teams</h2>
          <p class="text-secondary mb-4">A short list of things you will appreciate every single day.</p>
          <ul class="list-unstyled mb-0">
            <li class="d-flex mb-3"><i class="bi bi-check-circle-fill text-success fs-5 me-3 mt-1"></i><div><strong>Real-time collaboration</strong><div class="text-secondary">Edit together without merge conflicts.</div></div></li>
            <li class="d-flex mb-3"><i class="bi bi-check-circle-fill text-success fs-5 me-3 mt-1"></i><div><strong>Version history</strong><div class="text-secondary">Roll back to any point in time.</div></div></li>
            <li class="d-flex mb-3"><i class="bi bi-check-circle-fill text-success fs-5 me-3 mt-1"></i><div><strong>One-click publish</strong><div class="text-secondary">Deploy to the edge from the editor.</div></div></li>
          </ul>
        </div>
        <div class="col-lg-6">
          <img src="${ph(900, 700, 'Teamwork', '#22c55e', '#0ea5e9')}" class="img-fluid rounded-4" alt="Features">
        </div>
      </div>
    </div>
  </section>`, ['checklist', 'benefits']),

  /* ---------------------------------------------------------- About */
  B('about-split', 'About Split', 'About', 'bi-person-lines-fill', `<section class="py-5">
    <div class="container py-3">
      <div class="row g-5 align-items-center">
        <div class="col-lg-6 order-lg-2">
          <h2 class="fw-bold mb-3">We are a small studio with big ambitions</h2>
          <p class="text-secondary">Founded in 2019, we help brands craft digital experiences that feel effortless. Our process is simple: listen closely, design boldly, ship quickly.</p>
          <p class="text-secondary">From early-stage startups to global teams, more than 400 companies trust our work.</p>
          <a href="#" class="btn btn-outline-primary">Read our story</a>
        </div>
        <div class="col-lg-6 order-lg-1">
          <img src="${ph(900, 700, 'Studio', '#f59e0b', '#ef4444')}" class="img-fluid rounded-4" alt="About us">
        </div>
      </div>
    </div>
  </section>`, ['story', 'company']),
  B('about-quote', 'About with Quote', 'About', 'bi-quote', `<section class="py-5" style="background: rgba(0,0,0,.04);">
    <div class="container py-3">
      <div class="row justify-content-center">
        <div class="col-lg-8 text-center">
          <div class="display-6 fw-semibold mb-4">“Good design is as little design as possible.”</div>
          <div class="text-secondary">— Dieter Rams, on our wall since day one</div>
        </div>
      </div>
    </div>
  </section>`, ['mission', 'values']),

  /* ---------------------------------------------------------- Stats */
  B('stats-band', 'Stats Band', 'Stats', 'bi-bar-chart-line', `<section class="py-5" style="background: #14161a; color: #fff;">
    <div class="container py-3">
      <div class="row text-center g-4">
        <div class="col-6 col-md-3"><div class="display-5 fw-bold">2.4M</div><div class="text-secondary">Pages published</div></div>
        <div class="col-6 col-md-3"><div class="display-5 fw-bold">38k</div><div class="text-secondary">Active teams</div></div>
        <div class="col-6 col-md-3"><div class="display-5 fw-bold">99.9%</div><div class="text-secondary">Uptime SLA</div></div>
        <div class="col-6 col-md-3"><div class="display-5 fw-bold">120+</div><div class="text-secondary">Countries</div></div>
      </div>
    </div>
  </section>`, ['numbers', 'metrics']),
  B('stats-cards', 'Stats Cards', 'Stats', 'bi-clipboard-data', `<section class="py-5">
    <div class="container py-3">
      <div class="row g-4">
        <div class="col-md-6 col-lg-3">
          <div class="card h-100 shadow-sm"><div class="card-body">
            <div class="text-secondary small mb-1">Monthly revenue</div>
            <div class="fs-3 fw-bold">$84,254</div>
            <span class="badge text-bg-success mt-2">+12.4%</span>
          </div></div>
        </div>
        <div class="col-md-6 col-lg-3">
          <div class="card h-100 shadow-sm"><div class="card-body">
            <div class="text-secondary small mb-1">New customers</div>
            <div class="fs-3 fw-bold">1,429</div>
            <span class="badge text-bg-success mt-2">+8.1%</span>
          </div></div>
        </div>
        <div class="col-md-6 col-lg-3">
          <div class="card h-100 shadow-sm"><div class="card-body">
            <div class="text-secondary small mb-1">Churn rate</div>
            <div class="fs-3 fw-bold">2.1%</div>
            <span class="badge text-bg-danger mt-2">-0.4%</span>
          </div></div>
        </div>
        <div class="col-md-6 col-lg-3">
          <div class="card h-100 shadow-sm"><div class="card-body">
            <div class="text-secondary small mb-1">NPS score</div>
            <div class="fs-3 fw-bold">72</div>
            <span class="badge text-bg-success mt-2">+5</span>
          </div></div>
        </div>
      </div>
    </div>
  </section>`, ['dashboard', 'metrics']),

  /* ---------------------------------------------------------- Testimonials */
  B('testi-3', 'Three Testimonials', 'Testimonials', 'bi-chat-quote', `<section class="py-5">
    <div class="container py-3">
      <div class="text-center mb-5">
        <div class="text-uppercase text-primary small fw-semibold mb-2">Testimonials</div>
        <h2 class="fw-bold">Loved by makers</h2>
      </div>
      <div class="row g-4">
        <div class="col-md-4">
          <figure class="p-4 rounded-4 h-100 mb-0" style="background: rgba(0,0,0,.04);">
            <blockquote class="blockquote mb-3">“We shipped our new marketing site in two days. Two!”</blockquote>
            <figcaption class="d-flex align-items-center">
              <img src="${ph(64, 64, 'S', '#4f8cff', '#7c5cff')}" class="rounded-circle me-2" alt="" style="width: 40px; height: 40px; object-fit: cover;">
              <div><div class="fw-semibold small">Sara Kim</div><div class="text-secondary small">Head of Growth, Loop</div></div>
            </figcaption>
          </figure>
        </div>
        <div class="col-md-4">
          <figure class="p-4 rounded-4 h-100 mb-0" style="background: rgba(0,0,0,.04);">
            <blockquote class="blockquote mb-3">“The cleanest Bootstrap output I have ever seen from a builder.”</blockquote>
            <figcaption class="d-flex align-items-center">
              <img src="${ph(64, 64, 'J', '#22c55e', '#0ea5e9')}" class="rounded-circle me-2" alt="" style="width: 40px; height: 40px; object-fit: cover;">
              <div><div class="fw-semibold small">Jonas Berg</div><div class="text-secondary small">Freelance Developer</div></div>
            </figcaption>
          </figure>
        </div>
        <div class="col-md-4">
          <figure class="p-4 rounded-4 h-100 mb-0" style="background: rgba(0,0,0,.04);">
            <blockquote class="blockquote mb-3">“Our clients approve designs faster because they can click around.”</blockquote>
            <figcaption class="d-flex align-items-center">
              <img src="${ph(64, 64, 'M', '#f59e0b', '#ef4444')}" class="rounded-circle me-2" alt="" style="width: 40px; height: 40px; object-fit: cover;">
              <div><div class="fw-semibold small">Maya Ortiz</div><div class="text-secondary small">Creative Director, Field</div></div>
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  </section>`, ['reviews', 'quotes', 'feedback']),
  B('testi-feature', 'Featured Testimonial', 'Testimonials', 'bi-star', `<section class="py-5">
    <div class="container py-3">
      <div class="row justify-content-center">
        <div class="col-lg-8 text-center">
          <div class="fs-2 mb-3" style="color: #f59e0b;">★★★★★</div>
          <div class="display-6 fw-semibold mb-4">“It feels like a designer and a developer sitting next to you.”</div>
          <div class="d-flex align-items-center justify-content-center">
            <img src="${ph(72, 72, 'A', '#7c5cff', '#4f8cff')}" class="rounded-circle me-3" alt="" style="width: 52px; height: 52px; object-fit: cover;">
            <div class="text-start"><div class="fw-semibold">Anna Petrova</div><div class="text-secondary small">Founder, Brightside</div></div>
          </div>
        </div>
      </div>
    </div>
  </section>`, ['review', 'quote']),

  /* ---------------------------------------------------------- Pricing */
  B('pricing-3', 'Three Pricing Plans', 'Pricing', 'bi-tags', `<section class="py-5" id="pricing">
    <div class="container py-3">
      <div class="text-center mb-5">
        <div class="text-uppercase text-primary small fw-semibold mb-2">Pricing</div>
        <h2 class="fw-bold">Simple, honest plans</h2>
        <p class="text-secondary">Start free, upgrade when your team grows.</p>
      </div>
      <div class="row g-4 justify-content-center">
        <div class="col-md-4">
          <div class="card h-100"><div class="card-body p-4 d-flex flex-column">
            <h5 class="fw-semibold">Starter</h5>
            <div class="display-6 fw-bold mb-2">$0<span class="fs-6 fw-normal text-secondary">/mo</span></div>
            <ul class="list-unstyled text-secondary flex-grow-1 mb-4">
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>1 project</li>
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Community support</li>
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Reslex subdomain</li>
            </ul>
            <a href="#" class="btn btn-outline-primary">Start free</a>
          </div></div>
        </div>
        <div class="col-md-4">
          <div class="card h-100 border-primary shadow-lg"><div class="card-body p-4 d-flex flex-column position-relative">
            <span class="badge text-bg-primary position-absolute top-0 start-50 translate-middle">Most popular</span>
            <h5 class="fw-semibold mt-2">Pro</h5>
            <div class="display-6 fw-bold mb-2">$29<span class="fs-6 fw-normal text-secondary">/mo</span></div>
            <ul class="list-unstyled text-secondary flex-grow-1 mb-4">
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Unlimited projects</li>
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Custom domains</li>
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Priority support</li>
            </ul>
            <a href="#" class="btn btn-primary">Choose Pro</a>
          </div></div>
        </div>
        <div class="col-md-4">
          <div class="card h-100"><div class="card-body p-4 d-flex flex-column">
            <h5 class="fw-semibold">Business</h5>
            <div class="display-6 fw-bold mb-2">$79<span class="fs-6 fw-normal text-secondary">/mo</span></div>
            <ul class="list-unstyled text-secondary flex-grow-1 mb-4">
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Everything in Pro</li>
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>SSO & audit logs</li>
              <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Dedicated manager</li>
            </ul>
            <a href="#" class="btn btn-outline-primary">Contact sales</a>
          </div></div>
        </div>
      </div>
    </div>
  </section>`, ['plans', 'tariffs', 'cost']),
  B('pricing-table', 'Pricing Table', 'Pricing', 'bi-table', `<section class="py-5">
    <div class="container py-3">
      <h2 class="fw-bold mb-4">Compare plans</h2>
      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead class="table-light">
            <tr><th>Feature</th><th class="text-center">Starter</th><th class="text-center">Pro</th><th class="text-center">Business</th></tr>
          </thead>
          <tbody>
            <tr><td>Projects</td><td class="text-center">1</td><td class="text-center">∞</td><td class="text-center">∞</td></tr>
            <tr><td>Custom domains</td><td class="text-center"><i class="bi bi-x-lg text-secondary"></i></td><td class="text-center"><i class="bi bi-check-lg text-success"></i></td><td class="text-center"><i class="bi bi-check-lg text-success"></i></td></tr>
            <tr><td>SSO</td><td class="text-center"><i class="bi bi-x-lg text-secondary"></i></td><td class="text-center"><i class="bi bi-x-lg text-secondary"></i></td><td class="text-center"><i class="bi bi-check-lg text-success"></i></td></tr>
            <tr><td>Support</td><td class="text-center">Email</td><td class="text-center">Priority</td><td class="text-center">Dedicated</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>`, ['compare', 'table']),

  /* ---------------------------------------------------------- Team */
  B('team-4', 'Team Grid', 'Team', 'bi-people', `<section class="py-5">
    <div class="container py-3">
      <div class="text-center mb-5">
        <div class="text-uppercase text-primary small fw-semibold mb-2">Team</div>
        <h2 class="fw-bold">The people behind the pixels</h2>
      </div>
      <div class="row g-4">
        <div class="col-6 col-md-3">
          <div class="text-center">
            <img src="${ph(300, 300, '1', '#4f8cff', '#7c5cff')}" class="rounded-circle mb-3" alt="" style="width: 130px; height: 130px; object-fit: cover;">
            <h6 class="fw-semibold mb-0">Alex Rivera</h6>
            <div class="text-secondary small">Founder</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="text-center">
            <img src="${ph(300, 300, '2', '#22c55e', '#0ea5e9')}" class="rounded-circle mb-3" alt="" style="width: 130px; height: 130px; object-fit: cover;">
            <h6 class="fw-semibold mb-0">Priya Nair</h6>
            <div class="text-secondary small">Design Lead</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="text-center">
            <img src="${ph(300, 300, '3', '#f59e0b', '#ef4444')}" class="rounded-circle mb-3" alt="" style="width: 130px; height: 130px; object-fit: cover;">
            <h6 class="fw-semibold mb-0">Tom Chen</h6>
            <div class="text-secondary small">Engineer</div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="text-center">
            <img src="${ph(300, 300, '4', '#8b5cf6', '#ec4899')}" class="rounded-circle mb-3" alt="" style="width: 130px; height: 130px; object-fit: cover;">
            <h6 class="fw-semibold mb-0">Lena Wolf</h6>
            <div class="text-secondary small">Marketing</div>
          </div>
        </div>
      </div>
    </div>
  </section>`, ['people', 'members', 'staff']),

  /* ---------------------------------------------------------- Gallery */
  B('gallery-masonry', 'Masonry Gallery', 'Gallery', 'bi-grid-3x3', `<section class="py-5">
    <div class="container py-3">
      <div class="d-flex justify-content-between align-items-end mb-4">
        <div><div class="text-uppercase text-primary small fw-semibold mb-1">Portfolio</div><h2 class="fw-bold mb-0">Selected work</h2></div>
        <a href="#" class="btn btn-sm btn-outline-secondary">View all</a>
      </div>
      <div class="row g-3">
        <div class="col-12 col-md-8"><img src="${ph(1000, 620, 'Project A', '#4f8cff', '#7c5cff')}" class="img-fluid rounded-3 w-100" alt="" style="object-fit: cover;"></div>
        <div class="col-12 col-md-4 d-flex flex-column gap-3">
          <img src="${ph(500, 300, 'B', '#22c55e', '#0ea5e9')}" class="img-fluid rounded-3 w-100 flex-grow-1" alt="" style="object-fit: cover;">
          <img src="${ph(500, 300, 'C', '#f59e0b', '#ef4444')}" class="img-fluid rounded-3 w-100 flex-grow-1" alt="" style="object-fit: cover;">
        </div>
        <div class="col-6 col-md-3"><img src="${ph(500, 380, 'D', '#8b5cf6', '#ec4899')}" class="img-fluid rounded-3 w-100" alt=""></div>
        <div class="col-6 col-md-3"><img src="${ph(500, 380, 'E', '#06b6d4', '#3b82f6')}" class="img-fluid rounded-3 w-100" alt=""></div>
        <div class="col-6 col-md-3"><img src="${ph(500, 380, 'F', '#ef4444', '#f59e0b')}" class="img-fluid rounded-3 w-100" alt=""></div>
        <div class="col-6 col-md-3"><img src="${ph(500, 380, 'G', '#10b981', '#84cc16')}" class="img-fluid rounded-3 w-100" alt=""></div>
      </div>
    </div>
  </section>`, ['portfolio', 'photos', 'work']),
  B('gallery-logo', 'Logo Strip', 'Gallery', 'bi-window-stack', `<section class="py-5">
    <div class="container py-3">
      <div class="text-center text-secondary small text-uppercase mb-4">Trusted by teams at</div>
      <div class="row row-cols-2 row-cols-md-5 g-4 align-items-center text-center fw-semibold text-secondary">
        <div class="col">ACME</div>
        <div class="col">Northwind</div>
        <div class="col">Globex</div>
        <div class="col">Initech</div>
        <div class="col">Umbrella</div>
      </div>
    </div>
  </section>`, ['brands', 'clients']),

  /* ---------------------------------------------------------- FAQ */
  B('faq-accordion', 'FAQ Accordion', 'FAQ', 'bi-question-circle', `<section class="py-5" id="faq">
    <div class="container py-3">
      <div class="row justify-content-center">
        <div class="col-lg-8">
          <h2 class="fw-bold mb-4 text-center">Frequently asked questions</h2>
          <div class="accordion" id="faqAcc">
            <div class="accordion-item">
              <h2 class="accordion-header"><button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#faq1">Can I use the output commercially?</button></h2>
              <div id="faq1" class="accordion-collapse collapse show" data-bs-parent="#faqAcc"><div class="accordion-body">Yes — everything you export is yours, with no attribution required.</div></div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faq2">Does it work with Bootstrap 5?</button></h2>
              <div id="faq2" class="accordion-collapse collapse" data-bs-parent="#faqAcc"><div class="accordion-body">Absolutely. Every component emits standard Bootstrap 5 markup and utilities.</div></div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faq3">Can I import my own CSS?</button></h2>
              <div id="faq3" class="accordion-collapse collapse" data-bs-parent="#faqAcc"><div class="accordion-body">Yes, add stylesheets in the Design panel and they will be included on every page.</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>`, ['questions', 'accordion', 'help']),

  /* ---------------------------------------------------------- Call to Action */
  B('cta-gradient', 'Gradient CTA', 'Call to Action', 'bi-megaphone', `<section class="py-5">
    <div class="container py-3">
      <div class="p-5 rounded-4 text-center text-white" style="background: linear-gradient(120deg, #4f8cff, #9b6dff);">
        <h2 class="fw-bold mb-2">Start building today</h2>
        <p class="mb-4 opacity-75">Your first three projects are completely free.</p>
        <a href="#" class="btn btn-light btn-lg px-5 me-2">Get started</a>
        <a href="#" class="btn btn-outline-light btn-lg px-4">Talk to us</a>
      </div>
    </div>
  </section>`, ['promo', 'banner']),
  B('cta-split', 'Split CTA', 'Call to Action', 'bi-layout-text-window', `<section class="py-5">
    <div class="container py-3">
      <div class="row align-items-center g-4 rounded-4 overflow-hidden" style="background: rgba(0,0,0,.05);">
        <div class="col-lg-7 p-4 p-lg-5">
          <h3 class="fw-bold mb-2">See it in action</h3>
          <p class="text-secondary mb-3">Book a 15-minute walkthrough with our team and get a free site audit.</p>
          <a href="#" class="btn btn-primary">Book a demo</a>
        </div>
        <div class="col-lg-5 d-none d-lg-block">
          <img src="${ph(700, 500, 'Demo', '#4f8cff', '#22d3ee')}" class="w-100 h-100" alt="" style="object-fit: cover;">
        </div>
      </div>
    </div>
  </section>`, ['demo', 'promo']),

  /* ---------------------------------------------------------- Contact */
  B('contact-centered', 'Centered Contact', 'Contact', 'bi-envelope-paper', `<section class="py-5" id="contact">
    <div class="container py-3">
      <div class="row justify-content-center">
        <div class="col-lg-7 text-center">
          <h2 class="fw-bold mb-2">Drop us a line</h2>
          <p class="text-secondary mb-4">We usually reply within a few hours.</p>
          <form class="text-start p-4 rounded-4 shadow-sm" style="background: rgba(0,0,0,.03);">
            <div class="mb-3"><label class="form-label" for="cc1">Name</label><input id="cc1" type="text" class="form-control" placeholder="Jane Doe"></div>
            <div class="mb-3"><label class="form-label" for="cc2">Email</label><input id="cc2" type="email" class="form-control" placeholder="jane@company.com"></div>
            <div class="mb-3"><label class="form-label" for="cc3">Message</label><textarea id="cc3" class="form-control" rows="4" placeholder="Tell us about your project…"></textarea></div>
            <button class="btn btn-primary w-100" type="submit">Send message</button>
          </form>
        </div>
      </div>
    </div>
  </section>`, ['form', 'email', 'reach']),
  B('contact-map', 'Contact with Info Cards', 'Contact', 'bi-geo-alt', `<section class="py-5" id="contact">
    <div class="container py-3">
      <div class="row g-4">
        <div class="col-md-4">
          <div class="card h-100"><div class="card-body">
            <div class="fs-4 text-primary mb-2"><i class="bi bi-geo-alt"></i></div>
            <h5 class="fw-semibold">Visit us</h5>
            <p class="text-secondary mb-0">123 Studio Street<br>Design City, 10115</p>
          </div></div>
        </div>
        <div class="col-md-4">
          <div class="card h-100"><div class="card-body">
            <div class="fs-4 text-primary mb-2"><i class="bi bi-envelope"></i></div>
            <h5 class="fw-semibold">Email us</h5>
            <p class="text-secondary mb-0">hello@example.com<br>support@example.com</p>
          </div></div>
        </div>
        <div class="col-md-4">
          <div class="card h-100"><div class="card-body">
            <div class="fs-4 text-primary mb-2"><i class="bi bi-telephone"></i></div>
            <h5 class="fw-semibold">Call us</h5>
            <p class="text-secondary mb-0">+1 (555) 010-2030<br>Mon–Fri, 9am–6pm</p>
          </div></div>
        </div>
      </div>
    </div>
  </section>`, ['info', 'cards', 'location']),

  /* ---------------------------------------------------------- Footers */
  B('ftr-simple', 'Simple Footer', 'Footers', 'bi-window-bottom', `<footer class="border-top py-4 mt-5">
    <div class="container d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 text-secondary small">
      <div>© 2026 Your Company. All rights reserved.</div>
      <div class="d-flex gap-3">
        <a href="#" class="text-secondary text-decoration-none">Privacy</a>
        <a href="#" class="text-secondary text-decoration-none">Terms</a>
        <a href="#" class="text-secondary text-decoration-none">Support</a>
      </div>
    </div>
  </footer>`, ['bottom', 'legal']),
  B('ftr-columns', 'Column Footer', 'Footers', 'bi-layout-three-columns', `<footer class="border-top py-5 mt-5">
    <div class="container">
      <div class="row g-4">
        <div class="col-lg-4">
          <div class="fw-bold fs-5 mb-2">Studio<span class="text-primary">.</span></div>
          <p class="text-secondary">Crafting digital experiences with care since 2019.</p>
          <div class="d-flex gap-3 fs-5">
            <a href="#" class="text-secondary"><i class="bi bi-twitter-x"></i></a>
            <a href="#" class="text-secondary"><i class="bi bi-instagram"></i></a>
            <a href="#" class="text-secondary"><i class="bi bi-linkedin"></i></a>
          </div>
        </div>
        <div class="col-6 col-lg-2 offset-lg-2">
          <div class="fw-semibold mb-2">Company</div>
          <ul class="list-unstyled text-secondary small">
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">About</a></li>
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Careers</a></li>
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Press</a></li>
          </ul>
        </div>
        <div class="col-6 col-lg-2">
          <div class="fw-semibold mb-2">Resources</div>
          <ul class="list-unstyled text-secondary small">
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Blog</a></li>
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Docs</a></li>
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Support</a></li>
          </ul>
        </div>
        <div class="col-lg-2">
          <div class="fw-semibold mb-2">Legal</div>
          <ul class="list-unstyled text-secondary small">
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Privacy</a></li>
            <li class="mb-2"><a href="#" class="text-secondary text-decoration-none">Terms</a></li>
          </ul>
        </div>
      </div>
      <hr class="my-4">
      <div class="text-secondary small">© 2026 Studio. All rights reserved.</div>
    </div>
  </footer>`, ['bottom', 'columns']),
  B('ftr-newsletter', 'Newsletter Footer', 'Footers', 'bi-envelope', `<footer class="py-5 mt-5" style="background: #14161a; color: rgba(255,255,255,.75);">
    <div class="container">
      <div class="row g-4 align-items-center">
        <div class="col-lg-6">
          <div class="fw-bold fs-5 text-white mb-1">Stay in the loop</div>
          <div>Product news and design tips, once a month.</div>
        </div>
        <div class="col-lg-6">
          <form class="d-flex gap-2" role="search">
            <input type="email" class="form-control" placeholder="you@example.com" aria-label="Email">
            <button class="btn btn-primary" type="submit">Subscribe</button>
          </form>
        </div>
      </div>
      <hr class="my-4" style="border-color: rgba(255,255,255,.12);">
      <div class="d-flex flex-column flex-sm-row justify-content-between small" style="color: rgba(255,255,255,.5);">
        <div>© 2026 Your Company</div>
        <div class="d-flex gap-3"><a href="#" class="text-decoration-none" style="color: inherit;">Privacy</a><a href="#" class="text-decoration-none" style="color: inherit;">Terms</a></div>
      </div>
    </div>
  </footer>`, ['subscribe', 'dark']),

  /* ---------------------------------------------------------- Full Pages */
  B('page-landing', 'Full Landing Page', 'Full Pages', 'bi-window', `<header class="border-bottom">
    <div class="container py-3 d-flex align-items-center justify-content-between">
      <a href="index.html" class="fw-bold fs-4 text-decoration-none text-body">Nova<span class="text-primary">.</span></a>
      <nav class="d-none d-md-flex gap-4 small">
        <a href="#features" class="text-decoration-none text-secondary">Features</a>
        <a href="#pricing" class="text-decoration-none text-secondary">Pricing</a>
        <a href="#faq" class="text-decoration-none text-secondary">FAQ</a>
      </nav>
      <a href="#contact" class="btn btn-primary btn-sm">Get started</a>
    </div>
  </header>

  <section class="py-5 text-center">
    <div class="container py-4">
      <div class="mx-auto" style="max-width: 760px;">
        <span class="badge text-bg-primary mb-3 px-3 py-2">New — version 2.0</span>
        <h1 class="display-4 fw-bold mb-3">Ship your marketing site in a day</h1>
        <p class="lead text-secondary mb-4">Nova gives your team the blocks, components and workflows to launch pages that convert.</p>
        <div class="d-flex gap-2 justify-content-center">
          <a href="#" class="btn btn-primary btn-lg px-4">Start free trial</a>
          <a href="#features" class="btn btn-outline-secondary btn-lg px-4">See features</a>
        </div>
      </div>
    </div>
  </section>

  <section class="py-5" id="features" style="background: rgba(0,0,0,.03);">
    <div class="container py-3">
      <div class="text-center mb-5"><h2 class="fw-bold">Why teams pick Nova</h2></div>
      <div class="row g-4">
        <div class="col-md-4"><div class="p-4 rounded-4 bg-body h-100 shadow-sm"><div class="fs-3 text-primary mb-2"><i class="bi bi-rocket-takeoff"></i></div><h5 class="fw-semibold">Launch fast</h2><p class="text-secondary mb-0">Templates and blocks that already look great out of the box.</p></div></div>
        <div class="col-md-4"><div class="p-4 rounded-4 bg-body h-100 shadow-sm"><div class="fs-3 text-primary mb-2"><i class="bi bi-palette"></i></div><h5 class="fw-semibold">On brand</h2><p class="text-secondary mb-0">Tokens for color, type and spacing keep everything consistent.</p></div></div>
        <div class="col-md-4"><div class="p-4 rounded-4 bg-body h-100 shadow-sm"><div class="fs-3 text-primary mb-2"><i class="bi bi-graph-up"></i></div><h5 class="fw-semibold">Convert better</h2><p class="text-secondary mb-0">Built-in analytics show what actually moves the needle.</p></div></div>
      </div>
    </div>
  </section>

  <section class="py-5" id="pricing">
    <div class="container py-3">
      <div class="text-center mb-5"><h2 class="fw-bold">Pricing</h2><p class="text-secondary">No hidden fees, cancel anytime.</p></div>
      <div class="row g-4 justify-content-center">
        <div class="col-md-4"><div class="card h-100"><div class="card-body p-4"><h5>Starter</h5><div class="display-6 fw-bold mb-3">$0</div><ul class="list-unstyled text-secondary mb-4"><li class="mb-2">✓ 1 project</li><li class="mb-2">✓ Community support</li></ul><a href="#" class="btn btn-outline-primary w-100">Choose</a></div></div></div>
        <div class="col-md-4"><div class="card h-100 border-primary shadow"><div class="card-body p-4"><h5>Pro</h5><div class="display-6 fw-bold mb-3">$29</div><ul class="list-unstyled text-secondary mb-4"><li class="mb-2">✓ Unlimited projects</li><li class="mb-2">✓ Priority support</li></ul><a href="#" class="btn btn-primary w-100">Choose</a></div></div></div>
        <div class="col-md-4"><div class="card h-100"><div class="card-body p-4"><h5>Team</h5><div class="display-6 fw-bold mb-3">$79</div><ul class="list-unstyled text-secondary mb-4"><li class="mb-2">✓ Everything in Pro</li><li class="mb-2">✓ SSO</li></ul><a href="#" class="btn btn-outline-primary w-100">Choose</a></div></div></div>
      </div>
    </div>
  </section>

  <section class="py-5" id="faq" style="background: rgba(0,0,0,.03);">
    <div class="container py-3">
      <div class="row justify-content-center">
        <div class="col-lg-8">
          <h2 class="fw-bold mb-4 text-center">FAQ</h2>
          <div class="accordion" id="landingFaq">
            <div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#lf1">Is there a free plan?</button></h2><div id="lf1" class="accordion-collapse collapse show" data-bs-parent="#landingFaq"><div class="accordion-body">Yes, the Starter plan is free forever.</div></div></div>
            <div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#lf2">Can I cancel anytime?</button></h2><div id="lf2" class="accordion-collapse collapse" data-bs-parent="#landingFaq"><div class="accordion-body">Of course — one click and you are done.</div></div></div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="py-5" id="contact">
    <div class="container py-3 text-center">
      <h2 class="fw-bold mb-3">Ready to start?</h2>
      <p class="text-secondary mb-4">Join 12,000+ teams already shipping with Nova.</p>
      <a href="#" class="btn btn-primary btn-lg px-5">Create your account</a>
    </div>
  </section>

  <footer class="border-top py-4">
    <div class="container d-flex flex-column flex-sm-row justify-content-between text-secondary small">
      <div>© 2026 Nova Inc.</div>
      <div><a href="#" class="text-secondary">Privacy</a> · <a href="#" class="text-secondary">Terms</a></div>
    </div>
  </footer>`, ['template', 'saas', 'onepager']),
  B('page-portfolio', 'Full Portfolio Page', 'Full Pages', 'bi-images', `<header class="py-4">
    <div class="container d-flex align-items-center justify-content-between">
      <a href="index.html" class="fs-4 fw-bold text-decoration-none text-body">J. DOE</a>
      <nav class="d-flex gap-4 small text-uppercase">
        <a href="#work" class="text-decoration-none text-secondary">Work</a>
        <a href="#about" class="text-decoration-none text-secondary">About</a>
        <a href="#contact" class="text-decoration-none text-secondary">Contact</a>
      </nav>
    </div>
  </header>

  <section class="py-5">
    <div class="container py-4">
      <div class="row align-items-end g-4">
        <div class="col-lg-7">
          <div class="text-uppercase text-secondary small mb-2">Product designer · Berlin</div>
          <h1 class="display-5 fw-bold mb-0">I craft calm, useful interfaces for ambitious products.</h1>
        </div>
        <div class="col-lg-5 text-lg-end">
          <a href="#contact" class="btn btn-dark btn-lg">Let's work together</a>
        </div>
      </div>
    </div>
  </section>

  <section class="pb-5" id="work">
    <div class="container">
      <div class="row g-4">
        <div class="col-md-6"><a href="#" class="text-decoration-none"><img src="${ph(900, 640, 'Fintech app', '#4f8cff', '#7c5cff')}" class="img-fluid rounded-3 mb-3" alt=""><div class="fw-semibold text-body">Fintech dashboard</div><div class="text-secondary small">Product design · 2026</div></a></div>
        <div class="col-md-6"><a href="#" class="text-decoration-none"><img src="${ph(900, 640, 'E-shop', '#f59e0b', '#ef4444')}" class="img-fluid rounded-3 mb-3" alt=""><div class="fw-semibold text-body">E-shop redesign</div><div class="text-secondary small">UX · 2025</div></a></div>
        <div class="col-md-6"><a href="#" class="text-decoration-none"><img src="${ph(900, 640, 'Mobile', '#22c55e', '#0ea5e9')}" class="img-fluid rounded-3 mb-3" alt=""><div class="fw-semibold text-body">Travel companion app</div><div class="text-secondary small">Mobile · 2025</div></a></div>
        <div class="col-md-6"><a href="#" class="text-decoration-none"><img src="${ph(900, 640, 'Brand', '#8b5cf6', '#ec4899')}" class="img-fluid rounded-3 mb-3" alt=""><div class="fw-semibold text-body">Brand identity system</div><div class="text-secondary small">Branding · 2024</div></a></div>
      </div>
    </div>
  </section>

  <section class="py-5" id="about" style="background: rgba(0,0,0,.03);">
    <div class="container py-4">
      <div class="row g-5">
        <div class="col-lg-5"><h2 class="fw-bold">About</h2></div>
        <div class="col-lg-7">
          <p class="lead">Eight years of turning fuzzy ideas into interfaces people enjoy using.</p>
          <p class="text-secondary">I partner with startups and product teams on end-to-end design: research, wireframes, visual systems and front-end handoff. Previously at Studio Mono and Fieldwork.</p>
          <div class="d-flex gap-4 small">
            <div><div class="fw-bold fs-5">80+</div><div class="text-secondary">Projects</div></div>
            <div><div class="fw-bold fs-5">8</div><div class="text-secondary">Years</div></div>
            <div><div class="fw-bold fs-5">14</div><div class="text-secondary">Awards</div></div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="py-5" id="contact">
    <div class="container py-3 text-center">
      <h2 class="fw-bold mb-3">Have a project in mind?</h2>
      <p class="text-secondary mb-4">Currently accepting new work for Q1 2027.</p>
      <a href="mailto:hello@example.com" class="btn btn-dark btn-lg px-5">hello@example.com</a>
    </div>
  </section>

  <footer class="border-top py-4">
    <div class="container d-flex justify-content-between text-secondary small">
      <div>© 2026 Jane Doe</div>
      <div class="d-flex gap-3"><a href="#" class="text-secondary">Instagram</a><a href="#" class="text-secondary">Dribbble</a><a href="#" class="text-secondary">LinkedIn</a></div>
    </div>
  </footer>`, ['template', 'personal', 'creative']),
];

/* ---------------------------------------------------------- Book pages */

BLOCKS.push(
  B('book-title-page', 'Title Page', 'Book Pages', 'bi-book', `<section class="text-center py-5">
  <p class="text-uppercase small text-secondary letter-spacing mb-4" style="letter-spacing: .3em;">A novel</p>
  <h1 class="display-4 fw-bold mb-4">The Salt House</h1>
  <p class="fs-5 mb-1">Elena Varga</p>
  <p class="small text-secondary">Harbour Press · 2026</p>
</section>`, ['book', 'title', 'cover', 'титул']),
  B('book-chapter-open', 'Chapter Opener', 'Book Pages', 'bi-journal-text', `<section class="book-chapter-open">
  <p class="text-uppercase small text-secondary mb-3" style="letter-spacing: .2em;">Chapter One</p>
  <h1 class="mb-4">The harbour at dawn</h1>
  <p class="has-dropcap">The tide came in the way it always did, dragging a line of seaweed across the stones and leaving the gulls to argue over it. Mira stood at the end of the pier and counted the boats that had not come back.</p>
  <p>There were three this winter. A fishing boat with a cracked hull, a ferry that never carried anyone worth remembering, and her father's sloop, tied to the same cleat for eleven years without moving.</p>
</section>`, ['book', 'chapter', 'drop cap', 'глава', 'буквица']),
  B('book-contents', 'Contents Page', 'Book Pages', 'bi-list-ol', `<section>
  <h1 class="h2 mb-4">Contents</h1>
  <ol class="list-unstyled d-grid gap-2">
    <li class="d-flex justify-content-between border-bottom pb-2"><a href="#" class="text-decoration-none">One · The harbour at dawn</a><span class="text-secondary small">1</span></li>
    <li class="d-flex justify-content-between border-bottom pb-2"><a href="#" class="text-decoration-none">Two · What the water kept</a><span class="text-secondary small">24</span></li>
    <li class="d-flex justify-content-between border-bottom pb-2"><a href="#" class="text-decoration-none">Three · The salt house</a><span class="text-secondary small">51</span></li>
  </ol>
</section>`, ['contents', 'toc', 'оглавление']),
  B('book-epigraph', 'Epigraph Page', 'Book Pages', 'bi-bookmark-quote', `<section class="py-5 text-center">
  <blockquote class="blockquote mx-auto" style="max-width: 30em;">
    <p class="fst-italic">“The sea, once it casts its spell, holds one in its net of wonder forever.”</p>
  </blockquote>
  <p class="blockquote-footer mt-3">Jacques Cousteau</p>
</section>`, ['epigraph', 'quote', 'эпиграф']),
  B('book-about-author', 'About Author', 'Book Pages', 'bi-person-lines-fill', `<section class="py-4">
  <h2 class="h4 mb-3">About the author</h2>
  <div class="d-flex gap-3 align-items-start flex-column flex-sm-row">
    <img src="${'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="100%" height="100%" fill="#cfc9bb"/><text x="50%" y="55%" font-family="Georgia, serif" font-size="34" fill="#6b6355" text-anchor="middle">EV</text></svg>')}" width="96" height="96" class="rounded-circle" alt="Portrait">
    <p class="mb-0 small text-secondary">Elena Varga writes about coastlines and the people who stay. Her short fiction has appeared in several small magazines, and this is her first novel.</p>
  </div>
</section>`, ['author', 'bio', 'об авторе']),
  B('book-colophon', 'Colophon', 'Book Pages', 'bi-info-square', `<section class="small text-secondary">
  <h2 class="h6 text-uppercase mb-2">Colophon</h2>
  <p class="mb-1">Set in Georgia. Designed in Reslex Studio. First edition, 2026.</p>
  <p class="mb-0">Harbour Press · All rights reserved.</p>
</section>`, ['colophon', 'copyright', 'выходные данные']),
  /* the index is generated from the book, not copied — insertByKey builds it */
  B('book-index', 'Index Page', 'Book Pages', 'bi-list-columns', `<section class="epub-index" data-bss="index">
  <h2 class="h5 mb-3">Index</h2>
  <ul class="list-unstyled index-list columns-2">
    <li><span class="index-term">Harbour</span> <a href="chapter-1.html#ix-harbour">Chapter One</a>, <a href="chapter-2.html#ix-harbour-2">Chapter Two</a></li>
    <li><span class="index-term">Salt house</span>
      <ul class="index-subs"><li><span class="index-sub-item">roof, <a href="chapter-1.html#ix-salt-house">Chapter One</a></span></li></ul></li>
  </ul>
</section>`, ['index', 'указатель', 'предметный']),
  B('book-back-cover', 'Blurb / Back Cover', 'Book Pages', 'bi-book-half', `<section class="py-5">
  <p class="lead">A house by the water, a father's logbook and one word in the margin: <em>later</em>.</p>
  <p class="text-secondary">Elena Varga's debut is a quiet, salt-bright novel about the things we leave tied to a cleat.</p>
  <p class="small text-uppercase text-secondary mb-0" style="letter-spacing: .2em;">Fiction · 284 pages · €18</p>
</section>`, ['blurb', 'back cover', 'аннотация']),
  /* ------------------------------------------------ site gaps */
  B('full-landing-dark', 'Full Landing (Dark)', 'Full Pages', 'bi-moon-stars', `<div class="bg-dark text-white">
  <header class="py-3 border-bottom border-secondary border-opacity-25">
    <div class="container d-flex justify-content-between align-items-center">
      <span class="fs-4 fw-bold">NOVA</span>
      <a href="#cta" class="btn btn-sm btn-light">Get started</a>
    </div>
  </header>
  <section class="py-5 text-center container">
    <p class="text-uppercase small text-secondary mb-3" style="letter-spacing: .2em;">Night edition</p>
    <h1 class="display-4 fw-bold mb-3">Build in the dark, ship in the light</h1>
    <p class="lead text-secondary mb-4">One page, one idea, one button. That is the whole trick.</p>
    <a href="#cta" id="cta" class="btn btn-primary btn-lg">Start free</a>
  </section>
</div>`, ['dark', 'night', 'landing', 'one page']),
  B('cta-newsletter-band', 'Newsletter Band', 'Call to Action', 'bi-envelope', `<section class="py-5 bg-body-tertiary">
  <div class="container">
    <div class="row align-items-center g-4">
      <div class="col-lg-6">
        <h2 class="h3 fw-bold mb-1">One letter a month</h2>
        <p class="text-secondary mb-0">New chapters, notes from the studio, no noise.</p>
      </div>
      <div class="col-lg-6">
        <form class="d-flex gap-2">
          <input type="email" class="form-control" placeholder="you@example.com" aria-label="Email">
          <button class="btn btn-primary" type="submit">Subscribe</button>
        </form>
      </div>
    </div>
  </div>
</section>`, ['newsletter', 'email', 'subscribe']),
  B('stats-counters', 'Stats Counters', 'Stats', 'bi-123', `<section class="py-4">
  <div class="container">
    <div class="row text-center g-4">
      <div class="col-6 col-md-3"><div class="display-5 fw-bold">128</div><div class="small text-secondary text-uppercase">Projects</div></div>
      <div class="col-6 col-md-3"><div class="display-5 fw-bold">12</div><div class="small text-secondary text-uppercase">Countries</div></div>
      <div class="col-6 col-md-3"><div class="display-5 fw-bold">98%</div><div class="small text-secondary text-uppercase">Retention</div></div>
      <div class="col-6 col-md-3"><div class="display-5 fw-bold">4.9</div><div class="small text-secondary text-uppercase">Rating</div></div>
    </div>
  </div>
</section>`, ['numbers', 'kpi', 'counters']),
  B('footer-mega', 'Mega Footer', 'Footers', 'bi-layout-text-window-reverse', `<footer class="pt-5 pb-4 border-top">
  <div class="container">
    <div class="row g-4">
      <div class="col-lg-4">
        <div class="fs-4 fw-bold mb-2">Studio<span class="text-primary">.</span></div>
        <p class="small text-secondary">Design, build and ship — with the same tools, in the same afternoon.</p>
      </div>
      <div class="col-6 col-lg-2"><div class="fw-semibold small text-uppercase mb-2">Product</div><ul class="list-unstyled small d-grid gap-1"><li><a href="#" class="text-decoration-none text-secondary">Features</a></li><li><a href="#" class="text-decoration-none text-secondary">Pricing</a></li></ul></div>
      <div class="col-6 col-lg-2"><div class="fw-semibold small text-uppercase mb-2">Company</div><ul class="list-unstyled small d-grid gap-1"><li><a href="#" class="text-decoration-none text-secondary">About</a></li><li><a href="#" class="text-decoration-none text-secondary">Careers</a></li></ul></div>
      <div class="col-6 col-lg-2"><div class="fw-semibold small text-uppercase mb-2">Legal</div><ul class="list-unstyled small d-grid gap-1"><li><a href="#" class="text-decoration-none text-secondary">Privacy</a></li><li><a href="#" class="text-decoration-none text-secondary">Terms</a></li></ul></div>
      <div class="col-6 col-lg-2"><div class="fw-semibold small text-uppercase mb-2">Social</div><ul class="list-unstyled small d-grid gap-1"><li><a href="#" class="text-decoration-none text-secondary">GitHub</a></li><li><a href="#" class="text-decoration-none text-secondary">X</a></li></ul></div>
    </div>
  </div>
</footer>`, ['footer', 'links', 'columns', 'mega']),
);

export const ALL_BLOCKS = BLOCKS;

export function blockByKey(key) {
  return BLOCKS.find((b) => b.key === key) || null;
}
