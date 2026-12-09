// Non-profit — charity campaigns.
import { block, ph } from './helpers.js';

export const TEMPLATES_NONPROFIT = [
  {
    key: 'nonprofit',
    name: 'Non-profit',
    category: 'Nonprofit',
    description: 'Charity landing with impact stats, campaigns and donation CTA.',
    theme: 'yeti',
    font: 'Mulish',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Clean Rivers Trust — every child drinks safely',
      html: `${block('hdr-center')}
<section class="py-5">
  <div class="container py-4">
    <div class="row g-5 align-items-center">
      <div class="col-lg-6">
        <span class="badge text-bg-success mb-3 px-3 py-2">92¢ of every dollar goes to programs</span>
        <h1 class="display-5 fw-bold mb-3">4,200 villages. One working well each.</h1>
        <p class="lead text-secondary mb-4">We fund, build and maintain clean-water points in rural Zambia — with local crews, spare parts on site and annual flow tests.</p>
        <a href="#donate" class="btn btn-success btn-lg px-4 me-2">Donate</a>
        <a href="#campaigns" class="btn btn-outline-secondary btn-lg px-4">See campaigns</a>
      </div>
      <div class="col-lg-6"><img src="${ph(880, 600, 'Well project', '#0277bd', '#81d4fa')}" class="img-fluid rounded-4 shadow" alt="Water project"></div>
    </div>
  </div>
</section>
${block('stats-band')}
<section class="py-5 bg-body-tertiary" id="campaigns">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Active campaigns</h2>
    <div class="row g-4">
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(700, 440, 'Choma district', '#00838f', '#80deea')}" class="card-img-top" alt="Choma">
        <div class="card-body">
          <h5>Choma district — 30 wells</h5>
          <div class="progress mb-2" style="height: 8px;"><div class="progress-bar bg-success" style="width: 68%;"></div></div>
          <div class="small text-secondary">$81,600 of $120,000 · closes June 30</div>
        </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(700, 440, 'School taps', '#558b2f', '#c5e1a5')}" class="card-img-top" alt="School taps">
        <div class="card-body">
          <h5>School taps — 12 campuses</h5>
          <div class="progress mb-2" style="height: 8px;"><div class="progress-bar bg-success" style="width: 41%;"></div></div>
          <div class="small text-secondary">$36,900 of $90,000 · closes Aug 15</div>
        </div></div></div>
      <div class="col-md-4"><div class="card h-100 border-0 shadow-sm">
        <img src="${ph(700, 440, 'Repair fund', '#ef6c00', '#ffe0b2')}" class="card-img-top" alt="Repair fund">
        <div class="card-body">
          <h5>Repair fund — keep them flowing</h5>
          <div class="progress mb-2" style="height: 8px;"><div class="progress-bar bg-success" style="width: 84%;"></div></div>
          <div class="small text-secondary">$25,200 of $30,000 · ongoing</div>
        </div></div></div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('cta-split')}
${block('ftr-columns')}`,
    }],
  },
];
