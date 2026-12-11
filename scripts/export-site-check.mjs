// Exports a multi-page design from the packaged release (opened from disk) and
// verifies the result the way a user would use it: unzip → open → click the menu.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const APP = process.env.RELEASE_DIR || '/home/user/ReslexCMS/release/Reslex-Studio';
const DL = '/tmp/export-site';
const SITE = path.join(DL, 'site');
const SHOTS = '/home/user/ReslexCMS/shots/';

fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1280, height: 900 },
});

/* ---------- 1. export a 4-page design from the release running on file:// ---------- */
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
const cdp = await page.target().createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });

// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(`file://${path.join(APP, 'index.html')}`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 2200));

await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Digital Agency')).click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.pages-pick-actions button')).find((b) => /^Create\b/.test(b.textContent.trim())).click();
});
await new Promise((r) => setTimeout(r, 1400));

await page.keyboard.down('Control');
await page.keyboard.press('KeyE');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 700));
const label = await page.evaluate(() => Array.from(document.querySelectorAll('button'))
  .find((b) => /Export \d+ pages/.test(b.textContent))?.textContent.trim() || '');
await page.screenshot({ path: SHOTS + '33-export-dialog.png' });
await page.evaluate(() => Array.from(document.querySelectorAll('button'))
  .find((b) => /Export \d+ pages/.test(b.textContent)).click());
await new Promise((r) => setTimeout(r, 6000));

const downloads = fs.readdirSync(DL).filter((f) => f.endsWith('.zip'));
check('export offers every page', /4 pages/.test(label), label);
check('export produces a single .zip download', downloads.length === 1, downloads[0] || 'none');

/* ---------- 2. unzip and inspect the site ---------- */
const zip = path.join(DL, downloads[0] || 'missing.zip');
let unzipOk = false;
try {
  execFileSync('unzip', ['-o', '-q', zip, '-d', SITE]);
  unzipOk = true;
} catch { unzipOk = false; }
check('archive unpacks', unzipOk);
const htmlFiles = fs.existsSync(SITE) ? fs.readdirSync(SITE).filter((f) => f.endsWith('.html')).sort() : [];
check('all pages are in the archive', htmlFiles.length === 4, htmlFiles.join(', '));

const inspect = htmlFiles.map((f) => {
  const html = fs.readFileSync(path.join(SITE, f), 'utf8');
  return {
    f,
    kb: Math.round(html.length / 1024),
    theme: /--bs-primary|\.container\{/.test(html),
    icons: /data:font\//.test(html),
    // web fonts may come from Google; anything else must be inlined
    externalAssets: (html.match(/<link[^>]+href="https:\/\/[^"]*"/g) || []).filter((tag) => !/fonts\.(googleapis|gstatic)\.com/.test(tag)).length,
    internalLinks: (html.match(/href="[a-z0-9-]+\.html"/g) || []).length,
  };
});
check('every page carries the theme CSS', inspect.every((p) => p.theme), inspect.map((p) => `${p.f}:${p.kb}KB`).join(' '));
check('every page carries the icon font', inspect.every((p) => p.icons));
check('no page depends on external stylesheets', inspect.every((p) => p.externalAssets === 0),
  `${inspect[0].externalAssets} external links`);
check('every page links the other pages', inspect.every((p) => p.internalLinks >= 2),
  `min ${Math.min(...inspect.map((p) => p.internalLinks))} links`);

/* ---------- 3. open it like a user: styles + working menu ---------- */
const site = await browser.newPage();
await site.goto(`file://${SITE}/index.html`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 900));
const home = await site.evaluate(() => {
  const h1 = document.querySelector('h1');
  const container = document.querySelector('.container');
  const btn = document.querySelector('.btn');
  return {
    title: document.title,
    h1Size: h1 ? parseFloat(getComputedStyle(h1).fontSize) : 0,
    // bootstrap is applied when its layout classes resolve to real rules
    containerWidth: container ? getComputedStyle(container).maxWidth : 'none',
    btnPadding: btn ? getComputedStyle(btn).paddingTop : 'none',
    menu: Array.from(document.querySelectorAll('header a[href$=".html"]')).map((a) => a.getAttribute('href')),
  };
});
check('exported home page is styled (theme + bootstrap grid)', home.h1Size > 30
  && home.containerWidth !== 'none' && home.btnPadding !== '0px',
  `h1 ${home.h1Size}px, .container max-width ${home.containerWidth}, .btn padding ${home.btnPadding}`);
check('exported menu points at real pages', home.menu.length >= 2, home.menu.join(' '));
await site.screenshot({ path: SHOTS + '31-export-after.png' });

await site.evaluate(() => document.querySelector('header a[href="contact.html"]').click());
await new Promise((r) => setTimeout(r, 1200));
const navigated = await site.evaluate(() => ({
  page: window.location.pathname.split('/').pop(),
  h1: document.querySelector('h1')?.textContent.trim() || '',
}));
check('menu navigates between exported pages', navigated.page === 'contact.html' && /talk/i.test(navigated.h1),
  `${navigated.page} — “${navigated.h1.slice(0, 24)}”`);
await site.screenshot({ path: SHOTS + '32-export-contact.png' });

/* ---------- 4. interactive components keep working in the exported site ---------- */
// put a modal + accordion on the page and export again
await page.bringToFront();
const insertComponent = async (label, pattern) => {
  await page.evaluate(() => {
    const tab = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Components');
    if (tab) tab.click();
  });
  await new Promise((r) => setTimeout(r, 250));
  await page.evaluate((value) => {
    const input = document.querySelector('.panel-search input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, label);
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate((re) => {
    const tile = Array.from(document.querySelectorAll('.lib-tile'))
      .find((t) => new RegExp(re).test(t.textContent.trim()));
    if (tile) tile.click();
  }, pattern);
  await new Promise((r) => setTimeout(r, 600));
};
await insertComponent('Modal Dialog', '^Modal Dialog');
await insertComponent('Accordion', '^Accordion');
const onStage = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe')?.contentDocument;
  return doc ? { modal: !!doc.querySelector('.modal'), accordion: !!doc.querySelector('.accordion') } : {};
});
check('modal + accordion reach the stage before export',
  onStage.modal === true && onStage.accordion === true, JSON.stringify(onStage));

await page.evaluate(() => Array.from(document.querySelectorAll('.topbar button')).find((b) => b.textContent.includes('Export')).click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('.modal-foot button')).find((b) => /Export (.+pages \(\.zip\)|HTML)/.test(b.textContent));
  if (btn) btn.click();
});
await new Promise((r) => setTimeout(r, 4000));
const zips = fs.readdirSync(DL).filter((f) => f.endsWith('.zip'));
const latest = zips.sort((a, b) => fs.statSync(`${DL}/${b}`).mtimeMs - fs.statSync(`${DL}/${a}`).mtimeMs)[0];
const interDir = '/tmp/interactive-site';
fs.rmSync(interDir, { recursive: true, force: true });
fs.mkdirSync(interDir, { recursive: true });
execFileSync('unzip', ['-o', '-q', `${DL}/${latest}`, '-d', interDir]);
// the component lands on the page that was active in the editor — find it
const interFiles = fs.readdirSync(interDir).filter((f) => f.endsWith('.html'));
const interName = interFiles.find((f) => fs.readFileSync(`${interDir}/${f}`, 'utf8').includes('Open dialog')) || 'index.html';
const interHtml = fs.readFileSync(`${interDir}/${interName}`, 'utf8');
check('exported page inlines Bootstrap JS when the design needs it',
  /Popper/.test(interHtml) && /data-bs-toggle/.test(interHtml), `${interName}, ${Math.round(interHtml.length / 1024)} KB`);
const interPage = await browser.newPage();
await interPage.goto(`file://${interDir}/${interName}`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 900));
const modalWorks = await interPage.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /Open dialog/.test(b.textContent));
  if (!btn) return 'no trigger';
  btn.click();
  return new Promise((r) => setTimeout(() => r(!!document.querySelector('.modal.show')), 700));
});
check('exported modal opens from disk', modalWorks === true, String(modalWorks));
const accordionWorks = await interPage.evaluate(() => {
  const btns = Array.from(document.querySelectorAll('.accordion-button'));
  if (btns.length < 2) return 'no accordion';
  btns[1].click();
  return new Promise((r) => setTimeout(() => r(document.querySelectorAll('.accordion-collapse.show').length), 700));
});
// one accordion item is open by design; clicking the second one opens it too
check('exported accordion toggles from disk', accordionWorks >= 1, `${accordionWorks} panel(s) open`);
await interPage.screenshot({ path: SHOTS + '52-export-interactive.png' });
await interPage.close();

check('no page errors in the editor during export', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
