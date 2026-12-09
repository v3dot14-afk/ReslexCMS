// Personal — portfolios, resumes, writers, coaches.
import { block, ph } from './helpers.js';

export const TEMPLATES_PERSONAL = [
  {
    key: 'portfolio',
    name: 'Portfolio',
    category: 'Personal',
    description: 'Creative portfolio with work grid, about section and contact.',
    theme: 'litera',
    font: '',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'J. Doe — Product Designer',
      html: block('page-portfolio'),
    }],
  },
  {
    key: 'designer',
    name: 'Designer Portfolio',
    category: 'Personal',
    description: 'Art-director portfolio with big type, project rows and awards strip.',
    theme: 'sketchy',
    font: 'Fraunces',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Mara Voss — Art Director',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4">
    <div class="display-3 fw-bold lh-1 mb-3">Mara Voss</div>
    <div class="row g-4 align-items-end">
      <div class="col-md-7">
        <p class="lead mb-0">Art director &amp; type nerd building loud brands for quiet companies. Berlin, currently booking Q2.</p>
      </div>
      <div class="col-md-5 text-md-end">
        <a href="#work" class="btn btn-dark btn-lg px-4">Selected work ↓</a>
      </div>
    </div>
  </div>
</section>
<section class="py-4 border-top border-bottom" id="work">
  <div class="container py-2">
    <div class="list-group list-group-flush">
      <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-4">
        <span class="fs-4 fw-semibold">Hugo — rebrand &amp; packaging</span><span class="text-secondary">2026 · Identity</span>
      </a>
      <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-4">
        <span class="fs-4 fw-semibold">Field Notes — editorial system</span><span class="text-secondary">2025 · Print</span>
      </a>
      <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-4">
        <span class="fs-4 fw-semibold">Tempo — motion identity</span><span class="text-secondary">2025 · Motion</span>
      </a>
      <a href="#" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-4">
        <span class="fs-4 fw-semibold">Bureau — website &amp; art direction</span><span class="text-secondary">2024 · Digital</span>
      </a>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-6"><img src="${ph(800, 600, 'Hugo pack', '#e91e63', '#ff9800')}" class="img-fluid rounded-4" alt="Hugo packaging"></div>
      <div class="col-md-6"><img src="${ph(800, 600, 'Editorial', '#3f51b5', '#00bcd4')}" class="img-fluid rounded-4" alt="Editorial system"></div>
    </div>
  </div>
</section>
${block('stats-band')}
${block('contact-centered')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'developer',
    name: 'Developer Portfolio',
    category: 'Personal',
    description: 'Engineer portfolio with stack, open-source projects and terminal flavor.',
    theme: 'spacelab',
    font: 'IBM Plex Mono',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Sam Okoro — Full-stack engineer',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4">
    <div class="row g-5 align-items-center">
      <div class="col-lg-7">
        <div class="text-uppercase small fw-semibold text-success mb-2">Available for contracts</div>
        <h1 class="display-5 fw-bold mb-3">Hi, I'm Sam — I make the web faster</h1>
        <p class="lead text-secondary mb-4">Full-stack engineer, 9 years. I ship performant frontends, tidy APIs and the tests that keep them that way.</p>
        <div class="d-flex gap-2 flex-wrap mb-4">
          <span class="badge text-bg-light border">TypeScript</span>
          <span class="badge text-bg-light border">React</span>
          <span class="badge text-bg-light border">Node</span>
          <span class="badge text-bg-light border">Postgres</span>
          <span class="badge text-bg-light border">AWS</span>
        </div>
        <a href="#projects" class="btn btn-success btn-lg px-4 me-2">See projects</a>
        <a href="#" class="btn btn-outline-secondary btn-lg px-4">Download CV</a>
      </div>
      <div class="col-lg-5">
        <pre class="rounded-3 p-4" style="background: #212529; color: #8bd5a0;"><code>$ whoami
sam_okoro — full-stack engineer

$ cat status.txt
● shipping a CLI for edge caching
● maintaining 2 OSS packages

$ neofetch
years: 9 · deploys: 1,204+ · bugs: 0 (allegedly)</code></pre>
      </div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="projects">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Open source &amp; side projects</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body">
        <h5 class="d-flex justify-content-between">edge-cache <span class="badge text-bg-success">★ 4.2k</span></h5>
        <p class="text-secondary small mb-0">Zero-config edge caching for any Node server.</p>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body">
        <h5 class="d-flex justify-content-between">formik-lite <span class="badge text-bg-success">★ 1.8k</span></h5>
        <p class="text-secondary small mb-0">2 KB form state without the ceremony.</p>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body">
        <h5 class="d-flex justify-content-between">pg-migrate <span class="badge text-bg-success">★ 900</span></h5>
        <p class="text-secondary small mb-0">Plain-SQL migrations with rollback support.</p>
      </div></div></div>
    </div>
  </div>
</section>
${block('testi-feature')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'resume',
    name: 'Resume / CV',
    category: 'Personal',
    description: 'One-page CV with experience timeline, skills and print-friendly layout.',
    theme: 'simplex',
    font: 'Source Sans 3',
    pages: [{
      name: 'Resume',
      slug: 'index.html',
      title: 'Elena Petrova — Product Manager CV',
      html: `<div class="container py-5" style="max-width: 860px;">
  <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
    <div>
      <h1 class="fw-bold mb-1">Elena Petrova</h1>
      <div class="fs-5 text-secondary">Senior Product Manager · Data &amp; Growth</div>
    </div>
    <div class="text-md-end small">
      <div><a href="mailto:elena@example.com">elena@example.com</a></div>
      <div><a href="#">linkedin.com/in/elenapetrova</a></div>
      <div>Lisbon, Portugal · open to relocation</div>
      <button class="btn btn-outline-secondary btn-sm mt-2" type="button">Print / Save PDF</button>
    </div>
  </div>
  <hr>
  <div class="row g-4">
    <div class="col-md-8">
      <h5 class="text-uppercase small fw-semibold text-primary">Experience</h5>
      <div class="mb-4">
        <div class="d-flex justify-content-between"><strong>Senior PM — Northwind Analytics</strong><span class="text-secondary small">2023 — now</span></div>
        <ul class="text-secondary">
          <li>Led the self-serve BI suite from 0 → $4.1M ARR.</li>
          <li>Shipped collaborative dashboards used by 12k weekly actives.</li>
          <li>Built the growth squad process adopted company-wide.</li>
        </ul>
      </div>
      <div class="mb-4">
        <div class="d-flex justify-content-between"><strong>PM — Cartwheel Commerce</strong><span class="text-secondary small">2020 — 2023</span></div>
        <ul class="text-secondary">
          <li>Checkout redesign lifted conversion 18% quarter over quarter.</li>
          <li>Owned payments roadmap across 6 markets.</li>
        </ul>
      </div>
      <div>
        <div class="d-flex justify-content-between"><strong>Associate PM — Bitlabs</strong><span class="text-secondary small">2018 — 2020</span></div>
        <ul class="text-secondary">
          <li>Ran A/B platform serving 40M experiments/month.</li>
        </ul>
      </div>
      <h5 class="text-uppercase small fw-semibold text-primary mt-4">Education</h5>
      <div class="d-flex justify-content-between"><strong>MSc Human-Computer Interaction — Delft</strong><span class="text-secondary small">2016 — 2018</span></div>
      <div class="d-flex justify-content-between mt-2"><strong>BSc Computer Science — Sofia University</strong><span class="text-secondary small">2012 — 2016</span></div>
    </div>
    <div class="col-md-4">
      <h5 class="text-uppercase small fw-semibold text-primary">Skills</h5>
      <div class="mb-3">
        <span class="badge text-bg-light border mb-1">Roadmapping</span>
        <span class="badge text-bg-light border mb-1">SQL</span>
        <span class="badge text-bg-light border mb-1">Experimentation</span>
        <span class="badge text-bg-light border mb-1">Amplitude</span>
        <span class="badge text-bg-light border mb-1">Figma</span>
        <span class="badge text-bg-light border mb-1">A/B testing</span>
      </div>
      <h5 class="text-uppercase small fw-semibold text-primary">Languages</h5>
      <div class="text-secondary mb-3">Bulgarian (native)<br>English (fluent)<br>Portuguese (B2)</div>
      <h5 class="text-uppercase small fw-semibold text-primary">Recommendations</h5>
      <div class="card border-0 bg-body-tertiary"><div class="card-body small">
        “The sharpest PM I've worked with — equal parts data and empathy.”
        <div class="text-secondary mt-1">— VP Product, Northwind</div>
      </div></div>
    </div>
  </div>
</div>`,
    }],
  },
  {
    key: 'writer',
    name: 'Writer / Author',
    category: 'Personal',
    description: 'Author homepage with books, excerpts, events and mailing list.',
    theme: 'journal',
    font: 'Lora',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Clara Nwosu — Novelist & essayist',
      html: `${block('hdr-center')}
<section class="py-5">
  <div class="container text-center">
    <div class="mx-auto" style="max-width: 720px;">
      <img src="${ph(320, 320, 'CN', '#6a1b9a', '#ce93d8')}" class="rounded-circle mb-4" alt="Author portrait" style="width: 140px; height: 140px; object-fit: cover;">
      <h1 class="fw-bold mb-3">Clara Nwosu writes about home, distance and food</h1>
      <p class="lead text-secondary mb-4">Author of <em>The Long Table</em> (2025) and <em>Letters to Lagos</em>. Essays in The Atlantic, Granta and elsewhere.</p>
      <a href="#books" class="btn btn-dark btn-lg px-4">Explore the books</a>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="books">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Books</h2>
    <div class="row g-4">
      <div class="col-md-6">
        <div class="card border-0 shadow-sm h-100"><div class="row g-0 h-100">
          <div class="col-4"><img src="${ph(400, 600, 'The Long Table', '#4a148c', '#ab47bc')}" class="img-fluid h-100" alt="Book cover" style="object-fit: cover;"></div>
          <div class="col-8"><div class="card-body">
            <span class="badge text-bg-primary mb-2">New</span>
            <h5 class="card-title">The Long Table</h5>
            <p class="text-secondary small">A novel about three generations and one stubborn recipe book.</p>
            <a href="#" class="btn btn-sm btn-outline-dark">Read excerpt</a>
          </div></div>
        </div></div>
      </div>
      <div class="col-md-6">
        <div class="card border-0 shadow-sm h-100"><div class="row g-0 h-100">
          <div class="col-4"><img src="${ph(400, 600, 'Letters', '#00695c', '#4db6ac')}" class="img-fluid h-100" alt="Book cover" style="object-fit: cover;"></div>
          <div class="col-8"><div class="card-body">
            <h5 class="card-title">Letters to Lagos</h5>
            <p class="text-secondary small">Essays on leaving, returning and the distance between.</p>
            <a href="#" class="btn btn-sm btn-outline-dark">Read excerpt</a>
          </div></div>
        </div></div>
      </div>
    </div>
  </div>
</section>
${block('about-quote')}
${block('cta-gradient')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'photographer',
    name: 'Photographer',
    category: 'Personal',
    description: 'Photo portfolio with masonry gallery, services and booking CTA.',
    theme: 'cyborg',
    font: 'Archivo',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Ivo Marin — Photographer',
      html: `<header class="py-4">
  <div class="container d-flex align-items-center justify-content-between">
    <a href="index.html" class="fw-bold fs-4 text-decoration-none text-body">IVO MARIN<span class="text-danger">.</span></a>
    <nav class="d-flex gap-4 small">
      <a href="#gallery" class="text-decoration-none text-secondary">Gallery</a>
      <a href="#services" class="text-decoration-none text-secondary">Services</a>
      <a href="#contact" class="text-decoration-none text-secondary">Booking</a>
    </nav>
  </div>
</header>
<section class="pb-4">
  <div class="container">
    <div class="rounded-4 overflow-hidden">
      <img src="${ph(1600, 700, 'Golden hour', '#263238', '#ff6f00')}" class="w-100" alt="Hero photo">
    </div>
    <div class="d-flex flex-wrap justify-content-between align-items-center mt-4 gap-3">
      <div>
        <div class="fs-3 fw-bold">Light, honest, unhurried.</div>
        <div class="text-secondary">Weddings, portraits and editorial · based in Split</div>
      </div>
      <a href="#contact" class="btn btn-danger btn-lg px-4">Check a date</a>
    </div>
  </div>
</section>
<section class="py-4" id="gallery">
  <div class="container">
    <div class="row g-3">
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Vows', '#455a64', '#ffb300')}" class="img-fluid rounded-3 w-100" alt="Wedding"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Studio', '#263238', '#8d6e63')}" class="img-fluid rounded-3 w-100" alt="Portrait"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Street', '#37474f', '#4fc3f7')}" class="img-fluid rounded-3 w-100" alt="Street"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Editorial', '#212121', '#e91e63')}" class="img-fluid rounded-3 w-100" alt="Editorial"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Family', '#5d4037', '#ffcc80')}" class="img-fluid rounded-3 w-100" alt="Family"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Event', '#1a237e', '#7c4dff')}" class="img-fluid rounded-3 w-100" alt="Event"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Product', '#004d40', '#26a69a')}" class="img-fluid rounded-3 w-100" alt="Product"></div>
      <div class="col-6 col-lg-3"><img src="${ph(600, 800, 'Travel', '#33691e', '#c0ca33')}" class="img-fluid rounded-3 w-100" alt="Travel"></div>
    </div>
  </div>
</section>
${block('stats-cards')}
${block('contact-centered')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'coach',
    name: 'Coach / Consultant',
    category: 'Personal',
    description: 'Personal coach with program tiers, success stories and discovery call.',
    theme: 'yeti',
    font: 'Nunito Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Rae Donovan — Leadership coach',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-6">
        <span class="badge text-bg-warning mb-3 px-3 py-2">2 slots left this quarter</span>
        <h1 class="display-5 fw-bold mb-3">Lead without losing yourself</h1>
        <p class="lead text-secondary mb-4">I coach first-time managers and founders through the messy middle — 1:1 intensives, team workshops and a weekly field note.</p>
        <a href="#call" class="btn btn-primary btn-lg px-4 me-2">Book a discovery call</a>
        <a href="#stories" class="btn btn-outline-secondary btn-lg px-4">Client stories</a>
      </div>
      <div class="col-lg-6"><img src="${ph(880, 640, 'Coaching session', '#0277bd', '#26c6da')}" class="img-fluid rounded-4 shadow" alt="Coaching session"></div>
    </div>
  </div>
</section>
${block('testi-3')}
<section class="py-5 bg-body-tertiary">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Ways to work together</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <h5>Sprint — 4 weeks</h5><p class="text-secondary">Weekly 60-min sessions plus async voice notes. For a specific challenge.</p><div class="fw-bold">$1,200</div>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <h5>Season — 3 months</h5><p class="text-secondary">Deep work on habits, feedback and delegation. Includes team survey.</p><div class="fw-bold">$3,400</div>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <h5>Team workshop</h5><p class="text-secondary">Half-day offsite for up to 12 people. Rituals, roles and conflict norms.</p><div class="fw-bold">from $2,800</div>
      </div></div></div>
    </div>
  </div>
</section>
${block('faq-accordion')}
${block('cta-gradient')}
${block('ftr-columns')}`,
    }],
  },
];
