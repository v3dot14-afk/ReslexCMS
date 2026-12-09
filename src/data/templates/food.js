// Food & drink — bistro, café, bar, delivery.
import { block, ph } from './helpers.js';

export const TEMPLATES_FOOD = [
  {
    key: 'bistro',
    name: 'Bistro',
    category: 'Food',
    description: 'French bistro with full menu, wine list and reservations.',
    theme: 'cosmo',
    font: 'Libre Baskerville',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Bistro Lumière — menu du soir',
      html: `${block('hdr-minimal')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="text-uppercase small mb-2" style="letter-spacing: .3em;">Est. 1998</div>
    <h1 class="display-4 fw-bold mb-3" style="font-family: Georgia, serif;">Bistro Lumière</h1>
    <p class="lead text-secondary mb-4">Seasonal French cooking, a short wine list and candles that stay lit until close.</p>
    <a href="#menu" class="btn btn-dark btn-lg px-4 me-2">See the menu</a>
    <a href="#reserve" class="btn btn-outline-dark btn-lg px-4">Reserve</a>
  </div>
</section>
<section class="pb-5" id="menu">
  <div class="container" style="max-width: 720px;">
    <h2 class="text-center fw-bold mb-4">Menu du soir</h2>
    <div class="mb-4"><div class="d-flex justify-content-between border-bottom pb-1"><span class="fw-semibold">Soupe à l'oignon</span><span>12</span></div><div class="small text-secondary">Gruyère crouton, thyme broth</div></div>
    <div class="mb-4"><div class="d-flex justify-content-between border-bottom pb-1"><span class="fw-semibold">Duck confit, lentils du Puy</span><span>26</span></div><div class="small text-secondary">Confit leg, green lentils, pickled shallot</div></div>
    <div class="mb-4"><div class="d-flex justify-content-between border-bottom pb-1"><span class="fw-semibold">Sole meunière</span><span>29</span></div><div class="small text-secondary">Brown butter, capers, lemon, parsley</div></div>
    <div class="mb-4"><div class="d-flex justify-content-between border-bottom pb-1"><span class="fw-semibold">Tarte Tatin</span><span>11</span></div><div class="small text-secondary">Salted caramel, crème fraîche</div></div>
    <div class="text-center small text-secondary mt-4">Menu changes weekly · kitchen closes 22:30</div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="reserve">
  <div class="container text-center py-3">
    <h3 class="fw-bold mb-2">Reserve a table</h3>
    <p class="text-secondary">Call <a href="tel:+15550142">+1 555 0142</a> or write to hello@lumiere.example — we answer within the hour.</p>
  </div>
</section>
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'cafe',
    name: 'Café',
    category: 'Food',
    description: 'Cozy café page with menu highlights, hours and gallery.',
    theme: 'litera',
    font: 'Playfair Display',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Fern & Filter — neighborhood café',
      html: `${block('hdr-center')}
<section class="py-5 text-center">
  <div class="container py-4">
    <img src="${ph(200, 200, 'F&F', '#2e7d32', '#a5d6a7')}" class="rounded-circle mb-3" alt="Logo" style="width: 120px;">
    <h1 class="display-5 fw-bold mb-3">Slow coffee, warm bread</h1>
    <p class="lead text-secondary mb-4">A corner café serving single-origin espresso and sourdough baked at 6 a.m. — every single day.</p>
    <div class="small text-secondary">Mon–Fri 7–17 · Sat–Sun 8–16 · Baker Street 12</div>
  </div>
</section>
<section class="pb-5">
  <div class="container">
    <div class="row g-4">
      <div class="col-md-6"><img src="${ph(800, 560, 'Interior', '#8d6e63', '#d7ccc8')}" class="img-fluid rounded-4" alt="Interior"></div>
      <div class="col-md-6"><img src="${ph(800, 560, 'Pastry', '#bc8a5f', '#ffe0b2')}" class="img-fluid rounded-4" alt="Pastry"></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary">
  <div class="container py-3 text-center">
    <h2 class="fw-bold mb-4">Today at the counter</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border"><h5>Flat white</h5><div class="text-secondary small mb-2">Ethiopia Guji, chocolate finish</div><div class="fw-bold">$4.50</div></div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border"><h5>Cardamom bun</h5><div class="text-secondary small mb-2">Laminated dough, pearl sugar</div><div class="fw-bold">$5.00</div></div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border"><h5>Sourdough toastie</h5><div class="text-secondary small mb-2">Aged cheddar, tomato jam</div><div class="fw-bold">$9.50</div></div></div>
    </div>
  </div>
</section>
${block('gallery-masonry')}
${block('testi-3')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'bar',
    name: 'Bar & Nightlife',
    category: 'Food',
    description: 'Cocktail bar with events list, dark mood and reservation CTA.',
    theme: 'darkly',
    font: 'Cormorant',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Velvet Hour — cocktails after dark',
      html: `<section class="min-vh-100 d-flex align-items-center text-white" style="background: radial-gradient(circle at 30% 20%, #4a148c 0%, #121212 60%), #121212;">
  <div class="container py-5">
    <div class="text-uppercase small mb-3" style="letter-spacing: .3em;">Est. 2019 · open till 2am</div>
    <h1 class="display-3 fw-bold mb-3" style="font-family: Georgia, serif;">Velvet Hour</h1>
    <p class="lead mb-4" style="max-width: 560px; opacity: .8;">A dim room, a short menu and bartenders who remember your order. Reservations recommended after 8.</p>
    <div class="d-flex gap-2">
      <a href="#events" class="btn btn-light btn-lg px-4">Tonight's events</a>
      <a href="#book" class="btn btn-outline-light btn-lg px-4">Reserve a table</a>
    </div>
    <div class="row g-4 mt-5 pt-3" style="max-width: 640px;">
      <div class="col-4"><div class="border-top border-secondary pt-2 small text-uppercase opacity-50">Mon–Thu</div><div>17:00 – 00:00</div></div>
      <div class="col-4"><div class="border-top border-secondary pt-2 small text-uppercase opacity-50">Fri–Sat</div><div>16:00 – 02:00</div></div>
      <div class="col-4"><div class="border-top border-secondary pt-2 small text-uppercase opacity-50">Sunday</div><div>16:00 – 23:00</div></div>
    </div>
  </div>
</section>
<section class="py-5 text-white" style="background: #000;" id="events">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">This week</h2>
    <div class="list-group list-group-flush">
      <div class="list-group-item py-4 d-flex justify-content-between align-items-center" style="background: #000; color: #fff; border-color: #333;">
        <div><div class="fw-bold">Vinyl night — soul &amp; funk</div><div class="small" style="opacity: .6;">Thursday · resident DJ Mira</div></div>
        <span class="badge" style="background: #7b1fa2;">Free</span>
      </div>
      <div class="list-group-item py-4 d-flex justify-content-between align-items-center" style="background: #000; color: #fff; border-color: #333;">
        <div><div class="fw-bold">Guest shift: Lila Ortiz (Mexico City)</div><div class="small" style="opacity: .6;">Saturday · seatings 19:00 &amp; 21:30</div></div>
        <span class="badge" style="background: #7b1fa2;">$10</span>
      </div>
      <div class="list-group-item py-4 d-flex justify-content-between align-items-center" style="background: #000; color: #fff; border-color: #333;">
        <div><div class="fw-bold">Sunday aperitivo — half-price spritz</div><div class="small" style="opacity: .6;">Sunday · 16:00–18:00</div></div>
        <span class="badge" style="background: #7b1fa2;">Free</span>
      </div>
    </div>
  </div>
</section>
<section class="py-5 text-white text-center" style="background: #000;" id="book">
  <div class="container py-3">
    <h2 class="fw-bold mb-3">Book a table</h2>
    <p style="opacity: .6;" class="mb-4">Groups over 6: email us at reservations@velvethour.example</p>
    <a href="mailto:reservations@velvethour.example" class="btn btn-light btn-lg px-5">reservations@velvethour.example</a>
  </div>
</section>
${block('ftr-simple')}`,
    }],
  },
  {
    key: 'food-delivery',
    name: 'Food Delivery',
    category: 'Food',
    description: 'Delivery landing with dish carousel, areas list and app CTA.',
    theme: 'brite',
    font: 'DM Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'HotBox — food in 30 minutes',
      html: `<section class="py-5 text-white" style="background: linear-gradient(120deg, #ff6f00, #f44336);">
  <div class="container py-4">
    <div class="row align-items-center g-4">
      <div class="col-lg-6">
        <h1 class="display-5 fw-bold mb-3">Dinner in 30 minutes, guaranteed</h1>
        <p class="lead mb-4" style="opacity: .85;">1,200+ kitchens across the city. Live tracking, no cold food, no surprises.</p>
        <form class="d-flex gap-2" role="search">
          <input type="text" class="form-control form-control-lg" placeholder="Enter your address">
          <button class="btn btn-dark btn-lg px-4" type="submit">Find food</button>
        </form>
        <div class="small mt-3" style="opacity: .8;">Popular: Pizza · Sushi · Burgers · Bowls</div>
      </div>
      <div class="col-lg-6 text-center">
        <img src="${ph(760, 560, 'Burger', '#bf360c', '#ffab91')}" class="img-fluid rounded-4 shadow" alt="Burger">
      </div>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Order again</h2>
    <div class="row g-4">
      <div class="col-6 col-md-3"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(600, 440, 'Sushi', '#00695c', '#80cbc4')}" class="card-img-top" alt="Sushi">
        <div class="card-body"><h6 class="mb-1">Sakura Sushi</h6><div class="small text-secondary">★ 4.8 · 20 min · $$</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(600, 440, 'Tacos', '#ef6c00', '#ffe082')}" class="card-img-top" alt="Tacos">
        <div class="card-body"><h6 class="mb-1">El Patio</h6><div class="small text-secondary">★ 4.7 · 25 min · $</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(600, 440, 'Poke', '#558b2f', '#c5e1a5')}" class="card-img-top" alt="Poke">
        <div class="card-body"><h6 class="mb-1">Green Bowl</h6><div class="small text-secondary">★ 4.9 · 18 min · $$</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(600, 440, 'Pizza', '#d32f2f', '#ffab91')}" class="card-img-top" alt="Pizza">
        <div class="card-body"><h6 class="mb-1">Forno 9</h6><div class="small text-secondary">★ 4.6 · 30 min · $$</div></div>
      </div></div>
    </div>
  </div>
</section>
${block('features-4')}
${block('stats-band')}
${block('cta-app')}
${block('ftr-columns')}`,
    }],
  },
];
