// Startup & SaaS — product launches, devtools, AI, newsletters.
import { block, ph } from './helpers.js';

export const TEMPLATES_STARTUP = [
  {
    key: 'startup',
    name: 'Startup',
    category: 'Startup',
    description: 'Lean startup homepage with waitlist, traction and investor-ready stats.',
    theme: 'cerulean',
    font: 'Poppins',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Kite — Payments for tiny teams',
      html: `${block('hdr-minimal')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="mx-auto" style="max-width: 760px;">
      <span class="badge text-bg-primary mb-3 px-3 py-2">Waitlist open</span>
      <h1 class="display-4 fw-bold mb-3">Payments without the finance department</h1>
      <p class="lead text-secondary mb-4">Kite reconciles invoices, cards and payouts automatically — so a team of five looks like a team of fifty.</p>
      <form class="d-flex gap-2 justify-content-center flex-wrap mx-auto" style="max-width: 480px;">
        <input type="email" class="form-control form-control-lg" placeholder="Work email">
        <button class="btn btn-primary btn-lg px-4" type="submit">Join waitlist</button>
      </form>
      <div class="small text-secondary mt-3">2,418 teams already in line</div>
    </div>
  </div>
</section>
${block('stats-band')}
${block('features-3')}
<section class="py-5 bg-body-tertiary">
  <div class="container py-3 text-center">
    <img src="${ph(1000, 560, 'Product screenshot', '#0288d1', '#26c6da')}" class="img-fluid rounded-4 shadow" alt="Product screenshot">
  </div>
</section>
${block('testi-feature')}
${block('cta-gradient')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'app-promo',
    name: 'App Promo',
    category: 'Startup',
    description: 'Mobile app landing with phone mockups, store badges and feature tour.',
    theme: 'materia',
    font: 'Rubik',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Pocketlane — Your day, one swipe',
      html: `${block('hdr-center')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-6 order-lg-2">
        <div class="mx-auto" style="max-width: 300px; border-radius: 36px; border: 10px solid #212121; box-shadow: 0 24px 48px rgba(0,0,0,.25); overflow: hidden;">
          <img src="${ph(480, 960, 'App UI', '#e91e63', '#ff7043')}" class="img-fluid" alt="App screen">
        </div>
      </div>
      <div class="col-lg-6 order-lg-1 text-lg-start text-center">
        <div class="text-uppercase small fw-semibold text-primary mb-2">iOS &amp; Android</div>
        <h1 class="display-5 fw-bold mb-3">Plan the whole day with one thumb</h1>
        <p class="lead text-secondary mb-4">Pocketlane turns tasks, calendar and habits into a single calm stream. No folders, no friction.</p>
        <div class="d-flex gap-2 justify-content-lg-start justify-content-center flex-wrap">
          <a href="#" class="btn btn-dark btn-lg px-4"> App Store</a>
          <a href="#" class="btn btn-dark btn-lg px-4">▶ Google Play</a>
        </div>
      </div>
    </div>
  </div>
</section>
${block('features-icons')}
<section class="py-5 bg-body-tertiary">
  <div class="container py-3">
    <div class="row g-4 align-items-center">
      <div class="col-md-6"><img src="${ph(800, 560, 'Focus mode', '#7c4dff', '#448aff')}" class="img-fluid rounded-4" alt="Focus mode"></div>
      <div class="col-md-6">
        <h2 class="fw-bold mb-3">Focus mode that actually blocks distractions</h2>
        <ul class="list-unstyled fs-5">
          <li class="mb-2">✓ One-tap scheduling from any app</li>
          <li class="mb-2">✓ Widgets and watch complications</li>
          <li class="mb-2">✓ Offline-first sync in under 200 ms</li>
        </ul>
        <a href="#" class="btn btn-primary mt-2">Try it free</a>
      </div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('ftr-newsletter')}`,
    }],
  },
  {
    key: 'ai-product',
    name: 'AI Product',
    category: 'Startup',
    description: 'AI tool landing with model showcase, use cases and dark futuristic vibe.',
    theme: 'quartz',
    font: 'Sora',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Lumen AI — Drafts that sound like you',
      html: `<header class="border-bottom bg-body">
  <div class="container py-3 d-flex align-items-center justify-content-between">
    <a href="index.html" class="fw-bold fs-4 text-decoration-none text-body">lumen<span class="text-primary">.ai</span></a>
    <nav class="d-none d-md-flex gap-4 small">
      <a href="#usecases" class="text-decoration-none text-secondary">Use cases</a>
      <a href="#models" class="text-decoration-none text-secondary">Models</a>
      <a href="#pricing" class="text-decoration-none text-secondary">Pricing</a>
    </nav>
    <a href="#" class="btn btn-sm btn-primary">Try free</a>
  </div>
</header>
<section class="py-5">
  <div class="container py-4 text-center">
    <div class="mx-auto" style="max-width: 780px;">
      <div class="badge text-bg-dark mb-3 px-3 py-2">New: tone-matching v3</div>
      <h1 class="display-4 fw-bold mb-3">Write like yourself — at ten times the speed</h1>
      <p class="lead text-secondary mb-4">Lumen learns your style from three samples, then drafts emails, posts and docs that need almost no editing.</p>
      <div class="d-flex gap-2 justify-content-center flex-wrap">
        <a href="#" class="btn btn-primary btn-lg px-4">Start writing</a>
        <a href="#usecases" class="btn btn-outline-secondary btn-lg px-4">See examples</a>
      </div>
    </div>
    <div class="mt-5 mx-auto" style="max-width: 900px;">
      <div class="card border-0 shadow-lg text-start">
        <div class="card-body p-4">
          <div class="d-flex align-items-center gap-2 mb-2"><span class="badge text-bg-primary">Draft</span><span class="small text-secondary">Reply to a customer complaint</span></div>
          <p class="mb-0 fst-italic text-secondary">“Thanks for flagging this — I've escalated it to our billing team and you'll see the correction on your next statement, with a credit for the inconvenience…”</p>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="usecases">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">What teams use it for</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body"><h5>Support replies</h5><p class="text-secondary mb-0">Consistent tone across every channel, in 30 languages.</p></div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body"><h5>Sales sequences</h5><p class="text-secondary mb-0">Personalized outreach that doesn't read like a mail merge.</p></div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body"><h5>Internal docs</h5><p class="text-secondary mb-0">Meeting notes turned into specs with action items.</p></div></div></div>
    </div>
  </div>
</section>
${block('pricing-3')}
${block('faq-accordion')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'pricing-saas',
    name: 'Pricing SaaS',
    category: 'Startup',
    description: 'Pricing-first page with comparison table, calculator CTA and guarantees.',
    theme: 'morph',
    font: 'DM Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Flowbase — Simple pricing, serious output',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="mx-auto" style="max-width: 680px;">
      <h1 class="display-5 fw-bold mb-3">Pricing that scales with you, not against you</h1>
      <p class="lead text-secondary mb-2">Start free. Upgrade when your team does. Cancel in one click.</p>
      <div class="btn-group mt-3" role="group" aria-label="Billing period">
        <button class="btn btn-outline-secondary">Monthly</button>
        <button class="btn btn-secondary">Yearly · save 20%</button>
      </div>
    </div>
  </div>
</section>
${block('pricing-table')}
<section class="py-5">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">Compare plans</h2>
    <div class="table-responsive">
      <table class="table table-striped align-middle">
        <thead><tr><th>Feature</th><th class="text-center">Free</th><th class="text-center">Pro</th><th class="text-center">Team</th></tr></thead>
        <tbody>
          <tr><td>Projects</td><td class="text-center">3</td><td class="text-center">Unlimited</td><td class="text-center">Unlimited</td></tr>
          <tr><td>Automation runs</td><td class="text-center">100/mo</td><td class="text-center">10k/mo</td><td class="text-center">50k/mo</td></tr>
          <tr><td>Guest access</td><td class="text-center">—</td><td class="text-center">✓</td><td class="text-center">✓</td></tr>
          <tr><td>SSO &amp; audit log</td><td class="text-center">—</td><td class="text-center">—</td><td class="text-center">✓</td></tr>
          <tr><td>Support</td><td class="text-center">Community</td><td class="text-center">Email</td><td class="text-center">Priority Slack</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</section>
${block('faq-accordion')}
${block('cta-split')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'devtool',
    name: 'Developer Tool',
    category: 'Startup',
    description: 'API/developer product with code samples, terminal hero and docs links.',
    theme: 'darkly',
    font: 'JetBrains Mono',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Shipwire — One API for every notification',
      html: `<header class="border-bottom" style="background: #16181d;">
  <div class="container py-3 d-flex align-items-center justify-content-between">
    <a href="index.html" class="fw-bold fs-5 text-decoration-none text-white">shipwire</a>
    <nav class="d-none d-md-flex gap-4 small text-white-50">
      <a href="#" class="text-decoration-none text-white-50">Docs</a>
      <a href="#" class="text-decoration-none text-white-50">Status</a>
      <a href="#" class="text-decoration-none text-white-50">Changelog</a>
    </nav>
    <a href="#" class="btn btn-sm btn-success">Get API key</a>
  </div>
</header>
<section class="py-5" style="background: #16181d;">
  <div class="container py-4">
    <div class="row g-5 align-items-center">
      <div class="col-lg-6 text-white">
        <div class="badge text-bg-success mb-3 px-3 py-2">99.99% uptime</div>
        <h1 class="display-5 fw-bold mb-3">Notifications that just arrive</h1>
        <p class="lead text-white-50 mb-4">One REST endpoint for email, SMS, push and Slack. Templates, retries and delivery logs included.</p>
        <div class="d-flex gap-2"><a href="#" class="btn btn-success btn-lg px-4">Read the docs</a><a href="#" class="btn btn-outline-light btn-lg px-4">View on GitHub</a></div>
      </div>
      <div class="col-lg-6">
        <pre class="rounded-3 p-4 mb-0" style="background: #0d0f12; color: #9ae6b4; font-size: 13px; overflow: auto;"><code>curl -X POST https://api.shipwire.dev/v1/send \\
  -H "Authorization: Bearer $KEY" \\
  -d '{
    "channel": "email",
    "template": "welcome",
    "to": "ada@example.com"
  }'

{ "id": "msg_8fa2", "status": "queued" }</code></pre>
      </div>
    </div>
  </div>
</section>
${block('features-icons')}
${block('stats-band')}
${block('testi-feature')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'newsletter',
    name: 'Newsletter',
    category: 'Startup',
    description: 'Newsletter signup landing with issue archive and author intro.',
    theme: 'sandstone',
    font: 'Merriweather',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'The Slow Web — A letter every Sunday',
      html: `${block('hdr-center')}
<section class="py-5">
  <div class="container text-center">
    <div class="mx-auto" style="max-width: 680px;">
      <div class="display-6 fw-bold mb-2">The Slow Web</div>
      <p class="lead text-secondary mb-4">One thoughtful essay every Sunday about technology, craft and living with intent. Read by 18,000 people.</p>
      <form class="d-flex gap-2 justify-content-center mx-auto" style="max-width: 460px;">
        <input type="email" class="form-control form-control-lg" placeholder="you@example.com">
        <button class="btn btn-dark btn-lg px-4" type="submit">Subscribe</button>
      </form>
      <div class="small text-secondary mt-3">No ads. No tracking pixels. Unsubscribe anytime.</div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary">
  <div class="container" style="max-width: 760px;">
    <h2 class="fw-bold mb-4">Recent issues</h2>
    <div class="list-group list-group-flush">
      <a href="#" class="list-group-item list-group-item-action py-3 d-flex justify-content-between align-items-center">
        <span><span class="badge text-bg-light me-2">Issue 84</span> The case for boring technology</span><span class="small text-secondary">Dec 7</span>
      </a>
      <a href="#" class="list-group-item list-group-item-action py-3 d-flex justify-content-between align-items-center">
        <span><span class="badge text-bg-light me-2">Issue 83</span> Notes on digital minimalism</span><span class="small text-secondary">Nov 30</span>
      </a>
      <a href="#" class="list-group-item list-group-item-action py-3 d-flex justify-content-between align-items-center">
        <span><span class="badge text-bg-light me-2">Issue 82</span> What we lost when we stopped printing</span><span class="small text-secondary">Nov 23</span>
      </a>
      <a href="#" class="list-group-item list-group-item-action py-3 d-flex justify-content-between align-items-center">
        <span><span class="badge text-bg-light me-2">Issue 81</span> Tools that age well</span><span class="small text-secondary">Nov 16</span>
      </a>
    </div>
  </div>
</section>
${block('about-quote')}
${block('ftr-simple')}`,
    }],
  },
];
