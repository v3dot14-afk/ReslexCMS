// Export checks: single-file archive, split archive (html/css/js/images), images.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { readdir, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const URL = process.env.APP_URL || 'http://localhost:5173/';
const DL = '/tmp/reslex-export-check';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1500, height: 1000 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const client = await page.target().createCDPSession();

await rm(DL, { recursive: true, force: true });
await mkdir(DL, { recursive: true });
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, eventsEnabled: true });

// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 2200));

// a project with a design template that has images
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Digital Agency')).click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.pages-pick-actions button')).find((b) => b.textContent.includes('Create')).click();
});
await new Promise((r) => setTimeout(r, 1800));

/* add a real image to the media library so the export has one to copy */
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX///+/v7+jQ3Y5AAAADklEQVQI12P4AIX8EAgALgAD/aNpbtEAAAAASUVORK5CYII=';
await writeFile('/tmp/reslex-test-image.png', Buffer.from(png, 'base64'));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Design')).click();
});
await new Promise((r) => setTimeout(r, 400));
const imageInput = await page.$('.design-panel input[type=file], .panel input[type=file][accept*="image"]');
if (imageInput) {
  await imageInput.uploadFile('/tmp/reslex-test-image.png');
  await new Promise((r) => setTimeout(r, 1200));
}
const imageCount = await page.evaluate(() => document.querySelectorAll('.design-images img').length);
check('media library holds an image', imageCount > 0, `${imageCount} image(s)`);

const exportAs = async (split) => {
  await rm(DL, { recursive: true, force: true });
  await mkdir(DL, { recursive: true });
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyE');
  await page.keyboard.up('Control');
  await page.waitForSelector('.modal', { timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('.export-choice'), { timeout: 5000 });
  await page.evaluate((isSplit) => {
    const opts = Array.from(document.querySelectorAll('.export-opt'));
    const target = isSplit ? opts[1] : opts[0];
    target.querySelector('input').click();
  }, split);
  await page.evaluate(() => {
    Array.from(document.querySelectorAll('.modal-foot button')).find((b) => /Export \d+ pages/.test(b.textContent)).click();
  });
  for (let i = 0; i < 40; i++) {
    const files = (await readdir(DL)).filter((f) => f.endsWith('.zip'));
    if (files.length) return `${DL}/${files[0]}`;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
};

/* ------------------------------------------------------- single-file mode */

const singleZip = await exportAs(false);
check('single-file export downloads a .zip', !!singleZip);
const outSingle = '/tmp/reslex-export-single';
await rm(outSingle, { recursive: true, force: true });
await mkdir(outSingle, { recursive: true });
await run('unzip', ['-q', singleZip, '-d', outSingle]);
const singleList = (await readdir(outSingle)).filter((f) => f.endsWith('.html'));
const singleHtml = await readFile(`${outSingle}/${singleList[0]}`, 'utf8');
check('single-file pages stay self-contained', singleList.length >= 3 && !/<link rel="stylesheet" href="\.\//.test(singleHtml),
  `${singleList.length} pages`);

/* ----------------------------------------------------------- split mode */

const splitZip = await exportAs(true);
check('split export downloads a .zip', !!splitZip, splitZip ? splitZip.split('/').pop() : '');
const outSplit = '/tmp/reslex-export-split';
await rm(outSplit, { recursive: true, force: true });
await mkdir(outSplit, { recursive: true });
await run('unzip', ['-q', splitZip, '-d', outSplit]);
const all = (await run('find', [outSplit, '-type', 'f'])).stdout.trim().split('\n').map((f) => f.replace(outSplit + '/', ''));
const has = (re) => all.filter((f) => re.test(f));
const pages = has(/^pages\/[a-z0-9-]+\.html$/);
const css = has(/^assets\/css\/[a-z0-9-]+\.css$/);
const js = has(/^assets\/js\/[a-z0-9-]+\.js$/);
const imgs = has(/^assets\/images\//);

check('html pages are separate files', pages.length >= 3, pages.join(', '));
check('css is split into separate files', css.length >= 3, `${css.length} files (theme, icons, per-page, site)`);
check('js lives in its own file', js.includes('assets/js/site.js'), js.join(', '));
check('images are copied into the archive', imgs.length > 0, imgs.join(', '));
check('archive root has a landing index.html', all.includes('index.html'));

const pageHtml = await readFile(`${outSplit}/${pages[0]}`, 'utf8');
check('pages link to the external stylesheets', pageHtml.includes('../assets/css/theme.css') && pageHtml.includes('../assets/css/site.css'));
check('pages link to the external script', pageHtml.includes('../assets/js/site.js'));
check('no stylesheet is inlined as <style> anymore', !pageHtml.includes('<style>'), 
  (pageHtml.match(/<style/g) || []).length + ' inline blocks');

const siteCss = await readFile(`${outSplit}/assets/css/site.css`, 'utf8');
check('site.css carries the component behaviour styles', siteCss.length > 500, `${Math.round(siteCss.length / 1024)} KB`);
const themeCss = await readFile(`${outSplit}/assets/css/theme.css`, 'utf8');
check('theme.css carries the Bootstrap theme', themeCss.includes('--bs-'), `${Math.round(themeCss.length / 1024)} KB`);

/* the split site really renders when opened from disk */
const filePage = await browser.newPage();
const fileErrors = [];
filePage.on('requestfailed', (r) => {
  // Google Fonts are unavailable in the sandbox — only local files matter here
  if (/^https?:/.test(r.url())) return;
  fileErrors.push(r.url().split('/').slice(-2).join('/'));
});
await filePage.goto(`file://${outSplit}/${pages[0]}`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 1500));
const rendered = await filePage.evaluate(() => ({
  h1: document.querySelector('h1')?.textContent?.trim().slice(0, 30) || '',
  size: parseFloat(getComputedStyle(document.querySelector('h1') || document.body).fontSize),
  bg: getComputedStyle(document.body).backgroundColor,
}));
check('the split site renders from disk with its stylesheets', !!rendered.h1 && rendered.size > 20,
  `“${rendered.h1}” at ${rendered.size}px, body ${rendered.bg}`);
check('no local asset fails to load in the split site', fileErrors.length === 0, fileErrors.slice(0, 3).join(', '));

check('no page errors during export', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
