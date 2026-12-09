// Health & wellness — fitness, yoga, medical, wellness.
import { block, ph } from './helpers.js';

export const TEMPLATES_HEALTH = [
  {
    key: 'fitness',
    name: 'Fitness',
    category: 'Health',
    description: 'Gym landing with class schedule, trainer stats and membership plans.',
    theme: 'cyborg',
    font: 'Oswald',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'FORGE — Train with intent',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5 text-white" style="background: linear-gradient(120deg, #212121, #616161);">
  <div class="container py-5">
    <div class="row align-items-center g-4">
      <div class="col-lg-7">
        <div class="text-uppercase small mb-2" style="letter-spacing: .3em;">24/7 access · 3 locations</div>
        <h1 class="display-4 fw-bold mb-3">Strength is a practice</h1>
        <p class="lead mb-4" style="color: rgba(255,255,255,.75);">Coached barbell work, conditioning and mobility — capped classes, real attention, zero queueing for racks.</p>
        <a href="#plans" class="btn btn-lg px-5" style="background: #d50000; color: #fff;">Start 7-day trial</a>
      </div>
      <div class="col-lg-5"><img src="${ph(760, 560, 'Lifting', '#424242', '#d50000')}" class="img-fluid rounded-4" alt="Training"></div>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">This week's classes</h2>
    <div class="table-responsive">
      <table class="table table-hover align-middle mb-0">
        <thead><tr><th>Class</th><th>Mon</th><th>Wed</th><th>Fri</th><th></th></tr></thead>
        <tbody>
          <tr><td class="fw-semibold">Barbell basics</td><td>06:30</td><td>06:30</td><td>—</td><td><button class="btn btn-sm btn-outline-dark">Book</button></td></tr>
          <tr><td class="fw-semibold">Engine (conditioning)</td><td>12:15</td><td>—</td><td>12:15</td><td><button class="btn btn-sm btn-outline-dark">Book</button></td></tr>
          <tr><td class="fw-semibold">Mobility hour</td><td>—</td><td>19:00</td><td>19:00</td><td><button class="btn btn-sm btn-outline-dark">Book</button></td></tr>
          <tr><td class="fw-semibold">Heavy day (scaled)</td><td>18:00</td><td>18:00</td><td>—</td><td><button class="btn btn-sm btn-outline-dark">Book</button></td></tr>
        </tbody>
      </table>
    </div>
  </div>
</section>
${block('stats-band')}
${block('team-4')}
${block('pricing-3')}
${block('cta-split')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'yoga',
    name: 'Yoga Studio',
    category: 'Health',
    description: 'Calm studio site with class levels, teachers and intro offer.',
    theme: 'lumen',
    font: 'Quicksand',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Stillpoint Yoga — breathe first',
      html: `${block('hdr-center')}
<section class="py-5">
  <div class="container py-4 text-center">
    <div class="mx-auto" style="max-width: 640px;">
      <div class="text-uppercase small mb-2" style="letter-spacing: .3em; color: #8d6e63;">Two weeks for $29</div>
      <h1 class="display-5 fw-bold mb-3">Come as you are. Leave lighter.</h1>
      <p class="lead text-secondary mb-4">Vinyasa, yin and restorative classes in a daylight studio. Mats and tea — always.</p>
      <a href="#classes" class="btn btn-lg px-4" style="background: #8d6e63; color: #fff;">View schedule</a>
    </div>
  </div>
</section>
<section class="pb-5">
  <div class="container">
    <div class="row g-4">
      <div class="col-md-6"><img src="${ph(880, 600, 'Studio', '#a1887f', '#d7ccc8')}" class="img-fluid rounded-4" alt="Studio"></div>
      <div class="col-md-6 d-flex align-items-center">
        <div>
          <h2 class="fw-bold mb-3">Practice at your pace</h2>
          <p class="text-secondary">Every class has three options: grounded, steady and full expression. Teachers cue all of them — nobody gets left behind, nobody gets held back.</p>
          <ul class="list-unstyled">
            <li class="py-2 border-bottom">Small rooms, capped at 18</li>
            <li class="py-2 border-bottom">First class includes a tea &amp; chat</li>
            <li class="py-2 border-bottom">Cancellation up to 2 hours before</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="classes">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">Levels, not judgments</h2>
    <div class="row g-4 text-center">
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border"><h5>Grounded</h5><p class="text-secondary small mb-0">Slow pace, props everywhere, perfect after travel or a long desk day.</p></div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border"><h5>Steady</h5><p class="text-secondary small mb-0">Our signature flow — warm, rhythmic, one breath per movement.</p></div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border"><h5>Full expression</h5><p class="text-secondary small mb-0">Arm balances and inversions explored, with options for everything.</p></div></div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('cta-gradient')}
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'clinic',
    name: 'Medical Clinic',
    category: 'Health',
    description: 'Clinic page with services, doctors, hours and appointment booking.',
    theme: 'spacelab',
    font: 'Inter',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Northside Family Clinic — same-week appointments',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5 text-white" style="background: linear-gradient(120deg, #0277bd, #29b6f6);">
  <div class="container py-4">
    <div class="row align-items-center g-4">
      <div class="col-lg-7">
        <span class="badge bg-white text-primary mb-3 px-3 py-2">Accepting new patients</span>
        <h1 class="display-5 fw-bold mb-3">Family care, same week</h1>
        <p class="lead mb-4" style="color: rgba(255,255,255,.85);">General practice, pediatrics and preventive checkups — evenings until 19:00, Saturdays until 14:00.</p>
        <a href="#book" class="btn btn-light btn-lg px-4 me-2">Book an appointment</a>
        <a href="tel:+15550170" class="btn btn-outline-light btn-lg px-4">+1 555 0170</a>
      </div>
      <div class="col-lg-5"><img src="${ph(760, 520, 'Clinic', '#0288d1', '#b3e5fc')}" class="img-fluid rounded-4" alt="Clinic"></div>
    </div>
  </div>
</section>
<section class="py-5">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">🩺</div><h5>General practice</h5>
        <p class="text-secondary small">Same-week visits for adults, chronic care reviews and referrals.</p>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">🧸</div><h5>Pediatrics</h5>
        <p class="text-secondary small">Well-child visits, vaccines and school forms — gentle, unhurried.</p>
      </div></div></div>
      <div class="col-md-4"><div class="card h-100 border shadow-sm"><div class="card-body p-4">
        <div class="fs-3 text-primary mb-2">🧪</div><h5>Preventive lab</h5>
        <p class="text-secondary small">On-site bloods and ECG; results in your portal within 24 hours.</p>
      </div></div></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="book">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-6">
        <h3 class="fw-bold">Book an appointment</h3>
        <p class="text-secondary">Leave your details and we'll call back within one working day. Emergencies: call the office directly.</p>
        <div class="card border"><div class="card-body">
          <div class="mb-2"><label class="form-label small">Full name</label><input class="form-control" placeholder="Jane Doe"></div>
          <div class="mb-2"><label class="form-label small">Phone</label><input class="form-control" placeholder="+1 555 0100"></div>
          <div class="mb-3"><label class="form-label small">Reason for visit</label><select class="form-select"><option>General check-up</option><option>Child visit</option><option>Follow-up</option></select></div>
          <button class="btn btn-primary w-100">Request appointment</button>
        </div></div>
      </div>
      <div class="col-md-6">
        <h3 class="fw-bold">Opening hours</h3>
        <div class="list-group">
          <div class="list-group-item d-flex justify-content-between"><span>Mon – Thu</span><span class="fw-semibold">08:00 – 19:00</span></div>
          <div class="list-group-item d-flex justify-content-between"><span>Friday</span><span class="fw-semibold">08:00 – 17:00</span></div>
          <div class="list-group-item d-flex justify-content-between"><span>Saturday</span><span class="fw-semibold">09:00 – 14:00</span></div>
          <div class="list-group-item d-flex justify-content-between"><span>Sunday</span><span class="text-secondary">Closed</span></div>
        </div>
      </div>
    </div>
  </div>
</section>
${block('ftr-columns')}`,
    }],
  },
  {
    key: 'wellness',
    name: 'Wellness',
    category: 'Health',
    description: 'Spa & wellness retreat with treatments, packages and gift cards.',
    theme: 'materia',
    font: 'Nunito Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Still Waters — spa & wellness',
      html: `${block('hdr-center')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="mx-auto" style="max-width: 660px;">
      <div class="text-uppercase small mb-2" style="letter-spacing: .3em; color: #00695c;">Spa · Sauna · Treatments</div>
      <h1 class="display-5 fw-bold mb-3">An afternoon that undoes the week</h1>
      <p class="lead text-secondary mb-4">Thermal pools, 60-minute massages and a quiet room with tea that never runs out.</p>
      <a href="#treatments" class="btn btn-lg px-5 me-2" style="background: #00695c; color: #fff;">See treatments</a>
      <a href="#" class="btn btn-outline-secondary btn-lg px-4">Gift cards</a>
    </div>
  </div>
</section>
<section class="pb-5">
  <div class="container">
    <img src="${ph(1400, 520, 'Spa', '#4db6ac', '#b2dfdb')}" class="img-fluid rounded-4" alt="Spa">
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="treatments">
  <div class="container py-3">
    <h2 class="fw-bold mb-4 text-center">Treatments</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <div class="d-flex justify-content-between"><h5>Deep tissue</h5><span class="fw-bold">€95</span></div>
        <p class="text-secondary small">75 minutes · focus on shoulders and lower back.</p>
      </div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <div class="d-flex justify-content-between"><h5>Thermal circuit</h5><span class="fw-bold">€45</span></div>
        <p class="text-secondary small">Sauna, steam, cold plunge — 3 hours of access.</p>
      </div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <div class="d-flex justify-content-between"><h5>Half-day escape</h5><span class="fw-bold">€160</span></div>
        <p class="text-secondary small">Circuit + 60-min massage + lunch in the garden room.</p>
      </div></div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('faq-accordion')}
${block('cta-split')}
${block('ftr-columns')}`,
    }],
  },
];
