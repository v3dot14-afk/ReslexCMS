// Travel — agencies, adventure tours, city guides, hotels.
import { block, ph } from './helpers.js';

export const TEMPLATES_TRAVEL = [
  {
    key: 'travel',
    name: 'Travel Agency',
    category: 'Travel',
    description: 'Agency hero with destination grid, packages and testimonials.',
    theme: 'sketchy',
    font: 'Caveat',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Wanderwell — Travel Agency',
      html: `${block('hdr-minimal')}
<section class="py-5">
  <div class="container py-4 text-center">
    <div class="mx-auto" style="max-width: 720px;">
      <h1 class="display-4 fw-bold mb-3">Where to next?</h1>
      <p class="lead text-secondary mb-4">Small-group journeys designed by people who actually go there. No coach buses, no 6 a.m. starts.</p>
      <div class="d-flex gap-2 justify-content-center">
        <input class="form-control form-control-lg" style="max-width: 380px;" placeholder="Try “Iceland”, “ryokan”, “Patagonia”">
        <button class="btn btn-primary btn-lg px-4">Search</button>
      </div>
    </div>
  </div>
</section>
<section class="pb-5">
  <div class="container">
    <div class="row g-4">
      <div class="col-md-4"><div class="card border-0 shadow-sm h-100"><img src="${ph(700, 460, 'Kyoto', '#ad1457', '#f8bbd0')}" class="card-img-top" alt="Kyoto">
        <div class="card-body"><h5>Kyoto in spring</h5><div class="text-secondary small">7 days · from $2,100</div></div></div></div>
      <div class="col-md-4"><div class="card border-0 shadow-sm h-100"><img src="${ph(700, 460, 'Patagonia', '#2e7d32', '#a5d6a7')}" class="card-img-top" alt="Patagonia">
        <div class="card-body"><h5>Patagonia trek</h5><div class="text-secondary small">10 days · from $3,400</div></div></div></div>
      <div class="col-md-4"><div class="card border-0 shadow-sm h-100"><img src="${ph(700, 460, 'Lisbon', '#ef6c00', '#ffe0b2')}" class="card-img-top" alt="Lisbon">
        <div class="card-body"><h5>Lisbon food weekender</h5><div class="text-secondary small">4 days · from $980</div></div></div></div>
    </div>
  </div>
</section>
${block('destinations')}
${block('testi-3')}
${block('cta-gradient')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'adventure',
    name: 'Adventure Tours',
    category: 'Travel',
    description: 'High-energy tour operator with difficulty ratings and trip facts.',
    theme: 'superhero',
    font: 'Exo 2',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Ridgeline — Tours that bite back',
      html: `<section class="py-5 text-white" style="background: linear-gradient(135deg, #1b5e20, #263238);">
  <div class="container py-5 text-center">
    <div class="mx-auto" style="max-width: 680px;">
      <span class="badge mb-3 px-3 py-2" style="background: #ff6f00;">Season open · Apr–Oct</span>
      <h1 class="display-4 fw-bold mb-3">Earn the view</h1>
      <p class="lead mb-4" style="color: rgba(255,255,255,.7);">Guided alpine crossings, volcano descents and multi-day river trips — for people who pack light and wake early.</p>
      <a href="#trips" class="btn btn-lg px-5 me-2" style="background: #ff6f00; color: #fff;">Find a trip</a>
      <a href="#" class="btn btn-outline-light btn-lg px-4">Safety &amp; guides</a>
    </div>
  </div>
</section>
<section class="py-5" id="trips">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Departures</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(700, 440, 'Via ferrata', '#37474f', '#90a4ae')}" class="card-img-top" alt="Via ferrata">
        <div class="card-body">
          <div class="d-flex gap-2 mb-2"><span class="badge" style="background: #ff6f00;">Hard</span><span class="badge text-bg-secondary">4 days</span></div>
          <h5>Dolomites via ferrata</h5>
          <div class="text-secondary small">Jun 12 · 8 spots left · $1,650</div>
        </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(700, 440, 'Rafting', '#01579b', '#81d4fa')}" class="card-img-top" alt="Rafting">
        <div class="card-body">
          <div class="d-flex gap-2 mb-2"><span class="badge" style="background: #ff6f00;">Medium</span><span class="badge text-bg-secondary">2 days</span></div>
          <h5>Whitewater weekend</h5>
          <div class="text-secondary small">May 30 · 12 spots · $640</div>
        </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(700, 440, 'Volcano', '#b71c1c', '#ef9a9a')}" class="card-img-top" alt="Volcano">
        <div class="card-body">
          <div class="d-flex gap-2 mb-2"><span class="badge" style="background: #ff6f00;">Hard</span><span class="badge text-bg-secondary">6 days</span></div>
          <h5>Volcano circuit</h5>
          <div class="text-secondary small">Jul 03 · 6 spots · $2,900</div>
        </div></div></div>
    </div>
  </div>
</section>
${block('stats-band')}
${block('features-3')}
${block('faq-accordion')}
${block('cta-split')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'city-guide',
    name: 'City Guide',
    category: 'Travel',
    description: 'Destination guide with editorial picks, map CTA and event rail.',
    theme: 'yeti',
    font: 'Nunito',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: '48 Hours in Porto',
      html: `<section class="py-5">
  <div class="container py-4">
    <div class="text-uppercase small text-primary fw-bold mb-2">City guide · Issue 12</div>
    <div class="row g-4 align-items-center">
      <div class="col-lg-7">
        <h1 class="display-5 fw-bold mb-3">48 hours in Porto, done properly</h1>
        <p class="lead text-secondary">Where to drink the good port, which bridge is worth the walk, and the sardine toast you'll dream about later.</p>
        <a href="#picks" class="btn btn-primary btn-lg px-4">Read the guide</a>
      </div>
      <div class="col-lg-5"><img src="${ph(880, 600, 'Porto', '#0277bd', '#81d4fa')}" class="img-fluid rounded-4 shadow" alt="Porto"></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="picks">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Editor's picks</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <div class="small text-uppercase text-primary fw-bold mb-1">Eat</div>
        <h5>Casa Guedes</h5><p class="text-secondary small mb-0">The pork sandwich queue is worth it. Go before 13:00.</p>
      </div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <div class="small text-uppercase text-primary fw-bold mb-1">Drink</div>
        <h5>Cellar Bar</h5><p class="text-secondary small mb-0">Vaulted room, natural wine list, no sign on the door.</p>
      </div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <div class="small text-uppercase text-primary fw-bold mb-1">Do</div>
        <h5>Douro by train</h5><p class="text-secondary small mb-0">One hour to Peso da Régua, vineyards at every stop.</p>
      </div></div>
    </div>
  </div>
</section>
${block('gallery-masonry')}
${block('destinations')}
${block('ftr-newsletter')}`,
    }],
  },
  {
    key: 'hotel',
    name: 'Hotel',
    category: 'Travel',
    description: 'Boutique hotel with rooms, amenities, gallery and booking form.',
    theme: 'cerulean',
    font: 'Lora',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Hotel Meridian — sea view, slow mornings',
      html: `<section class="text-white d-flex align-items-center" style="min-height: 460px; background: linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,.35)), linear-gradient(120deg, #00695c, #4dd0e1);">
  <div class="container py-5">
    <div class="mx-auto text-center" style="max-width: 640px;">
      <div class="text-uppercase small mb-2" style="letter-spacing: .3em;">Boutique · 24 rooms</div>
      <h1 class="display-4 fw-bold mb-3">Hotel Meridian</h1>
      <p class="lead mb-4">White linen, a terrace above the water and breakfast until noon. Check-in from 15:00.</p>
      <a href="#book" class="btn btn-light btn-lg px-5">Check availability</a>
    </div>
  </div>
</section>
<section class="py-5" id="book">
  <div class="container py-3">
    <div class="card border shadow-sm">
      <div class="card-body">
        <div class="row g-3 align-items-end">
          <div class="col-md-3"><label class="form-label small fw-semibold">Arrive</label><input type="date" class="form-control"></div>
          <div class="col-md-3"><label class="form-label small fw-semibold">Depart</label><input type="date" class="form-control"></div>
          <div class="col-md-3"><label class="form-label small fw-semibold">Guests</label><select class="form-select"><option>2 adults</option><option>1 adult</option><option>2 adults, 1 child</option></select></div>
          <div class="col-md-3"><button class="btn btn-primary w-100">Search rooms</button></div>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="pb-5">
  <div class="container">
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><img src="${ph(700, 460, 'Sea room', '#00838f', '#80deea')}" class="card-img-top" alt="Room">
        <div class="card-body"><h5>Sea-view double</h5><div class="text-secondary small">Balcony · king bed · from €180</div></div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><img src="${ph(700, 460, 'Suite', '#00695c', '#a5d6a7')}" class="card-img-top" alt="Suite">
        <div class="card-body"><h5>Terrace suite</h5><div class="text-secondary small">Sofa · outdoor tub · from €290</div></div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm"><img src="${ph(700, 460, 'Garden room', '#33691e', '#c5e1a5')}" class="card-img-top" alt="Garden room">
        <div class="card-body"><h5>Garden room</h5><div class="text-secondary small">Ground floor · from €150</div></div></div></div>
    </div>
  </div>
</section>
${block('gallery-masonry')}
${block('testi-3')}
${block('faq-accordion')}
${block('ftr-columns')}`,
    }],
  },
];
