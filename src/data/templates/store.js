// E-commerce — general store, fashion, furniture, coffee, digital, beauty.
import { block, ph } from './helpers.js';

export const TEMPLATES_STORE = [
  {
    key: 'store',
    name: 'Online Store',
    category: 'Store',
    description: 'Product showcase with hero, product grid, testimonials and footer.',
    theme: 'minty',
    font: '',
    pages: [{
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
    }],
  },
  {
    key: 'fashion',
    name: 'Fashion',
    category: 'Store',
    description: 'Apparel storefront with lookbook, size guide CTA and editorial hero.',
    theme: 'united',
    font: 'Montserrat',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'ATELIER NORD — Autumn / Winter',
      html: `${block('hdr-center')}
<section class="pb-4">
  <div class="container">
    <div class="row g-0 rounded-4 overflow-hidden">
      <div class="col-md-6 d-flex align-items-center p-5" style="background: #263238;">
        <div class="text-white">
          <div class="text-uppercase small mb-2" style="letter-spacing: .2em;">Autumn / Winter 2026</div>
          <h1 class="display-5 fw-bold mb-3">Tailored for the long season</h1>
          <p class="text-white-50 mb-4">Wool coats, heavy knits and honest denim — cut in Portugal, made to be worn for years.</p>
          <a href="#shop" class="btn btn-light btn-lg px-4 me-2">Shop the collection</a>
          <a href="#" class="btn btn-outline-light btn-lg px-4">Lookbook</a>
        </div>
      </div>
      <div class="col-md-6">
        <img src="${ph(900, 760, 'AW look', '#37474f', '#90a4ae')}" class="w-100 h-100" alt="Autumn look" style="object-fit: cover;">
      </div>
    </div>
  </div>
</section>
<section class="py-5" id="shop">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-6 col-md-3"><div class="card border-0 shadow-sm h-100">
        <img src="${ph(600, 750, 'Coat', '#263238', '#78909c')}" class="card-img-top" alt="Coat">
        <div class="card-body"><h6>Wool overcoat</h6><div class="fw-bold">$340</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="card border-0 shadow-sm h-100">
        <img src="${ph(600, 750, 'Knit', '#8d6e63', '#d7ccc8')}" class="card-img-top" alt="Knit">
        <div class="card-body"><h6>Ribbed knit</h6><div class="fw-bold">$120</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="card border-0 shadow-sm h-100">
        <img src="${ph(600, 750, 'Denim', '#1565c0', '#64b5f6')}" class="card-img-top" alt="Denim">
        <div class="card-body"><h6>Selvedge denim</h6><div class="fw-bold">$160</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="card border-0 shadow-sm h-100">
        <img src="${ph(600, 750, 'Boots', '#4e342e', '#a1887f')}" class="card-img-top" alt="Boots">
        <div class="card-body"><h6>Leather boots</h6><div class="fw-bold">$280</div></div>
      </div></div>
    </div>
  </div>
</section>
${block('gallery-masonry')}
${block('cta-split')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'furniture',
    name: 'Furniture',
    category: 'Store',
    description: 'Home furniture store with room collections and delivery promise.',
    theme: 'sandstone',
    font: 'Work Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Oakhaus — Furniture for slow living',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5">
  <div class="container py-4 text-center">
    <div class="mx-auto" style="max-width: 720px;">
      <h1 class="display-5 fw-bold mb-3">Furniture you'll hand down</h1>
      <p class="lead text-secondary mb-4">Solid oak, natural linens and joinery that doesn't need screws. Free delivery over $999.</p>
      <a href="#rooms" class="btn btn-dark btn-lg px-4">Browse rooms</a>
    </div>
  </div>
</section>
<section class="pb-5" id="rooms">
  <div class="container">
    <div class="row g-4">
      <div class="col-md-4"><div class="position-relative rounded-4 overflow-hidden">
        <img src="${ph(700, 520, 'Living room', '#8d6e63', '#d7ccc8')}" class="w-100" alt="Living room">
        <a href="#" class="btn btn-light position-absolute bottom-0 start-0 m-3">Living room</a>
      </div></div>
      <div class="col-md-4"><div class="position-relative rounded-4 overflow-hidden">
        <img src="${ph(700, 520, 'Bedroom', '#5d4037', '#bcaaa4')}" class="w-100" alt="Bedroom">
        <a href="#" class="btn btn-light position-absolute bottom-0 start-0 m-3">Bedroom</a>
      </div></div>
      <div class="col-md-4"><div class="position-relative rounded-4 overflow-hidden">
        <img src="${ph(700, 520, 'Workspace', '#4e342e', '#8d6e63')}" class="w-100" alt="Workspace">
        <a href="#" class="btn btn-light position-absolute bottom-0 start-0 m-3">Workspace</a>
      </div></div>
    </div>
  </div>
</section>
${block('features-list')}
${block('stats-band')}
${block('testi-3')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'coffee-roaster',
    name: 'Coffee Roaster',
    category: 'Store',
    description: 'Specialty coffee roastery with subscriptions, brew guide and origins.',
    theme: 'journal',
    font: 'Bitter',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Ember & Bean — Roasted Tuesdays',
      html: `${block('hdr-minimal')}
<section class="py-5 text-white" style="background: linear-gradient(120deg, #3e2723, #6d4c41);">
  <div class="container py-5 text-center">
    <div class="mx-auto" style="max-width: 680px;">
      <div class="text-uppercase small mb-2" style="letter-spacing: .25em;">Roasted every Tuesday</div>
      <h1 class="display-4 fw-bold mb-3">Coffee that tastes like the farm</h1>
      <p class="lead text-white-50 mb-4">Single origins shipped within 48 hours of roast. Subscriptions from $14/month.</p>
      <a href="#shop" class="btn btn-warning btn-lg px-5 me-2">Shop beans</a>
      <a href="#sub" class="btn btn-outline-light btn-lg px-4">Subscribe</a>
    </div>
  </div>
</section>
<section class="py-5" id="shop">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">This week's roasts</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4 text-center">
        <img src="${ph(400, 400, 'Yirgacheffe', '#8d6e63', '#ffcc80')}" class="rounded-circle mb-3" alt="Bag" style="width: 140px;">
        <h5>Yirgacheffe</h5><div class="text-secondary small mb-2">Jasmine · bergamot · honey</div><div class="fw-bold mb-2">$19 / 250g</div>
        <button class="btn btn-dark w-100">Add to cart</button>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4 text-center">
        <img src="${ph(400, 400, 'Huila', '#4e342e', '#a1887f')}" class="rounded-circle mb-3" alt="Bag" style="width: 140px;">
        <h5>Huila</h5><div class="text-secondary small mb-2">Caramel · red apple · cocoa</div><div class="fw-bold mb-2">$17 / 250g</div>
        <button class="btn btn-dark w-100">Add to cart</button>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4 text-center">
        <img src="${ph(400, 400, 'Night shift', '#212121', '#8d6e63')}" class="rounded-circle mb-3" alt="Bag" style="width: 140px;">
        <h5>Night Shift blend</h5><div class="text-secondary small mb-2">Dark chocolate · walnut</div><div class="fw-bold mb-2">$15 / 250g</div>
        <button class="btn btn-dark w-100">Add to cart</button>
      </div></div></div>
    </div>
  </div>
</section>
${block('about-split')}
${block('faq-accordion')}
${block('ftr-newsletter')}`,
    }],
  },
  {
    key: 'digital-goods',
    name: 'Digital Products',
    category: 'Store',
    description: 'Sell templates, presets and downloads with license tiers.',
    theme: 'solar',
    font: 'Inter',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Pixelpantry — Templates &amp; assets for makers',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="mx-auto" style="max-width: 720px;">
      <span class="badge text-bg-warning mb-3 px-3 py-2">Bundle · save 40%</span>
      <h1 class="display-5 fw-bold mb-3">Skip the blank canvas</h1>
      <p class="lead text-secondary mb-4">142 templates, 600 icons and 30 UI kits — one download, unlimited projects.</p>
      <a href="#products" class="btn btn-primary btn-lg px-4 me-2">Browse products</a>
      <a href="#" class="btn btn-outline-secondary btn-lg px-4">Get the bundle</a>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="products">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(800, 500, 'Landing kit', '#009688', '#26a69a')}" class="card-img-top" alt="Landing kit">
        <div class="card-body"><h5>SaaS Landing Kit</h5><p class="text-secondary small">42 Figma frames + HTML export.</p>
          <div class="d-flex justify-content-between align-items-center"><span class="fw-bold">$49</span><button class="btn btn-sm btn-primary">Buy</button></div>
        </div>
      </div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(800, 500, 'Icon pack', '#5c6bc0', '#7986cb')}" class="card-img-top" alt="Icon pack">
        <div class="card-body"><h5>Line Icons Pro</h5><p class="text-secondary small">900 icons, SVG + icon font.</p>
          <div class="d-flex justify-content-between align-items-center"><span class="fw-bold">$29</span><button class="btn btn-sm btn-primary">Buy</button></div>
        </div>
      </div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(800, 500, 'Email set', '#ef6c00', '#ffb74d')}" class="card-img-top" alt="Email set">
        <div class="card-body"><h5>Email Template Pack</h5><p class="text-secondary small">28 responsive transactional emails.</p>
          <div class="d-flex justify-content-between align-items-center"><span class="fw-bold">$35</span><button class="btn btn-sm btn-primary">Buy</button></div>
        </div>
      </div></div>
    </div>
  </div>
</section>
${block('features-3')}
${block('testi-3')}
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'beauty',
    name: 'Beauty & Cosmetics',
    category: 'Store',
    description: 'Skincare shop with ingredients story, routines and reviews.',
    theme: 'pulse',
    font: 'Playfair Display',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Dewpoint — Skin, simplified',
      html: `${block('hdr-center')}
<section class="py-5">
  <div class="container py-4">
    <div class="row align-items-center g-5">
      <div class="col-lg-6">
        <span class="badge text-bg-light border mb-3 px-3 py-2">Dermatologist tested</span>
        <h1 class="display-5 fw-bold mb-3">Three steps. Zero guesswork.</h1>
        <p class="lead text-secondary mb-4">Clean formulas with concentrations you can actually see on the label. Vegan, cruelty-free, fragrance-optional.</p>
        <a href="#routine" class="btn btn-dark btn-lg px-4 me-2">Build your routine</a>
        <a href="#" class="btn btn-outline-secondary btn-lg px-4">Ingredients A–Z</a>
      </div>
      <div class="col-lg-6"><img src="${ph(880, 640, 'Serum', '#ec407a', '#f8bbd0')}" class="img-fluid rounded-4" alt="Serum"></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="routine">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">The routine</h2>
    <div class="row g-4 text-center">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <div class="fs-1 mb-2">1</div><h5>Cleanse</h5><p class="text-secondary">Gel wash that respects your barrier.</p><div class="fw-bold">$18</div>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <div class="fs-1 mb-2">2</div><h5>Treat</h5><p class="text-secondary">5% niacinamide, every other night.</p><div class="fw-bold">$26</div>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><div class="card-body p-4">
        <div class="fs-1 mb-2">3</div><h5>Seal</h5><p class="text-secondary">Ceramide cream, morning and night.</p><div class="fw-bold">$32</div>
      </div></div></div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('faq-accordion')}
${block('cta-gradient')}
${block('ftr-newsletter')}`,
    }],
  },
];
