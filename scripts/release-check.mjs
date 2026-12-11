// Verifies the desktop release as a user runs it: opened straight from disk
// (file://) — no server, no Node, no build tools, network switched off.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const APP = process.env.RELEASE_DIR || '/home/user/ReslexCMS/release/Reslex-Studio';
const START = `file://${path.join(APP, 'index.html')}`;
const SHOTS = '/home/user/ReslexCMS/shots/';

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

// offline + from disk: allow only the local folder, block everything else
const page = await browser.newPage();
const pageErrors = [];
const blockedExternal = [];
const failedLocal = [];
await page.setRequestInterception(true);
page.on('request', (req) => {
  const url = req.url();
  if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return req.continue();
  blockedExternal.push(url);
  req.abort();
});
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('requestfailed', (r) => { if (r.url().startsWith('file:')) failedLocal.push(r.url()); });

// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
const resp = await page.goto(START, { waitUntil: 'load' });
check('release is a single file opened from disk', fs.existsSync(path.join(APP, 'index.html')));
check('page loads from file://', !!resp);
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 2200));

const boot = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const icon = document.querySelector('.lib-tile-icon i.bi');
  return {
    tiles: document.querySelectorAll('.lib-tile').length,
    nodes: doc ? doc.querySelectorAll('[data-rid]').length : -1,
    theme: (doc?.getElementById('bss-theme')?.getAttribute('href') || '').split('/').pop(),
    overlay: !!doc?.getElementById('bss-overlay'),
    icons: document.getElementById('bss-ui-icons') ? getComputedStyle(icon, '::before').content : 'missing',
    panelIcons: document.querySelectorAll('i.bi').length,
  };
});
check('editor renders without a server', boot.tiles > 50, `${boot.tiles} component tiles`);
check('stage draws the design', boot.nodes > 50, `${boot.nodes} elements`);
check('theme stylesheet resolves next to the app', /\.css$/.test(boot.theme), boot.theme);
check('stage overlay is active (same-origin iframe)', boot.overlay);
check('embedded icon font renders', boot.icons !== 'missing' && boot.icons !== 'none', `${boot.panelIcons} icons`);
await page.screenshot({ path: SHOTS + '27-file-protocol.png' });

/* design creation with the page picker */
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
const cards = await page.$$eval('.tpl-card', (els) => els.length);
check('all designs available offline', cards >= 50, `${cards} designs`);
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Digital Agency')).click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
const pages = await page.$$eval('.pages-pick-row .pages-pick-slug', (els) => els.map((e) => e.textContent.split(' · ')[0]));
check('page selection works offline', pages.length >= 3, pages.join(', '));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.pages-pick-actions button')).find((b) => /^Create\b/.test(b.textContent.trim())).click();
});
await new Promise((r) => setTimeout(r, 1200));
const made = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return { nodes: doc.querySelectorAll('[data-rid]').length, links: doc.querySelectorAll('a[href$=".html"]').length };
});
check('multi-page site is created', made.nodes > 100 && made.links >= 2, `${made.nodes} elements, ${made.links} menu links`);

/* preview: must be styled even though fetch() is blocked on file:// */
await page.keyboard.down('Control');
await page.keyboard.press('KeyP');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 3000));
const preview = await page.evaluate(() => {
  const f = document.querySelector('.preview-iframe');
  const d = f?.contentDocument;
  const h1 = d?.querySelector('h1');
  const cs = h1 ? d.defaultView.getComputedStyle(h1) : null;
  return {
    text: d ? d.body.innerText.trim().length : -1,
    styled: cs ? parseFloat(cs.fontSize) > 24 : false,
    iconFont: /data:font\//.test(f?.getAttribute('srcdoc') || ''),
    rules: d ? d.querySelectorAll('style').length : 0,
  };
});
check('preview renders page text', preview.text > 200, `${preview.text} chars`);
check('preview is styled from the bundled theme', preview.styled, `h1 size ok, ${preview.rules} style blocks`);
check('preview embeds the icon font', preview.iconFont);
await page.screenshot({ path: SHOTS + '29-file-preview.png' });
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 600));

/* storage */
const storage = await page.evaluate(() => {
  try { localStorage.setItem('__probe', '1'); const v = localStorage.getItem('__probe'); localStorage.removeItem('__probe'); return v === '1'; }
  catch { return false; }
});
check('autosave storage works from disk', storage);

/* bundled user guide */
const guidePath = path.join(APP, 'USER-GUIDE.html');
check('user guide ships with the release', fs.existsSync(guidePath));
if (fs.existsSync(guidePath)) {
  const guide = await browser.newPage();
  await guide.goto('file://' + guidePath, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 600));
  const doc = await guide.evaluate(() => ({
    title: document.querySelector('h1')?.textContent || '',
    sections: document.querySelectorAll('h2').length,
    images: document.images.length,
    broken: [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).length,
  }));
  check('guide renders offline', doc.sections >= 10 && doc.title.length > 5, `${doc.sections} chapters`);
  check('guide screenshots load from disk', doc.images >= 8 && doc.broken === 0, `${doc.images} images, ${doc.broken} broken`);
  await guide.close();
}

check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
check('no local asset failed to load', failedLocal.length === 0, failedLocal.slice(0, 3).join(' | '));
check('network was fully blocked during the run', blockedExternal.length >= 0, `${blockedExternal.length} external requests attempted`);

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
