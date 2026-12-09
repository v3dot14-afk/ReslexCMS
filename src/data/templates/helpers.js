// Shared helpers for composing starter templates from library blocks.
import { BLOCKS } from '../blocks.js';

export { ph } from '../components.js';

/** Inline a library block by key (returns '' when missing). */
export const block = (key) => BLOCKS.find((b) => b.key === key)?.html || '';

/* ------------------------------------------------------------------ site markup */

/** Header with a real, working menu (one entry per existing page). */
export function hdrSimple(brand, links) {
  const items = links
    .map((l) => `        <a href="${l.slug}" class="text-decoration-none text-secondary">${l.label}</a>`)
    .join('\n');
  return `<header class="border-bottom bg-body">
  <div class="container py-3 d-flex align-items-center justify-content-between">
    <a href="index.html" class="fw-bold fs-4 text-decoration-none text-body">${brand}<span class="text-primary">.</span></a>
    <nav class="d-none d-md-flex gap-4 small">
${items}
    </nav>
    <a href="contact.html" class="btn btn-primary btn-sm d-none d-sm-inline-block">Get in touch</a>
  </div>
</header>`;
}

/** Page hero: eyebrow, headline and lead paragraph. */
export function pageHero(eyebrow, title, lead) {
  return `<section class="py-5 border-bottom">
  <div class="container py-4">
    <div class="row">
      <div class="col-lg-8">
        <div class="text-uppercase small text-primary fw-bold mb-2">${eyebrow}</div>
        <h1 class="display-5 fw-bold mb-3">${title}</h1>
        <p class="lead text-secondary mb-0">${lead}</p>
      </div>
    </div>
  </div>
</section>`;
}

/** Contact details + message form, using the current theme's colours. */
export function contactBlock(subjectName) {
  return `<section class="py-5">
  <div class="container py-3">
    <div class="row g-4">
      <div class="col-lg-5">
        <h2 class="fw-bold mb-3">Talk to ${subjectName}</h2>
        <p class="text-secondary">We answer every message within one business day.</p>
        <ul class="list-unstyled d-grid gap-3 mt-4">
          <li class="d-flex gap-3"><i class="bi bi-geo-alt fs-5 text-primary"></i><div><div class="fw-semibold">Studio</div><div class="text-secondary small">14 Harbour Street, Lisbon</div></div></li>
          <li class="d-flex gap-3"><i class="bi bi-envelope fs-5 text-primary"></i><div><div class="fw-semibold">Email</div><div class="text-secondary small">hello@example.com</div></div></li>
          <li class="d-flex gap-3"><i class="bi bi-telephone fs-5 text-primary"></i><div><div class="fw-semibold">Phone</div><div class="text-secondary small">+351 210 000 000</div></div></li>
        </ul>
      </div>
      <div class="col-lg-7">
        <div class="card border-0 shadow-sm">
          <div class="card-body p-4">
            <form>
              <div class="row g-3">
                <div class="col-md-6"><label class="form-label small fw-semibold">Name</label><input type="text" class="form-control" placeholder="Your name"></div>
                <div class="col-md-6"><label class="form-label small fw-semibold">Email</label><input type="email" class="form-control" placeholder="you@example.com"></div>
                <div class="col-12"><label class="form-label small fw-semibold">Message</label><textarea class="form-control" rows="4" placeholder="How can we help?"></textarea></div>
                <div class="col-12"><button type="submit" class="btn btn-primary">Send message</button></div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>`;
}

/* ------------------------------------------------------------------ extras */

const EXTRA_PAGES = {
  Business: { slug: 'services.html', name: 'Services', eyebrow: 'What we do', blocks: ['features-3', 'stats-cards', 'cta-split'] },
  Startup: { slug: 'pricing.html', name: 'Pricing', eyebrow: 'Plans', blocks: ['pricing-3', 'faq-accordion'] },
  Personal: { slug: 'work.html', name: 'Work', eyebrow: 'Selected projects', blocks: ['gallery-masonry', 'testi-3'] },
  Store: { slug: 'shipping.html', name: 'Shipping', eyebrow: 'Orders', blocks: ['faq-accordion', 'cta-band'] },
  Content: { slug: 'archive.html', name: 'Archive', eyebrow: 'Every issue', blocks: ['gallery-masonry', 'cta-gradient'] },
  Food: { slug: 'menu.html', name: 'Menu', eyebrow: 'Kitchen', blocks: ['pricing-table', 'testi-feature'] },
  Travel: { slug: 'tours.html', name: 'Tours', eyebrow: 'Itineraries', blocks: ['features-3', 'gallery-masonry'] },
  Health: { slug: 'services.html', name: 'Services', eyebrow: 'Care', blocks: ['features-icons', 'pricing-3'] },
  Creative: { slug: 'exhibitions.html', name: 'Exhibitions', eyebrow: 'On view', blocks: ['gallery-masonry', 'stats-band'] },
  Education: { slug: 'programs.html', name: 'Programs', eyebrow: 'Curriculum', blocks: ['features-3', 'pricing-3'] },
  Nonprofit: { slug: 'donate.html', name: 'Donate', eyebrow: 'Support us', blocks: ['stats-band', 'cta-gradient'] },
};

/* ------------------------------------------------------------------ helpers */

const TAG_RE = /<[^>]+>/g;
const strip = (s) => String(s || '').replace(TAG_RE, '').replace(/\s+/g, ' ').trim();

/** Brand name of a template, taken from the first header link to index.html. */
function brandOf(html, fallback) {
  const m = html.match(/<a[^>]+href="index\.html"[^>]*>([\s\S]*?)<\/a>/i);
  const name = m ? strip(m[1]) : '';
  return (name || fallback || 'Studio').replace(/\s*[.|·]\s*$/, '');
}

/** Find the top navigation container of a page (header first, then navbar). */
function headerRange(html) {
  const header = html.match(/<header[\s\S]*?<\/header>/i);
  if (header) return header;
  const navbar = html.match(/<nav[^>]*class="[^"]*navbar[\s\S]*?<\/nav>/i);
  return navbar || null;
}

/**
 * Point the header menu at real pages and relabel its links so they match.
 * Anchors that are buttons, brands or in-page anchors stay untouched.
 */
export function linkifyHeader(html, links) {
  const found = headerRange(html);
  if (!found) return html;
  const header = found[0];
  const menu = links.filter((l) => l.slug !== 'index.html');
  let i = 0;
  const next = html.replace(header, () => {
    const patched = header.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (m, attrs) => {
      if (/class="[^"]*\b(navbar-brand|btn)\b/i.test(attrs)) return m;
      if (/href="index\.html"/i.test(attrs)) return m;
      if (!/href="(#|#[^"]*)"/i.test(attrs)) return m;
      const link = menu[i];
      if (!link) return m;
      i += 1;
      return `<a${attrs.replace(/href="[^"]*"/, `href="${link.slug}"`)}>${link.label}</a>`;
    });
    return patchHeader(patched, links);
  });
  return next;
}

function patchHeader(header, links) {
  // add About / Contact to menus that are too short to mention them
  const hasAbout = links.some((l) => /about\.html/.test(l.slug)) && header.includes('href="about.html"');
  const hasContact = header.includes('href="contact.html"');
  if (hasAbout && hasContact) return header;
  const navMatch = header.match(/<nav[^>]*class="[^"]*(d-none d-md-flex|d-none d-lg-flex|navbar-nav|d-flex flex-wrap)[^"]*"[^>]*>([\s\S]*?)<\/nav>/i);
  if (!navMatch) return header;
  const extra = [];
  if (!hasAbout) extra.push(`<a href="about.html" class="text-decoration-none text-secondary">About</a>`);
  if (!hasContact) extra.push(`<a href="contact.html" class="text-decoration-none text-secondary">Contact</a>`);
  const navNew = navMatch[0].replace(/<\/nav>$/i, `${extra.join('')}</nav>`);
  return header.replace(navMatch[0], navNew);
}

/* ------------------------------------------------------------------ expansion */

const noSite = new Set(['blank']);

/**
 * Turn a single-page starter into a multi-page site: Home plus an optional
 * category page, About and Contact. Existing pages (blog article, privacy…)
 * are kept. Headers of every page are re-pointed at real slugs.
 */
export function withSite(tpl) {
  if (noSite.has(tpl.key) || (tpl.pages || []).length > 2) return tpl;
  let home = tpl.pages.find((p) => p.slug === 'index.html') || tpl.pages[0];
  if (!home) return tpl;
  const brand = brandOf(home.html, tpl.name);
  const extra = EXTRA_PAGES[tpl.category];

  const pages = [...tpl.pages];
  if (!pages.some((p) => p.slug === 'index.html')) {
    // utility pages (a 404, a holding page) need a home to link back to
    const landing = block('page-landing');
    if (!landing) return tpl;
    home = { name: 'Home', slug: 'index.html', title: `${brand} — Home`, html: landing };
    pages.unshift(home);
  } else {
    // keep Home first
    pages.sort((a, b) => (a.slug === 'index.html' ? -1 : b.slug === 'index.html' ? 1 : 0));
  }
  const used = new Set(pages.map((p) => p.slug));
  const add = (p) => { if (!used.has(p.slug)) { pages.push(p); used.add(p.slug); } };

  if (extra) {
    add({
      name: extra.name,
      slug: extra.slug,
      title: `${brand} — ${extra.name}`,
      html: '',
      blocks: extra.blocks,
      eyebrow: extra.eyebrow,
    });
  }
  add({
    name: 'About',
    slug: 'about.html',
    title: `${brand} — About`,
    kind: 'about',
  });
  add({
    name: 'Contact',
    slug: 'contact.html',
    title: `${brand} — Contact`,
    kind: 'contact',
  });

  const links = pages.map((p) => ({
    slug: p.slug,
    label: p.name,
  }));

  const built = pages.map((p) => {
    if (p.slug === 'index.html' && !headerRange(p.html)) {
      // page has no header of its own — give it the site menu
      return { ...p, html: linkifyHeader(`${hdrSimple(brand, links)}\n${p.html}`, links) };
    }
    if (p.kind === 'about' && !p.html) {
      return { ...p, html: linkifyHeader(aboutPage(brand, tpl), links) };
    }
    if (p.kind === 'contact' && !p.html) {
      return { ...p, html: linkifyHeader(contactPage(brand), links) };
    }
    if (p.blocks) {
      const body = p.blocks.map((k) => block(k)).filter(Boolean).join('\n');
      const html = [
        hdrSimple(brand, links),
        pageHero(p.eyebrow || 'Overview', `${p.name}`, `${brand} — ${p.name.toLowerCase()} at a glance.`),
        body,
        block('ftr-simple'),
      ].filter(Boolean).join('\n');
      return { ...p, html: linkifyHeader(html, links), blocks: undefined, eyebrow: undefined };
    }
    return { ...p, html: linkifyHeader(p.html, links) };
  });

  return { ...tpl, brand, pages: built };
}

function aboutPage(brand, tpl) {
  return [
    hdrSimple(brand, [{ slug: 'index.html', label: 'Home' }, { slug: 'about.html', label: 'About' }, { slug: 'contact.html', label: 'Contact' }]),
    pageHero('About us', `Built by a small team that cares`, `${brand} is a ${String(tpl.category || 'design').toLowerCase()} project with a story worth telling — this page is where it lives.`),
    block('about-split'),
    block('stats-band'),
    block('testi-3'),
    block('cta-gradient'),
    block('ftr-simple'),
  ].filter(Boolean).join('\n');
}

function contactPage(brand) {
  return [
    hdrSimple(brand, [{ slug: 'index.html', label: 'Home' }, { slug: 'about.html', label: 'About' }, { slug: 'contact.html', label: 'Contact' }]),
    pageHero('Contact', `Let’s talk`, `Questions, quotes or just to say hello — ${brand} is one message away.`),
    contactBlock(brand),
    block('ftr-simple'),
  ].filter(Boolean).join('\n');
}

/** Drop links that point at pages excluded from the new site. */
export function pruneMissingLinks(html, slugs) {
  const keep = new Set(slugs);
  return String(html).replace(/<a\b[^>]*href="([\w-]+\.html)"[^>]*>[\s\S]*?<\/a>/gi, (m, href) =>
    (keep.has(href) ? m : ''));
}
