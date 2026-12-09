// Creative — art gallery, events, photography showcase.
import { block, ph } from './helpers.js';

export const TEMPLATES_CREATIVE = [
  {
    key: 'art-gallery',
    name: 'Art Gallery',
    category: 'Creative',
    description: 'Minimal gallery site with exhibitions, artists and visit info.',
    theme: 'simplex',
    font: 'Bodoni Moda',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Kunsthalle West — Current exhibition',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4">
    <div class="row g-5">
      <div class="col-lg-6">
        <img src="${ph(900, 900, 'Exhibition', '#212121', '#bdbdbd')}" class="img-fluid" alt="Installation view">
      </div>
      <div class="col-lg-6 d-flex align-items-center">
        <div>
          <div class="text-uppercase small mb-2" style="letter-spacing: .25em;">On view · through Feb 14</div>
          <h1 class="display-5 fw-bold mb-3">Soft Geometry</h1>
          <p class="lead text-secondary mb-3">Mira Okafor's first institutional survey — twelve years of folded steel, felt and light.</p>
          <p class="text-secondary">Gallery hours: Tue–Sun 11:00–19:00 · Free entry on Thursdays after 17:00.</p>
          <div class="d-flex gap-2 mt-3">
            <a href="#visit" class="btn btn-dark">Plan your visit</a>
            <a href="#artists" class="btn btn-outline-dark">Artists</a>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="artists">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Also on view</h2>
    <div class="row g-4">
      <div class="col-md-4"><a href="#" class="text-decoration-none text-body">
        <img src="${ph(700, 700, 'Room A', '#424242', '#e0e0e0')}" class="img-fluid mb-2" alt="">
        <div class="small text-uppercase text-secondary">Room 1</div>
        <div class="fw-semibold">Paper Tides — group show</div>
      </a></div>
      <div class="col-md-4"><a href="#" class="text-decoration-none text-body">
        <img src="${ph(700, 700, 'Room B', '#616161', '#eeeeee')}" class="img-fluid mb-2" alt="">
        <div class="small text-uppercase text-secondary">Room 2</div>
        <div class="fw-semibold">Jonas Vek — new photographs</div>
      </a></div>
      <div class="col-md-4"><a href="#" class="text-decoration-none text-body">
        <img src="${ph(700, 700, 'Courtyard', '#757575', '#fafafa')}" class="img-fluid mb-2" alt="">
        <div class="small text-uppercase text-secondary">Courtyard</div>
        <div class="fw-semibold">Sable — sound installation</div>
      </a></div>
    </div>
  </div>
</section>
<section class="py-5" id="visit">
  <div class="container py-3 text-center">
    <h2 class="fw-bold mb-3">Visit</h2>
    <p class="text-secondary mb-1">Weststrasse 41 · Tue–Sun 11:00–19:00 · Closed Mondays</p>
    <p class="text-secondary">Admission €8 · Under 26 free · step-free access via the courtyard</p>
  </div>
</section>
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'events',
    name: 'Events',
    category: 'Creative',
    description: 'Conference & event page with speakers, agenda and ticket tiers.',
    theme: 'flatly',
    font: 'Raleway',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Assembly26 — The making conference',
      html: `<section class="py-5 text-white text-center" style="background: linear-gradient(135deg, #1a237e, #7c4dff);">
  <div class="container py-5">
    <div class="text-uppercase small mb-2" style="letter-spacing: .3em;">May 14–16 · Lisbon</div>
    <h1 class="display-3 fw-bold mb-3">Assembly26</h1>
    <p class="lead mb-4" style="opacity: .85; max-width: 620px; margin-inline: auto;">Three days of talks, workshops and hallway conversations for people who build products.</p>
    <a href="#tickets" class="btn btn-light btn-lg px-5 me-2">Get tickets</a>
    <a href="#agenda" class="btn btn-outline-light btn-lg px-4">See agenda</a>
  </div>
</section>
<section class="py-5" id="agenda">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Day one — highlights</h2>
    <div class="list-group list-group-flush">
      <div class="list-group-item py-3 d-flex gap-4"><span class="text-secondary" style="min-width: 70px;">09:30</span><div><div class="fw-semibold">Opening keynote: Software that ages well</div><div class="small text-secondary">Hall A · 45 min</div></div></div>
      <div class="list-group-item py-3 d-flex gap-4"><span class="text-secondary" style="min-width: 70px;">11:00</span><div><div class="fw-semibold">Workshop: Designing calm interfaces</div><div class="small text-secondary">Studio 2 · 2 hours</div></div></div>
      <div class="list-group-item py-3 d-flex gap-4"><span class="text-secondary" style="min-width: 70px;">14:00</span><div><div class="fw-semibold">Panel: Pricing without apologizing</div><div class="small text-secondary">Hall A · 60 min</div></div></div>
      <div class="list-group-item py-3 d-flex gap-4"><span class="text-secondary" style="min-width: 70px;">17:30</span><div><div class="fw-semibold">Lightning talks + rooftop drinks</div><div class="small text-secondary">Courtyard · until late</div></div></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Speakers</h2>
    ${block('team-4')}
  </div>
</section>
<section class="py-5" id="tickets">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">Tickets</h2>
    ${block('pricing-3')}
  </div>
</section>
${block('faq-accordion')}
${block('cta-gradient')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'photography',
    name: 'Photography',
    category: 'Creative',
    description: 'Photographer portfolio with full-bleed gallery and booking CTA.',
    theme: 'darkly',
    font: 'Cormorant Garamond',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Elin Sørensen — Photographer',
      html: `<section class="py-5 text-center text-white" style="background: #111;">
  <div class="container py-5">
    <div class="mx-auto" style="max-width: 620px;">
      <div class="text-uppercase small mb-3" style="letter-spacing: .35em; color: #8d6e63;">Portrait · Editorial · Weddings</div>
      <h1 class="display-4 fw-bold mb-3">Elin Sørensen</h1>
      <p class="lead mb-4" style="color: rgba(255,255,255,.65);">Natural light, real moments, film-like color. Based in Oslo, traveling for work.</p>
      <a href="#work" class="btn btn-light btn-lg px-4 me-2">View work</a>
      <a href="#book" class="btn btn-outline-light btn-lg px-4">Check dates</a>
    </div>
  </div>
</section>
<section id="work" style="background: #111;">
  <div class="container-fluid px-0">
    <div class="row g-0">
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Wedding', '#37474f', '#bcaaa4')}" class="w-100" alt="Wedding" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Portrait', '#4e342e', '#ffccbc')}" class="w-100" alt="Portrait" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Editorial', '#263238', '#90caf9')}" class="w-100" alt="Editorial" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Studio', '#1a1a1a', '#8d6e63')}" class="w-100" alt="Studio" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Family', '#5d4037', '#d7ccc8')}" class="w-100" alt="Family" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Event', '#212121', '#ff8a65')}" class="w-100" alt="Event" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Street', '#0d47a1', '#81d4fa')}" class="w-100" alt="Street" style="display: block;"></div>
      <div class="col-6 col-md-3"><img src="${ph(600, 750, 'Detail', '#33691e', '#c5e1a5')}" class="w-100" alt="Detail" style="display: block;"></div>
    </div>
  </div>
</section>
<section class="py-5 text-white text-center" style="background: #111;" id="book">
  <div class="container py-4">
    <h2 class="fw-bold mb-3">Booking 2026 now</h2>
    <p class="mb-4" style="color: rgba(255,255,255,.6);">Wedding dates fill 8–10 months ahead. Editorial and portraits: 2–3 weeks.</p>
    <a href="mailto:hello@elins.example" class="btn btn-light btn-lg px-5">hello@elins.example</a>
  </div>
</section>
${block('ftr-simple')}`,
    }],
  },
];
