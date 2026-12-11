// End-to-end checks for smart guides, multi-page creation and preview navigation.
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'node:fs';


const exe = await chromium.executablePath();
const SHOTS = new URL('../shots/', import.meta.url).pathname;
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: exe,
  headless: true,
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1500, height: 950 },
});

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
await page.waitForSelector('.stage-iframe', { timeout: 15000 });
await new Promise((r) => setTimeout(r, 1200));

/* ---- 1. smart guides while dragging a library block ---- */
const guides = await page.evaluate(async () => {
  const iframe = document.querySelector('.stage-iframe');
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  const stage = doc.getElementById('bss-stage');

  // build a synthetic drag of a library block over the second element
  const dt = new DataTransfer();
  dt.setData('application/x-reslex-builder', JSON.stringify({ type: 'block', key: 'testi-3' }));
  const others = stage.querySelectorAll('[data-rid]');
  const host = others[3] || others[1];
  const r = host.getBoundingClientRect();
  const x = r.left + r.width / 2 + 2;
  const y = r.top + r.height / 2;

  const mk = (type) => new win.DragEvent(type, {
    bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt,
  });
  doc.body.dispatchEvent(mk('dragover'));
  await new Promise((res) => setTimeout(res, 150));
  return {
    lines: doc.querySelectorAll('#bss-overlay .bss-guide').length,
    hasDrop: !!doc.querySelector('#bss-overlay .bss-drop, #bss-overlay .bss-line'),
  };
});
await page.screenshot({ path: SHOTS + '23-smart-guides.png' });
check('smart guides appear while dragging', guides.lines > 0, `guides=${guides.lines}`);
check('drop indicator still shown', guides.hasDrop);

const cleared = await page.evaluate(async () => {
  const iframe = document.querySelector('.stage-iframe');
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  doc.body.dispatchEvent(new win.DragEvent('dragleave', { bubbles: true, cancelable: true }));
  await new Promise((res) => setTimeout(res, 150));
  return doc.querySelectorAll('#bss-overlay .bss-guide').length;
});
check('guides cleared when the drag leaves', cleared === 0, `left=${cleared}`);

/* ---- 2. Create dialog: pick a template, then choose pages ---- */
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 8000 });
const cards = await page.$$eval('.tpl-card', (els) => els.length);
check('template dialog lists all designs', cards >= 50, `cards=${cards}`);
const pageBadges = await page.$$eval('.tpl-pages', (els) => els.map((e) => e.textContent));
check('cards advertise their page count', pageBadges.length === cards && /\d+\s+(pages?|страниц)/i.test(pageBadges[0] || ''), pageBadges[0]);

await page.evaluate(() => {
  const card = Array.from(document.querySelectorAll('.tpl-card'))
    .find((c) => c.textContent.includes('Digital Agency'));
  card.click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 8000 });
const rows = await page.$$eval('.pages-pick-row', (els) => els.map((e) => ({
  slug: e.querySelector('.pages-pick-slug')?.textContent?.split(' · ')[0],
  on: e.classList.contains('is-on'),
})));
check('page picker opens with every page pre-selected', rows.length >= 3 && rows.every((r) => r.on),
  rows.map((r) => r.slug).join(', '));
const homeLocked = await page.$$eval('.pages-pick-row input', (els) => els[0].disabled);
check('home page is locked on', homeLocked);
await page.screenshot({ path: SHOTS + '21-page-picker.png' });

// turn About off, keep Contact on
await page.evaluate(() => {
  const row = Array.from(document.querySelectorAll('.pages-pick-row'))
    .find((r) => (r.querySelector('.pages-pick-slug')?.textContent || '').startsWith('about.html'));
  row.querySelector('input').click();
});
const countLabel = await page.$eval('.pages-pick-count', (e) => e.textContent);
check('selection count updates', /3 of 4/.test(countLabel), countLabel);
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('.pages-pick-actions button'))
    .find((b) => /^Create\b/.test(b.textContent.trim()));
  btn.click();
});
await new Promise((r) => setTimeout(r, 900));
await page.evaluate(() => {
  const tab = Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Design'));
  if (tab) tab.click();
});
await new Promise((r) => setTimeout(r, 400));
const created = await page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('.design-row'));
  return rows.map((r) => (r.querySelector('.design-row-sub')?.textContent || '').trim()).filter((t) => /\.html$/.test(t));
});
console.log('pages panel →', created.join(' | '));
const hasContact = created.includes('contact.html');
const hasAbout = created.includes('about.html');
check('created site uses only the chosen pages', hasContact && !hasAbout, created.join(' | '));

/* ---- 3. preview follows page links ---- */
const stageLinks = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return Array.from(doc.querySelectorAll('a[href$=".html"]')).map((a) => a.getAttribute('href'));
});
check('home page carries working menu links', stageLinks.length >= 2, stageLinks.join(', '));

await page.keyboard.down('Control');
await page.keyboard.press('KeyP');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 1500));
const before = await page.$eval('.preview-title', (e) => e.textContent).catch(() => '');
// the preview frame is sandboxed (opaque origin) — a link click there arrives as
// a postMessage from the frame's behaviour script
const navScript = await page.$eval('.preview-iframe', (f) => {
  const src = f.getAttribute('srcdoc') || '';
  return /bss:navigate/.test(src);
});
check('preview bundles page-navigation behaviour', navScript);
const dispatched = await page.evaluate(() => {
  const frame = document.querySelector('.preview-iframe');
  if (!frame || !frame.contentWindow) return 'no frame';
  const ev = document.createEvent('Event');
  ev.initEvent('message', false, false);
  ev.data = { type: 'bss:navigate', slug: 'contact.html' };
  Object.defineProperty(ev, 'source', { value: frame.contentWindow });
  window.dispatchEvent(ev);
  return 'sent';
});
await new Promise((r) => setTimeout(r, 1200));
const after = await page.$eval('.preview-title', (e) => e.textContent).catch(() => '');
check('preview navigates to the linked page', dispatched === 'sent' && before !== after && /Contact/.test(after),
  `${before} → ${after}`);
await page.screenshot({ path: SHOTS + '22-preview-nav.png' });
await page.keyboard.press('Escape');

/* ---- 4. editor: Alt+click follows a menu link ---- */
const altNav = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const a = Array.from(doc.querySelectorAll('a[href="contact.html"]'))[0];
  if (!a) return 'no contact link';
  a.dispatchEvent(new doc.defaultView.MouseEvent('click', {
    bubbles: true, cancelable: true, altKey: true,
  }));
  return 'clicked';
});
await new Promise((r) => setTimeout(r, 700));
const activeTab = await page.evaluate(() => {
  const el = document.querySelector('.design-row.is-active');
  return el ? el.textContent.trim() : '';
});
check('Alt+click opens a linked page in the editor', /Contact/i.test(activeTab), `${altNav} → ${activeTab}`);

check('no page errors during the run', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
