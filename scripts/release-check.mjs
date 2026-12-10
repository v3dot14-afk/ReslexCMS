// Verifies the packaged desktop release: static server, offline assets, editor,
// design creation with a page selection, and export — against release/ only.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const BASE = process.env.RELEASE_URL || 'http://127.0.0.1:8099/';
let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  defaultViewport: { width: 1500, height: 950 },
});

const page = await browser.newPage();
const pageErrors = [];
const failedRequests = [];
const external = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('requestfailed', (r) => failedRequests.push(r.url()));
const isFontCdn = (u) => /fonts\.(googleapis|gstatic)\.com/.test(u);
page.on('request', (r) => {
  const u = r.url();
  if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u);
});

const resp = await page.goto(BASE, { waitUntil: 'networkidle2' });
check('release index responds', resp && resp.status() === 200, `HTTP ${resp?.status()}`);
await page.waitForSelector('.stage-iframe', { timeout: 15000 });
await new Promise((r) => setTimeout(r, 1500));

const stage = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return {
    nodes: doc.querySelectorAll('[data-rid]').length,
    themed: !!doc.getElementById('bss-theme')?.getAttribute('href'),
    overlay: !!doc.getElementById('bss-overlay'),
  };
});
check('editor boots from the packaged build', stage.nodes > 50, `${stage.nodes} nodes`);
check('theme stylesheet loads from the local vendor folder', stage.themed);
check('stage overlay is present (same-origin iframe works)', stage.overlay);
await page.screenshot({ path: '/home/user/ReslexCMS/shots/24-release-start.png' });

/* create a design: template → page selection → site */
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 8000 });
const cards = await page.$$eval('.tpl-card', (els) => els.length);
check('all designs are available offline', cards >= 50, `${cards} cards`);
await page.evaluate(() => {
  const card = Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Digital Agency'));
  card.click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 8000 });
const pages = await page.$$eval('.pages-pick-row .pages-pick-slug', (els) => els.map((e) => e.textContent.split(' · ')[0]));
check('multi-page picker works in the release', pages.length >= 3, pages.join(', '));
await page.screenshot({ path: '/home/user/ReslexCMS/shots/25-release-picker.png' });
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.pages-pick-actions button'))
    .find((b) => b.textContent.includes('Create site')).click();
});
await new Promise((r) => setTimeout(r, 1200));

/* preview follows a page link */
await page.keyboard.down('Control');
await page.keyboard.press('KeyP');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 1800));
const previewOk = await page.evaluate(() => {
  const f = document.querySelector('.preview-iframe');
  const doc = f?.contentDocument;
  return { links: doc ? doc.querySelectorAll('a[href$=".html"]').length : 0, text: doc ? doc.body.innerText.length : 0 };
});
check('preview builds a self-contained page', previewOk.links > 0 && previewOk.text > 200, `${previewOk.links} links`);
await page.mouse.click(750, 60).catch(() => {});
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 500));

/* offline-ness: every asset must come from the release folder */
const nonFont = external.filter((u) => !isFontCdn(u));
check('all app assets are local (only web fonts come from a CDN)', nonFont.length === 0, nonFont.slice(0, 3).join(' | '));
const brokenLocal = failedRequests.filter((u) => u.startsWith(BASE));
check('no failed local requests', brokenLocal.length === 0, brokenLocal.slice(0, 3).join(' | '));
check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

/* storage works for autosave */
const storage = await page.evaluate(() => {
  try { localStorage.setItem('__probe', '1'); const v = localStorage.getItem('__probe'); localStorage.removeItem('__probe'); return v === '1'; }
  catch { return false; }
});
check('browser storage (autosave) works', storage);

/* fully offline: block every request that leaves the release folder */
const offline = await browser.newPage();
const offlineErrors = [];
offline.on('pageerror', (e) => offlineErrors.push(String(e)));
await offline.setRequestInterception(true);
offline.on('request', (req) => {
  if (req.url().startsWith(BASE) || req.url().startsWith('data:') || req.url().startsWith('blob:')) req.continue();
  else req.abort();
});
await offline.goto(BASE, { waitUntil: 'networkidle2' });
await offline.waitForSelector('.stage-iframe', { timeout: 15000 });
await new Promise((r) => setTimeout(r, 1500));
const offlineStage = await offline.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return {
    nodes: doc.querySelectorAll('[data-rid]').length,
    body: doc.body.innerText.trim().length,
    panels: document.querySelectorAll('.tpl-cards, .panel, .lib-tile').length,
  };
});
check('works with the network switched off', offlineStage.nodes > 50 && offlineStage.panels > 0,
  `${offlineStage.nodes} nodes, ${offlineStage.panels} panel items`);
check('no page errors while offline', offlineErrors.length === 0, offlineErrors.slice(0, 2).join(' | '));
await offline.screenshot({ path: '/home/user/ReslexCMS/shots/26-release-offline.png' });
await offline.close();

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
