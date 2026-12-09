// Content — blogs, magazines, knowledge bases, podcasts, docs.
import { block, ph } from './helpers.js';

export const TEMPLATES_CONTENT = [
  {
    key: 'blog-cms',
    name: 'Blog (CMS)',
    category: 'Content',
    description: 'Article blog powered by the built-in CMS with a bound article template.',
    theme: 'litera',
    font: '',
    cms: {
      collection: {
        name: 'Posts',
        slug: 'posts',
        fields: [
          { key: 'name', name: 'Title', type: 'text' },
          { key: 'image', name: 'Cover', type: 'image' },
          { key: 'excerpt', name: 'Excerpt', type: 'text' },
          { key: 'date', name: 'Date', type: 'date' },
          { key: 'body', name: 'Body', type: 'markdown' },
        ],
        items: [
          {
            name: 'Designing with constraints',
            image: ph(1200, 630, 'Constraints', '#4f8cff', '#7c5cff'),
            excerpt: 'Why limitations produce more original work than infinite canvas.',
            date: '2026-11-02',
            body: `## Constraints are a feature

Empty canvases are paralyzing. When the boundaries are clear — a grid, a type scale, a fixed palette — decisions become faster and the work becomes more coherent.

### Three rules we follow

1. One idea per screen
2. Maximum two typefaces
3. Color earns its place

> Creativity loves constraints.

Try it on your next page: pick a grid, lock the spacing scale, and see how much easier the layout flows.`,
          },
          {
            name: 'A guide to responsive grids',
            image: ph(1200, 630, 'Grids', '#22c55e', '#0ea5e9'),
            excerpt: 'Columns, gutters and breakpoints without the headache.',
            date: '2026-11-16',
            body: `Bootstrap's grid is twelve columns wide at every breakpoint. The trick is to **design mobile first**: stack everything, then unwrap columns as space allows.

\`\`\`html
<div class="row g-4">
  <div class="col-md-6">Half</div>
  <div class="col-md-6">Half</div>
</div>
\`\`\`

Use \`g-4\` for consistent gutters and you are done.`,
          },
          {
            name: 'Shipping faster with components',
            image: ph(1200, 630, 'Components', '#f59e0b', '#ef4444'),
            excerpt: 'Reusable blocks turn a week-long build into an afternoon.',
            date: '2026-12-01',
            body: `Every repeated section — headers, feature rows, pricing tables — belongs in a component library.

- Write it once
- Tune the styles
- Drag it in wherever you need

The result is a site that stays consistent no matter how many pages you add.`,
          },
        ],
      },
    },
    pages: [
      {
        name: 'Blog',
        slug: 'index.html',
        title: 'Blog — Studio Journal',
        html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-3">
    <div class="mb-5">
      <div class="text-uppercase text-primary small fw-semibold mb-2">Journal</div>
      <h1 class="fw-bold">Notes on design &amp; code</h1>
      <p class="text-secondary">Essays from the team, published whenever we have something to say.</p>
    </div>
    <div data-bss-loop="%%COLLECTION%%" class="row g-4">
      <div class="col-md-4">
        <a href="article.html" class="text-decoration-none">
          <div class="card h-100 shadow-sm border-0">
            <img data-bss-bind-src="image" src="${ph(800, 450, 'Post')}" class="card-img-top" alt="">
            <div class="card-body">
              <div data-bss-bind-text="date" class="text-secondary small mb-1">2026-01-01</div>
              <h5 data-bss-bind-text="name" class="card-title text-body">Post title</h5>
              <p data-bss-bind-text="excerpt" class="card-text text-secondary">Post excerpt.</p>
              <span class="text-primary small fw-semibold">Read more →</span>
            </div>
          </div>
        </a>
      </div>
    </div>
  </div>
</section>
${block('ftr-simple')}`,
      },
      {
        name: 'Article',
        slug: 'article.html',
        title: 'Article',
        html: `${block('hdr-minimal')}
<article class="py-5">
  <div class="container" style="max-width: 760px;">
    <div data-bss-bind-text="date" class="text-secondary small mb-2">2026-01-01</div>
    <h1 data-bss-bind-text="name" class="fw-bold mb-3">Article title</h1>
    <img data-bss-bind-src="image" src="${ph(1200, 630, 'Cover')}" class="img-fluid rounded-4 mb-4" alt="">
    <div data-bss-bind-text="body"><p>Article body…</p></div>
    <hr class="my-5">
    <a href="index.html" class="btn btn-outline-secondary">← All articles</a>
  </div>
</article>
${block('ftr-simple')}`,
      },
    ],
  },
  {
    key: 'magazine',
    name: 'Magazine',
    category: 'Content',
    description: 'Editorial homepage with featured story, columns and issue rail.',
    theme: 'journal',
    font: 'Libre Baskerville',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'The Commons — Ideas worth sitting with',
      html: `${block('hdr-center')}
<section class="py-4 border-bottom">
  <div class="container">
    <div class="row g-4">
      <div class="col-lg-8">
        <div class="card border-0">
          <img src="${ph(1200, 640, 'Feature story', '#212121', '#8d6e63')}" class="card-img-top rounded-3" alt="Feature">
          <div class="card-body px-0">
            <span class="badge text-bg-dark mb-2">Cover story</span>
            <h1 class="fw-bold">The quiet comeback of the neighborhood workshop</h1>
            <p class="lead text-secondary">Across three cities, maker spaces are becoming the new third place — and nobody planned it.</p>
            <div class="small text-secondary">By Amara Osei · 14 min read</div>
          </div>
        </div>
      </div>
      <div class="col-lg-4">
        <div class="text-uppercase small fw-semibold text-primary mb-3">In this issue</div>
        <div class="list-group list-group-flush">
          <a href="#" class="list-group-item list-group-item-action py-3"><div class="fw-semibold">Why cafés stopped playing music</div><div class="small text-secondary">Culture · 6 min</div></a>
          <a href="#" class="list-group-item list-group-item-action py-3"><div class="fw-semibold">The last typewriter repairman</div><div class="small text-secondary">Craft · 9 min</div></a>
          <a href="#" class="list-group-item list-group-item-action py-3"><div class="fw-semibold">A field guide to slow software</div><div class="small text-secondary">Tech · 11 min</div></a>
          <a href="#" class="list-group-item list-group-item-action py-3"><div class="fw-semibold">Recipe: winter shakshuka</div><div class="small text-secondary">Food · 4 min</div></a>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-4"><a href="#" class="text-decoration-none text-body">
        <img src="${ph(700, 460, 'Column A', '#455a64', '#90a4ae')}" class="img-fluid rounded-3 mb-3" alt="">
        <div class="text-uppercase small text-primary fw-semibold">Economy</div>
        <h5 class="fw-bold">The four-day week, two years in</h5>
      </a></div>
      <div class="col-md-4"><a href="#" class="text-decoration-none text-body">
        <img src="${ph(700, 460, 'Column B', '#5d4037', '#bcaaa4')}" class="img-fluid rounded-3 mb-3" alt="">
        <div class="text-uppercase small text-primary fw-semibold">Design</div>
        <h5 class="fw-bold">When did every app start looking the same?</h5>
      </a></div>
      <div class="col-md-4"><a href="#" class="text-decoration-none text-body">
        <img src="${ph(700, 460, 'Column C', '#33691e', '#aed581')}" class="img-fluid rounded-3 mb-3" alt="">
        <div class="text-uppercase small text-primary fw-semibold">Science</div>
        <h5 class="fw-bold">Listening to forests, one sensor at a time</h5>
      </a></div>
    </div>
  </div>
</section>
${block('ftr-newsletter')}`,
    }],
  },
  {
    key: 'news',
    name: 'News Portal',
    category: 'Content',
    description: 'Breaking-news layout with live rail, categories and most-read list.',
    theme: 'darkly',
    font: 'Roboto',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Wire24 — News as it happens',
      html: `<header class="bg-dark text-white py-2">
  <div class="container d-flex align-items-center justify-content-between">
    <div class="d-flex align-items-center gap-3">
      <span class="fw-bold fs-4">WIRE<span class="text-danger">24</span></span>
      <span class="d-none d-md-inline small text-white-50">Live · Updated 2 min ago</span>
    </div>
    <nav class="d-flex gap-3 small text-white-50">
      <a href="#" class="text-white-50 text-decoration-none">World</a>
      <a href="#" class="text-white-50 text-decoration-none">Business</a>
      <a href="#" class="text-white-50 text-decoration-none">Tech</a>
      <a href="#" class="text-white-50 text-decoration-none">Sport</a>
    </nav>
  </div>
</header>
<div class="bg-danger text-white py-1">
  <div class="container small d-flex gap-3 overflow-hidden" style="white-space: nowrap;">
    <strong>BREAKING</strong><span>Central bank holds rates for third meeting</span><span class="text-white-50">·</span><span>Coastal storm warning extended to Friday</span>
  </div>
</div>
<section class="py-4">
  <div class="container">
    <div class="row g-4">
      <div class="col-lg-8">
        <div class="card border-0">
          <img src="${ph(1200, 640, 'Summit', '#263238', '#ef5350')}" class="card-img-top rounded-3" alt="Summit">
          <div class="card-body px-0">
            <span class="badge text-bg-danger mb-2">World</span>
            <h1 class="fw-bold">Leaders reach late-night accord on shipping lanes</h1>
            <p class="lead text-secondary">The framework agreement caps transit fees and funds inspection drones — but enforcement remains unresolved.</p>
            <div class="small text-secondary">12 minutes ago · by Wire staff</div>
          </div>
        </div>
      </div>
      <div class="col-lg-4">
        <div class="text-uppercase small fw-semibold text-danger mb-3">Most read</div>
        <div class="list-group list-group-flush">
          <a href="#" class="list-group-item list-group-item-action py-3"><span class="fw-semibold">Chip makers forecast record Q1</span></a>
          <a href="#" class="list-group-item list-group-item-action py-3"><span class="fw-semibold">City unveils car-free riverfront plan</span></a>
          <a href="#" class="list-group-item list-group-item-action py-3"><span class="fw-semibold">Why the espresso index is rising</span></a>
          <a href="#" class="list-group-item list-group-item-action py-3"><span class="fw-semibold">Match report: late equalizer stuns leaders</span></a>
        </div>
      </div>
    </div>
    <div class="row g-4 mt-1">
      <div class="col-md-4"><div class="border-top pt-3">
        <div class="small text-uppercase text-danger fw-semibold mb-1">Business</div>
        <h5>Retail sales beat estimates as wages climb</h5>
        <div class="small text-secondary">41 min ago</div>
      </div></div>
      <div class="col-md-4"><div class="border-top pt-3">
        <div class="small text-uppercase text-danger fw-semibold mb-1">Tech</div>
        <h5>Open-source maintainers publish funding charter</h5>
        <div class="small text-secondary">1 hour ago</div>
      </div></div>
      <div class="col-md-4"><div class="border-top pt-3">
        <div class="small text-uppercase text-danger fw-semibold mb-1">Sport</div>
        <h5>Underdogs advance after penalty shootout</h5>
        <div class="small text-secondary">2 hours ago</div>
      </div></div>
    </div>
  </div>
</section>
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'knowledge-base',
    name: 'Knowledge Base',
    category: 'Content',
    description: 'Support center with search hero, article categories and popular docs.',
    theme: 'readable',
    font: 'Open Sans',
    pages: [{
      name: 'Help Center',
      slug: 'index.html',
      title: 'Help Center — Northwind',
      html: `${block('hdr-minimal')}
<section class="py-5 bg-body-tertiary text-center">
  <div class="container py-4">
    <h1 class="fw-bold mb-3">How can we help?</h1>
    <form class="d-flex gap-2 justify-content-center mx-auto" style="max-width: 560px;" role="search">
      <input type="search" class="form-control form-control-lg" placeholder="Search 340 articles…">
      <button class="btn btn-primary btn-lg px-4" type="submit">Search</button>
    </form>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">⚙</div><h5>Getting started</h5>
        <p class="text-secondary small">Account setup, billing basics and your first project.</p>
        <div class="small fw-semibold">18 articles →</div>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">⇄</div><h5>Integrations</h5>
        <p class="text-secondary small">Connect Slack, GitHub, Zapier and custom webhooks.</p>
        <div class="small fw-semibold">42 articles →</div>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">?</div><h5>Troubleshooting</h5>
        <p class="text-secondary small">Sync issues, permissions and error codes explained.</p>
        <div class="small fw-semibold">67 articles →</div>
      </div></div></div>
    </div>
  </div>
</section>
<section class="py-4 bg-body-tertiary">
  <div class="container py-3">
    <h4 class="fw-bold mb-3">Popular articles</h4>
    <div class="row g-3">
      <div class="col-md-6"><a href="#" class="d-block bg-body rounded-3 p-3 text-decoration-none text-body border">How do I invite teammates?</a></div>
      <div class="col-md-6"><a href="#" class="d-block bg-body rounded-3 p-3 text-decoration-none text-body border">Changing your plan or cancelling</a></div>
      <div class="col-md-6"><a href="#" class="d-block bg-body rounded-3 p-3 text-decoration-none text-body border">Setting up SSO with Okta</a></div>
      <div class="col-md-6"><a href="#" class="d-block bg-body rounded-3 p-3 text-decoration-none text-body border">Understanding usage limits</a></div>
      <div class="col-md-6"><a href="#" class="d-block bg-body rounded-3 p-3 text-decoration-none text-body border">Exporting your data</a></div>
      <div class="col-md-6"><a href="#" class="d-block bg-body rounded-3 p-3 text-decoration-none text-body border">API rate limits explained</a></div>
    </div>
  </div>
</section>
${block('contact-centered')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'podcast',
    name: 'Podcast',
    category: 'Content',
    description: 'Podcast home with episode list, player hero and subscribe links.',
    theme: 'morph',
    font: 'Poppins',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Signal & Noise — A podcast about building things',
      html: `<section class="py-5 text-white" style="background: linear-gradient(135deg, #7b1fa2, #e91e63);">
  <div class="container py-4">
    <div class="row align-items-center g-4">
      <div class="col-lg-7">
        <div class="text-uppercase small mb-2" style="letter-spacing: .2em;">Season 4 · weekly</div>
        <h1 class="display-5 fw-bold mb-3">Signal &amp; Noise</h1>
        <p class="lead opacity-75 mb-4">Honest conversations with people who ship — founders, engineers and the occasional disaster.</p>
        <div class="d-flex gap-2 flex-wrap">
          <a href="#" class="btn btn-light btn-lg px-4">▶ Latest episode</a>
          <a href="#" class="btn btn-outline-light btn-lg px-4">Apple Podcasts</a>
          <a href="#" class="btn btn-outline-light btn-lg px-4">Spotify</a>
        </div>
      </div>
      <div class="col-lg-5 text-center">
        <img src="${ph(480, 480, 'S&N', '#4a148c', '#f48fb1')}" class="rounded-4 shadow img-fluid" alt="Cover art" style="max-width: 300px;">
      </div>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Latest episodes</h2>
    <div class="list-group list-group-flush">
      <div class="list-group-item py-4 d-flex gap-4 align-items-center">
        <button class="btn btn-primary rounded-circle p-2" aria-label="Play">▶</button>
        <div class="flex-grow-1">
          <div class="fw-bold">Ep. 48 — Rewriting the billing system twice</div>
          <div class="small text-secondary">with Priya Nair, VP Engineering at Meterling · 54 min</div>
        </div>
        <span class="badge text-bg-light">New</span>
      </div>
      <div class="list-group-item py-4 d-flex gap-4 align-items-center">
        <button class="btn btn-outline-primary rounded-circle p-2" aria-label="Play">▶</button>
        <div class="flex-grow-1">
          <div class="fw-bold">Ep. 47 — The art of the graceful deprecation</div>
          <div class="small text-secondary">with Jonah Kim, maintainer of routekit · 41 min</div>
        </div>
      </div>
      <div class="list-group-item py-4 d-flex gap-4 align-items-center">
        <button class="btn btn-outline-primary rounded-circle p-2" aria-label="Play">▶</button>
        <div class="flex-grow-1">
          <div class="fw-bold">Ep. 46 — Design systems that survive reorgs</div>
          <div class="small text-secondary">with Ana Ruiz, Design Director at Formary · 62 min</div>
        </div>
      </div>
      <div class="list-group-item py-4 d-flex gap-4 align-items-center">
        <button class="btn btn-outline-primary rounded-circle p-2" aria-label="Play">▶</button>
        <div class="flex-grow-1">
          <div class="fw-bold">Ep. 45 — Shipping hardware from a garage</div>
          <div class="small text-secondary">with Tom &amp; Ade, founders of Kettle Labs · 48 min</div>
        </div>
      </div>
    </div>
    <div class="text-center mt-4"><a href="#" class="btn btn-outline-secondary">All 48 episodes</a></div>
  </div>
</section>
${block('cta-gradient')}
${block('ftr-newsletter')}`,
    }],
  },
  {
    key: 'documentation',
    name: 'Documentation',
    category: 'Content',
    description: 'Docs site with sidebar nav, code samples and version selector.',
    theme: 'flatly',
    font: 'Inter',
    pages: [{
      name: 'Docs',
      slug: 'index.html',
      title: 'Routekit Docs — Get started',
      html: `<header class="border-bottom bg-body sticky-top">
  <div class="container py-2 d-flex align-items-center justify-content-between">
    <a href="index.html" class="fw-bold text-decoration-none text-body">routekit<span class="text-primary">/docs</span></a>
    <div class="d-flex gap-3 align-items-center small">
      <span class="badge text-bg-light border">v3.2</span>
      <a href="#" class="text-decoration-none text-secondary d-none d-md-inline">Guides</a>
      <a href="#" class="text-decoration-none text-secondary d-none d-md-inline">API</a>
      <a href="#" class="text-decoration-none text-secondary d-none d-md-inline">Changelog</a>
      <a href="#" class="btn btn-sm btn-primary">GitHub</a>
    </div>
  </div>
</header>
<div class="container py-4">
  <div class="row g-4">
    <nav class="col-md-3">
      <div class="small text-uppercase text-secondary fw-semibold mb-2">Introduction</div>
      <div class="list-group list-group-flush small mb-3">
        <a href="#" class="list-group-item list-group-item-action active">Quick start</a>
        <a href="#" class="list-group-item list-group-item-action">Installation</a>
        <a href="#" class="list-group-item list-group-item-action">Project structure</a>
      </div>
      <div class="small text-uppercase text-secondary fw-semibold mb-2">Core concepts</div>
      <div class="list-group list-group-flush small">
        <a href="#" class="list-group-item list-group-item-action">Routes &amp; params</a>
        <a href="#" class="list-group-item list-group-item-action">Loaders</a>
        <a href="#" class="list-group-item list-group-item-action">Error boundaries</a>
        <a href="#" class="list-group-item list-group-item-action">Deployment</a>
      </div>
    </nav>
    <main class="col-md-9" style="max-width: 760px;">
      <h1 class="fw-bold">Quick start</h1>
      <p class="lead text-secondary">Get a routekit app running in under two minutes.</p>
      <h5 class="mt-4">1. Install</h5>
      <pre class="rounded-3 p-3" style="background: #212529; color: #9fe8b4;"><code>npm create routekit@latest my-app
cd my-app &amp;&amp; npm run dev</code></pre>
      <h5 class="mt-4">2. Create a route</h5>
      <pre class="rounded-3 p-3" style="background: #212529; color: #9fe8b4;"><code>// src/routes/about.js
export function load() {
  return { title: 'About us' };
}

export default function Page({ data }) {
  return &lt;h1&gt;{data.title}&lt;/h1&gt;;
}</code></pre>
      <h5 class="mt-4">3. Ship it</h5>
      <p>Deploy the <code>.output</code> folder to any static host or Node server. That's it — routing, code-splitting and prerendering are handled.</p>
      <div class="d-flex justify-content-between mt-4 pt-3 border-top">
        <a href="#" class="btn btn-outline-secondary">← Installation</a>
        <a href="#" class="btn btn-primary">Routes &amp; params →</a>
      </div>
    </main>
  </div>
</div>
${block('ftr-simple')}`,
    }],
  },
];
