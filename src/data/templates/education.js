// Education — online courses and schools.
import { block, ph } from './helpers.js';

export const TEMPLATES_EDUCATION = [
  {
    key: 'course',
    name: 'Online Course',
    category: 'Education',
    description: 'Course landing with curriculum, instructor bio and enrollment tiers.',
    theme: 'united',
    font: 'Open Sans',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Learn in Public — a writing course',
      html: `${block('hdr-sticky-scroll')}
<section class="py-5">
  <div class="container py-4">
    <div class="row g-5 align-items-center">
      <div class="col-lg-7">
        <span class="badge text-bg-primary mb-3 px-3 py-2">Next cohort · March 2</span>
        <h1 class="display-5 fw-bold mb-3">Write like you think, publish like you mean it</h1>
        <p class="lead text-secondary mb-4">Six weeks of structured practice, personal feedback on every piece, and a cohort that actually reads your drafts.</p>
        <ul class="list-unstyled mb-4">
          <li class="py-1">✓ 12 lessons · 4 live workshops</li>
          <li class="py-1">✓ Editor feedback within 48 hours</li>
          <li class="py-1">✓ Lifetime access to the material</li>
        </ul>
        <a href="#enroll" class="btn btn-primary btn-lg px-4 me-2">Enroll — $390</a>
        <a href="#curriculum" class="btn btn-outline-secondary btn-lg px-4">Preview curriculum</a>
      </div>
      <div class="col-lg-5"><img src="${ph(760, 560, 'Workshop', '#303f9f', '#9fa8da')}" class="img-fluid rounded-4 shadow" alt="Workshop"></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="curriculum">
  <div class="container py-3">
    <h2 class="fw-bold mb-4">Curriculum</h2>
    <div class="list-group">
      <div class="list-group-item py-3 d-flex justify-content-between"><span>1 · Finding the sentence only you can write</span><span class="text-secondary">Week 1</span></div>
      <div class="list-group-item py-3 d-flex justify-content-between"><span>2 · Structure that carries a reader</span><span class="text-secondary">Week 2</span></div>
      <div class="list-group-item py-3 d-flex justify-content-between"><span>3 · Editing your own work without mercy</span><span class="text-secondary">Week 3</span></div>
      <div class="list-group-item py-3 d-flex justify-content-between"><span>4 · Publishing, distribution and feedback loops</span><span class="text-secondary">Week 4</span></div>
      <div class="list-group-item py-3 d-flex justify-content-between"><span>5 · The personal essay as a long game</span><span class="text-secondary">Week 5</span></div>
      <div class="list-group-item py-3 d-flex justify-content-between"><span>6 · Shipping the final piece</span><span class="text-secondary">Week 6</span></div>
    </div>
  </div>
</section>
${block('testi-3')}
${block('pricing-3')}
${block('faq-accordion')}
${block('ftr-newsletter')}`,
    }],
  },
  {
    key: 'school',
    name: 'School',
    category: 'Education',
    description: 'School site with programs, campus gallery and admission steps.',
    theme: 'readable',
    font: 'Source Sans 3',
    pages: [{
      name: 'Home',
      slug: 'index.html',
      title: 'Brightpath Academy — learn by doing',
      html: `${block('hdr-minimal')}
<section class="py-5 text-center">
  <div class="container py-4">
    <div class="mx-auto" style="max-width: 680px;">
      <div class="text-uppercase small text-primary fw-bold mb-2">Ages 6–14 · admissions open</div>
      <h1 class="display-5 fw-bold mb-3">School where curiosity runs the timetable</h1>
      <p class="lead text-secondary mb-4">Project-based learning, small classes and teachers who answer “why?” seriously.</p>
      <a href="#admissions" class="btn btn-primary btn-lg px-4 me-2">Admissions</a>
      <a href="#programs" class="btn btn-outline-secondary btn-lg px-4">Book a tour</a>
    </div>
  </div>
</section>
<section class="pb-5">
  <div class="container">
    <div class="row g-4">
      <div class="col-md-6"><img src="${ph(880, 560, 'Classroom', '#1565c0', '#90caf9')}" class="img-fluid rounded-4" alt="Classroom"></div>
      <div class="col-md-6"><img src="${ph(880, 560, 'Science lab', '#2e7d32', '#a5d6a7')}" class="img-fluid rounded-4" alt="Science lab"></div>
    </div>
  </div>
</section>
<section class="py-5 bg-body-tertiary" id="programs">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <h5>Early years (6–9)</h5>
        <p class="text-secondary small">Play-based literacy and numeracy, daily outdoor hours, gentle start to reading.</p>
      </div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <h5>Middle school (10–12)</h5>
        <p class="text-secondary small">Interdisciplinary projects: build a robot, run a market, publish a journal.</p>
      </div></div>
      <div class="col-md-4"><div class="bg-body rounded-4 p-4 h-100 border">
        <h5>Bridge (13–14)</h5>
        <p class="text-secondary small">High-school prep with seminar-style classes and a personal mentor.</p>
      </div></div>
    </div>
  </div>
</section>
<section class="py-5" id="admissions">
  <div class="container py-3 text-center">
    <h2 class="fw-bold mb-4">Admission in three steps</h2>
    <div class="row g-4 text-center">
      <div class="col-md-4"><div class="display-6 fw-bold text-primary mb-2">1</div><h6>Visit</h6><p class="text-secondary small">Join an open morning or book a private tour.</p></div>
      <div class="col-md-4"><div class="display-6 fw-bold text-primary mb-2">2</div><h6>Apply</h6><p class="text-secondary small">Short form + previous school report.</p></div>
      <div class="col-md-4"><div class="display-6 fw-bold text-primary mb-2">3</div><h6>Meet</h6><p class="text-secondary small">A friendly day in class for your child.</p></div>
    </div>
    <a href="#" class="btn btn-primary btn-lg px-5 mt-4">Start application</a>
  </div>
</section>
${block('team-4')}
${block('ftr-columns')}`,
    }],
  },
];
