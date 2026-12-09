// Starter templates for the New Design dialog.
import { BLOCKS } from './blocks.js';
import { COMPONENTS, ph } from './components.js';

const block = (key) => BLOCKS.find((b) => b.key === key)?.html || '';
const comp = (key) => COMPONENTS.find((c) => c.key === key)?.html || '';

function blankPage() {
  return `<div class="container py-5">
    <h1>Hello world</h1>
    <p>Start dragging components from the left panel.</p>
  </div>`;
}

export const TEMPLATES = [
  {
    key: 'blank',
    name: 'Blank',
    category: 'Basics',
    description: 'An empty page with a container. Start from scratch.',
    theme: 'flatly',
    font: '',
    pages: [{ name: 'Home', slug: 'index.html', title: 'Home', html: blankPage() }],
  },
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
    key: 'portfolio',
    name: 'Portfolio',
    category: 'Personal',
    description: 'Creative portfolio with work grid, about section and contact.',
    theme: 'litera',
    font: '',
    pages: [
      {
        name: 'Home',
        slug: 'index.html',
        title: 'J. Doe — Product Designer',
        html: block('page-portfolio'),
      },
    ],
  },
  {
    key: 'store',
    name: 'Online Store',
    category: 'Business',
    description: 'Product showcase with hero, product grid, testimonials and footer.',
    theme: 'minty',
    font: '',
    pages: [
      {
        name: 'Home',
        slug: 'index.html',
        title: 'Shop — Beautiful goods',
        html: `${block('hdr-minimal')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="mx-auto" style="max-width: 720px;">
      <span class="badge text-bg-success mb-3 px-3 py-2">Free shipping over $50</span>
      <h1 class="display-5 fw-bold mb-3">Goods made to last a lifetime</h1>
      <p class="lead text-secondary mb-4">Small-batch homeware, ceramics and textiles from independent makers.</p>
      <a href="#products" class="btn btn-success btn-lg px-4">Shop the collection</a>
    </div>
  </div>
</section>
<section class="py-5" id="products">
  <div class="container py-3">
    <div class="d-flex justify-content-between align-items-end mb-4">
      <h2 class="fw-bold mb-0">New arrivals</h2>
      <a href="#" class="btn btn-sm btn-outline-secondary">View all</a>
    </div>
    <div class="row g-4">
      <div class="col-6 col-md-3">
        <div class="card h-100 border-0 shadow-sm">
          <img src="${ph(600, 600, 'Vase', '#22c55e', '#0ea5e9')}" class="card-img-top" alt="Vase">
          <div class="card-body">
            <h6 class="card-title mb-1">Ceramic vase</h6>
            <div class="text-secondary small mb-2">Matte stone finish</div>
            <div class="fw-bold">$38</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="card h-100 border-0 shadow-sm">
          <img src="${ph(600, 600, 'Blanket', '#f59e0b', '#ef4444')}" class="card-img-top" alt="Blanket">
          <div class="card-body">
            <h6 class="card-title mb-1">Wool throw</h6>
            <div class="text-secondary small mb-2">Handwoven, 130×170 cm</div>
            <div class="fw-bold">$96</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="card h-100 border-0 shadow-sm">
          <img src="${ph(600, 600, 'Mug set', '#8b5cf6', '#ec4899')}" class="card-img-top" alt="Mug set">
          <div class="card-body">
            <h6 class="card-title mb-1">Mug set of 2</h6>
            <div class="text-secondary small mb-2">Speckled clay</div>
            <div class="fw-bold">$44</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="card h-100 border-0 shadow-sm">
          <img src="${ph(600, 600, 'Basket', '#06b6d4', '#3b82f6')}" class="card-img-top" alt="Basket">
          <div class="card-body">
            <h6 class="card-title mb-1">Storage basket</h6>
            <div class="text-secondary small mb-2">Seagrass, large</div>
            <div class="fw-bold">$52</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
${block('testi-feature')}
${block('cta-gradient')}
${block('ftr-columns')}`,
      },
    ],
  },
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
];

export function templateByKey(key) {
  return TEMPLATES.find((t) => t.key === key) || TEMPLATES[0];
}
