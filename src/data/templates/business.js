// Business — landing, agencies, professional services, real estate.
import { block, ph } from './helpers.js';

export const TEMPLATES_BUSINESS = [
  {
    key: 'landing',
    name: 'Landing',
    category: 'Business',
    description: 'SaaS landing page with hero, features, pricing, FAQ and contact.',
    theme: 'flatly',
    font: '',
    pages: [
      {
        name: 'Home',
        slug: 'index.html',
        title: 'Nova — Ship your marketing site in a day',
        html: block('page-landing'),
      },
      {
        name: 'Privacy',
        slug: 'privacy.html',
        title: 'Privacy Policy',
        html: `<div class="container py-5" style="max-width: 760px;">
  <h1 class="mb-4">Privacy Policy</h1>
  <p class="text-secondary">Last updated: January 2026.</p>
  <h3 class="mt-4">What we collect</h3>
  <p>We collect only the information needed to operate the service — account details you provide and basic usage metrics.</p>
  <h3 class="mt-4">Cookies</h3>
  <p>We use a single session cookie to keep you signed in. No third-party advertising trackers.</p>
  <h3 class="mt-4">Contact</h3>
  <p>Questions? Email <a href="mailto:privacy@example.com">privacy@example.com</a>.</p>
  <a href="index.html" class="btn btn-outline-secondary mt-3">← Back home</a>
</div>`,
      },
    ],
  },
  {
    key: 'agency',
    name: 'Digital Agency',
    category: 'Business',
    description: 'Bold dark agency site with case studies, services and team.',
    theme: 'darkly',
    font: 'Space Grotesk',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Volt — Digital agency for ambitious brands',
      html: `${block('hdr-transparent')}
<section class="py-5 text-white" style="background: linear-gradient(140deg, #14161a, #1f2430 55%, #263245);">
  <div class="container py-5 mt-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-7">
        <span class="badge text-bg-success mb-3 px-3 py-2">Booking Q1 projects</span>
        <h1 class="display-4 fw-bold lh-1 mb-3">We build brands people screenshot</h1>
        <p class="lead text-white-50 mb-4">Strategy, identity and websites for startups that refuse to look like everyone else.</p>
        <a href="#work" class="btn btn-success btn-lg px-4 me-2">See the work</a>
        <a href="#contact" class="btn btn-outline-light btn-lg px-4">Start a project</a>
      </div>
      <div class="col-lg-5">
        <img src="${ph(720, 540, 'Case study', '#00bc8c', '#4f8cff')}" class="img-fluid rounded-4 shadow" alt="Recent work">
      </div>
    </div>
  </div>
</section>
<section class="py-5" id="work">
  <div class="container py-3">
    <div class="d-flex justify-content-between align-items-end mb-4">
      <h2 class="fw-bold mb-0">Selected work</h2>
      <span class="text-secondary small">2024 — 2026</span>
    </div>
    <div class="row g-4">
      <div class="col-md-6">
        <div class="card border-0 shadow-sm h-100">
          <img src="${ph(800, 500, 'Fintech rebrand', '#4f8cff', '#9b6dff')}" class="card-img-top" alt="Fintech rebrand">
          <div class="card-body"><h5 class="card-title">Ledger — Fintech rebrand</h5><p class="text-secondary mb-0">Identity, design system and marketing site.</p></div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="card border-0 shadow-sm h-100">
          <img src="${ph(800, 500, 'DTC launch', '#f59e0b', '#ef4444')}" class="card-img-top" alt="DTC launch">
          <div class="card-body"><h5 class="card-title">Bloom — DTC launch</h5><p class="text-secondary mb-0">Packaging, store and campaign in six weeks.</p></div>
        </div>
      </div>
    </div>
  </div>
</section>
${block('stats-band')}
${block('features-icons')}
${block('team-4')}
${block('cta-split')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'corporate',
    name: 'Corporate',
    category: 'Business',
    description: 'Clean corporate profile with divisions, numbers and leadership.',
    theme: 'united',
    font: 'Inter',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Meridian Group — Building what matters',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5">
  <div class="container py-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-6">
        <div class="text-uppercase small fw-semibold text-primary mb-2">Est. 1998</div>
        <h1 class="display-5 fw-bold mb-3">Infrastructure that outlives trends</h1>
        <p class="lead text-secondary mb-4">Meridian Group delivers civil, industrial and commercial projects across eleven regions — on time, on budget, built to last.</p>
        <a href="#divisions" class="btn btn-primary btn-lg px-4">Our divisions</a>
      </div>
      <div class="col-lg-6">
        <img src="${ph(900, 620, 'Skyline project', '#3f51b5', '#2196f3')}" class="img-fluid rounded-4" alt="Skyline project">
      </div>
    </div>
  </div>
</section>
${block('stats-cards')}
<section class="py-5 bg-body-tertiary" id="divisions">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Divisions</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body"><h5>Civil works</h5><p class="text-secondary">Roads, bridges and utilities for public and private clients.</p></div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body"><h5>Industrial</h5><p class="text-secondary">Plants, warehouses and heavy facility fit-outs.</p></div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body"><h5>Commercial</h5><p class="text-secondary">Offices, retail and mixed-use developments.</p></div></div></div>
    </div>
  </div>
</section>
${block('team-4')}
${block('contact-centered')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'real-estate',
    name: 'Real Estate',
    category: 'Business',
    description: 'Property listings with search bar, featured homes and agent contact.',
    theme: 'lux',
    font: 'Montserrat',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Harbor & Oak — Homes worth coming home to',
      html: `${block('hdr-minimal')}
<section class="py-5" style="background: linear-gradient(rgba(20,24,30,.55), rgba(20,24,30,.55)), url('${ph(1600, 700, '', '#334155', '#64748b')}') center/cover;">
  <div class="container py-5 text-white text-center">
    <h1 class="display-4 fw-bold mb-3">Find the place that fits</h1>
    <p class="lead text-white-50 mb-4 mx-auto" style="max-width: 640px;">Curated homes in the neighborhoods you actually want to live in.</p>
    <form class="row g-2 justify-content-center mx-auto" style="max-width: 780px;" >
      <div class="col-sm-4"><input type="text" class="form-control form-control-lg" placeholder="City or ZIP"></div>
      <div class="col-sm-3"><select class="form-select form-select-lg"><option>Type</option><option>House</option><option>Apartment</option><option>Townhouse</option></select></div>
      <div class="col-sm-3"><select class="form-select form-select-lg"><option>Price</option><option>Under $500k</option><option>$500k – $1M</option><option>$1M+</option></select></div>
      <div class="col-sm-2"><button class="btn btn-primary btn-lg w-100" type="submit">Search</button></div>
    </form>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <div class="d-flex justify-content-between align-items-end mb-4">
      <h2 class="fw-bold mb-0">Featured homes</h2>
      <a href="#" class="btn btn-sm btn-outline-primary">View all listings</a>
    </div>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 shadow-sm border-0">
        <img src="${ph(800, 520, 'Maple cottage', '#8d6e63', '#d7a86e')}" class="card-img-top" alt="Maple cottage">
        <div class="card-body"><div class="fw-bold fs-5">$685,000</div><h5 class="mb-1">42 Maple Lane</h5><div class="text-secondary small">3 bed · 2 bath · 1,840 sqft</div></div>
      </div></div>
      <div class="col-md-4"><div class="card h-100 shadow-sm border-0">
        <img src="${ph(800, 520, 'Harbor loft', '#455a64', '#90a4ae')}" class="card-img-top" alt="Harbor loft">
        <div class="card-body"><div class="fw-bold fs-5">$920,000</div><h5 class="mb-1">8 Harbor Loft #5</h5><div class="text-secondary small">2 bed · 2 bath · 1,410 sqft</div></div>
      </div></div>
      <div class="col-md-4"><div class="card h-100 shadow-sm border-0">
        <img src="${ph(800, 520, 'Cedar villa', '#5d4037', '#a1887f')}" class="card-img-top" alt="Cedar villa">
        <div class="card-body"><div class="fw-bold fs-5">$1,240,000</div><h5 class="mb-1">19 Cedar Ridge</h5><div class="text-secondary small">5 bed · 4 bath · 3,200 sqft</div></div>
      </div></div>
    </div>
  </div>
</section>
${block('testi-feature')}
${block('cta-gradient')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'construction',
    name: 'Construction',
    category: 'Business',
    description: 'Trades and contractors — services, project gallery and quote form.',
    theme: 'slate',
    font: 'Barlow',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Ironline Construction — Built right, built once',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5 text-white" style="background: linear-gradient(120deg, #263238, #37474f);">
  <div class="container py-4">
    <div class="row align-items-center g-4">
      <div class="col-lg-7">
        <span class="badge text-bg-warning mb-3 px-3 py-2">Licensed & insured</span>
        <h1 class="display-5 fw-bold mb-3">Ground-up builds and heavy renovations</h1>
        <p class="lead text-white-50 mb-4">Twenty-two years of commercial and residential work. Fixed quotes, real schedules, no surprises.</p>
        <a href="#quote" class="btn btn-warning btn-lg px-4 me-2">Get a free quote</a>
        <a href="#projects" class="btn btn-outline-light btn-lg px-4">Our projects</a>
      </div>
      <div class="col-lg-5"><img src="${ph(760, 520, 'Site build', '#ff8f00', '#f44336')}" class="img-fluid rounded-3 shadow" alt="Construction site"></div>
    </div>
  </div>
</section>
${block('features-list')}
<section class="py-5 bg-body-tertiary" id="projects">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Recent projects</h2>
    <div class="row g-4">
      <div class="col-6 col-lg-3"><img src="${ph(600, 450, 'Warehouse', '#546e7a', '#90a4ae')}" class="img-fluid rounded-3" alt="Warehouse"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 450, 'Townhomes', '#6d4c41', '#bcaaa4')}" class="img-fluid rounded-3" alt="Townhomes"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 450, 'Retail fit-out', '#455a64', '#78909c')}" class="img-fluid rounded-3" alt="Retail fit-out"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 450, 'Bridge repair', '#37474f', '#607d8b')}" class="img-fluid rounded-3" alt="Bridge repair"></div>
    </div>
  </div>
</section>
${block('stats-band')}
<section class="py-5" id="quote">
  <div class="container" style="max-width: 720px;">
    <h2 class="fw-bold mb-4 text-center">Request a quote</h2>
    <form class="row g-3">
      <div class="col-md-6"><label class="form-label">Name</label><input type="text" class="form-control"></div>
      <div class="col-md-6"><label class="form-label">Phone</label><input type="tel" class="form-control"></div>
      <div class="col-12"><label class="form-label">Project type</label><select class="form-select"><option>New build</option><option>Renovation</option><option>Commercial fit-out</option></select></div>
      <div class="col-12"><label class="form-label">Details</label><textarea class="form-control" rows="4" placeholder="Scope, timeline, budget…"></textarea></div>
      <div class="col-12 text-center"><button class="btn btn-primary btn-lg px-5" type="submit">Send request</button></div>
    </form>
  </div>
</section>
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'law-firm',
    name: 'Law Firm',
    category: 'Business',
    description: 'Professional legal practice with practice areas and case results.',
    theme: 'journal',
    font: 'Playfair Display',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Ashford & Vale — Counsel you can trust',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4 text-center">
    <div class="mx-auto" style="max-width: 760px;">
      <div class="text-uppercase small fw-semibold text-primary mb-2">Since 1974</div>
      <h1 class="display-5 fw-bold mb-3">Steady counsel in complicated moments</h1>
      <p class="lead text-secondary mb-4">Business law, litigation and estate planning for families and companies across the region.</p>
      <a href="#contact" class="btn btn-dark btn-lg px-5">Book a consultation</a>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">Practice areas</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">§</div><h5>Corporate law</h5>
        <p class="text-secondary mb-0">Formation, contracts, M&amp;A and compliance for growing companies.</p>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">⚖</div><h5>Litigation</h5>
        <p class="text-secondary mb-0">Commercial disputes tried by attorneys with 40+ verdicts.</p>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">⌂</div><h5>Estates & trusts</h5>
        <p class="text-secondary mb-0">Wills, trusts and probate handled with discretion.</p>
      </div></div></div>
    </div>
  </div>
</section>
${block('stats-cards')}
${block('testi-3')}
${block('contact-centered')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'finance',
    name: 'Finance',
    category: 'Business',
    description: 'Financial advisory with products, calculators CTA and trust signals.',
    theme: 'solar',
    font: 'IBM Plex Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Ledgerline — Money, managed properly',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5">
  <div class="container py-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-6">
        <span class="badge text-bg-info mb-3 px-3 py-2">Fee-only fiduciary</span>
        <h1 class="display-5 fw-bold mb-3">Grow wealth without the guesswork</h1>
        <p class="lead text-secondary mb-4">Fee-only planning, investing and tax strategy from advisors who answer the phone.</p>
        <a href="#contact" class="btn btn-success btn-lg px-4 me-2">Free portfolio review</a>
        <a href="#products" class="btn btn-outline-secondary btn-lg px-4">How we invest</a>
      </div>
      <div class="col-lg-6">
        <div class="card border-0 shadow-sm p-4">
          <div class="d-flex justify-content-between mb-3"><span class="text-secondary">Portfolio (1Y)</span><span class="fw-semibold text-success">+12.4%</span></div>
          <img src="${ph(720, 380, 'Growth chart', '#009688', '#4f8cff')}" class="img-fluid rounded" alt="Growth chart">
          <div class="row text-center mt-3 small text-secondary">
            <div class="col">Equities 60%</div><div class="col">Bonds 30%</div><div class="col">Cash 10%</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
${block('features-3')}
${block('stats-band')}
${block('faq-accordion')}
${block('cta-gradient')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'insurance',
    name: 'Insurance',
    category: 'Business',
    description: 'Friendly insurance agency — coverage types, claims process and quotes.',
    theme: 'readable',
    font: 'Nunito',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Beacon Insurance — Coverage without confusion',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-6">
        <h1 class="display-5 fw-bold mb-3">Insurance that speaks human</h1>
        <p class="lead text-secondary mb-4">Home, auto and life coverage from an agency that explains every line before you sign.</p>
        <form class="d-flex gap-2 flex-wrap">
          <input type="text" class="form-control form-control-lg" style="max-width: 260px;" placeholder="ZIP code">
          <button class="btn btn-primary btn-lg px-4" type="submit">Compare rates</button>
        </form>
        <div class="small text-secondary mt-3">No spam. Average reply time: 2 hours.</div>
      </div>
      <div class="col-lg-6"><img src="${ph(880, 600, 'Protected home', '#3f51b5', '#26a69a')}" class="img-fluid rounded-4" alt="Protected home"></div>
    </div>
  </div>
</section>
${block('features-icons')}
<section class="py-5 bg-body-tertiary">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Claims in three steps</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="fw-bold fs-4 text-primary">1</div><h5>Tell us what happened</h5><p class="text-secondary">One form or one call — day or night.</p></div>
      <div class="col-md-4"><div class="fw-bold fs-4 text-primary">2</div><h5>Meet your adjuster</h5><p class="text-secondary">A real person handles your file start to finish.</p></div>
      <div class="col-md-4"><div class="fw-bold fs-4 text-primary">3</div><h5>Get paid fast</h5><p class="text-secondary">Most claims settle within five business days.</p></div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('contact-centered')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'coworking',
    name: 'Coworking',
    category: 'Business',
    description: 'Shared workspace with plans, amenities and day-pass CTA.',
    theme: 'pulse',
    font: 'Work Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Deskpool — Coworking that fits your week',
      html: `${block('hdr-transparent')}
<section class="py-5 text-white" style="background: linear-gradient(135deg, #8e24aa, #5c6bc0);">
  <div class="container py-5 mt-4 text-center">
    <div class="mx-auto" style="max-width: 720px;">
      <h1 class="display-4 fw-bold mb-3">Desks, rooms &amp; quiet corners</h1>
      <p class="lead opacity-75 mb-4">Hot desks from $19/day. Private studios, meeting rooms and a coffee bar that takes itself seriously.</p>
      <a href="#plans" class="btn btn-light btn-lg px-5 me-2">See plans</a>
      <a href="#" class="btn btn-outline-light btn-lg px-4">Book a tour</a>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <div class="row g-4 text-center">
      <div class="col-6 col-lg-3"><div class="fs-2 fw-bold text-primary">24/7</div><div class="text-secondary">Member access</div></div>
      <div class="col-6 col-lg-3"><div class="fs-2 fw-bold text-primary">8</div><div class="text-secondary">Meeting rooms</div></div>
      <div class="col-6 col-lg-3"><div class="fs-2 fw-bold text-primary">1 Gbps</div><div class="text-secondary">Fiber internet</div></div>
      <div class="col-6 col-lg-3"><div class="fs-2 fw-bold text-primary">∞</div><div class="text-secondary">Espresso</div></div>
    </div>
  </div>
</section>
${block('gallery-masonry')}
${block('pricing-3')}
${block('faq-accordion')}
${block('ftr-newsletter')}`,
    }],
  },
];
