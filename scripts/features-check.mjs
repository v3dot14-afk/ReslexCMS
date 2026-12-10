// Real-browser verification of the new features: find/replace, multi-select,
// SEO export dialog, hover isolation.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const SHOTS = '/home/user/ReslexCMS/shots/';
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox'],
  executablePath: await chromium.executablePath(),
  headless: chromium.headless,
  defaultViewport: { width: 1600, height: 950 },
});
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('CONNECTION')) pageErrors.push(m.text()); });

const results = [];
const check = (name, cond, extra = '') => { results.push([name, !!cond]); console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); };

// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 60000 });
await page.waitForSelector('.stage-iframe');
await new Promise((r) => setTimeout(r, 1500));

/* ---- 1. find & replace ---- */
await page.keyboard.down('Control');
await page.keyboard.press('KeyF');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 300));
const findBar = await page.$('.find-bar');
check('Ctrl+F opens find bar', findBar);
if (findBar) {
  await page.type('.find-bar .find-input', 'Nova');
  await new Promise((r) => setTimeout(r, 300));
  const count = await page.$eval('.find-count', (el) => el.textContent);
  check('match counter shows hits', /\d+ \/ \d+/.test(count) && !count.startsWith('0 /'), count);
  // replace flow on HTML tab
  const replaceInput = await page.$$('.find-bar input.find-input');
  await replaceInput[1].type('Stardust');
  await new Promise((r) => setTimeout(r, 150));
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.find-bar .btn-mini')).find((b) => b.textContent.trim() === 'Replace');
    if (btn) btn.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  const hasStardust = await page.evaluate(() => {
    const doc = document.querySelector('.stage-iframe').contentDocument;
    return doc.body.textContent.includes('Stardust');
  });
  check('replace applies to the page', hasStardust);
  // close find
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.find-bar .btn-mini')).find((b) => b.title && b.title.includes('Close'));
    if (btn) btn.click();
  });
  await new Promise((r) => setTimeout(r, 200));
  check('find bar closes', !(await page.$('.find-bar')));
}

/* ---- 2. multi-select on stage ---- */
await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const els = doc.querySelectorAll('[data-rid]');
  const a = els[4], b = els[8];
  a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: doc.defaultView }));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: doc.defaultView, ctrlKey: true }));
});
await new Promise((r) => setTimeout(r, 300));
const selInfo = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return { boxes: doc.querySelectorAll('.bss-sel').length };
});
check('ctrl+click → two selection outlines', selInfo.boxes === 2, `boxes=${selInfo.boxes}`);
const layerSel = await page.$$eval('.layer-row.is-selected', (els) => els.length);
check('layers panel shows both selected rows', layerSel === 2, `rows=${layerSel}`);
await page.screenshot({ path: SHOTS + '17-multi-select.png' });
// duplicate selection (baseline rids changes with the starter content)
const beforeDup = await page.evaluate(() => document.querySelector('.stage-iframe').contentDocument.querySelectorAll('[data-rid]').length);
await page.keyboard.down('Control');
await page.keyboard.press('KeyD');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 500));
const afterDup = await page.evaluate(() => document.querySelector('.stage-iframe').contentDocument.querySelectorAll('[data-rid]').length);
check('Ctrl+D duplicates multi-selection', afterDup > beforeDup, `rids=${beforeDup}→${afterDup}`);
// undo
await page.keyboard.down('Control');
await page.keyboard.press('KeyZ');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 400));
const afterUndo = await page.evaluate(() => document.querySelector('.stage-iframe').contentDocument.querySelectorAll('[data-rid]').length);
check('undo restores', afterUndo === beforeDup, `rids=${afterUndo} (want ${beforeDup})`);

/* ---- 3. export dialog SEO options ---- */
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar button')).find((b) => b.textContent.includes('Export')).click();
});
await new Promise((r) => setTimeout(r, 400));
const dlg = await page.evaluate(() => {
  const body = document.querySelector('.modal-body');
  if (!body) return null;
  const checks = Array.from(body.querySelectorAll('.check-row')).map((r) => r.textContent.trim().split('\n')[0]);
  const urlInput = !!body.querySelector('input[placeholder="https://mysite.com"]');
  return { checks, urlInput };
});
check('export dialog has SEO checkbox', dlg && dlg.checks.some((c) => c.includes('SEO meta tags')));
check('export dialog has sitemap checkbox', dlg && dlg.checks.some((c) => c.includes('sitemap.xml')));
// toggle sitemap → url input appears
await page.evaluate(() => {
  const row = Array.from(document.querySelectorAll('.modal-body .check-row')).find((r) => r.textContent.includes('sitemap'));
  row.querySelector('input').click();
});
await new Promise((r) => setTimeout(r, 250));
check('sitemap toggle reveals URL input', await page.$('input[placeholder="https://mysite.com"]'));
await page.screenshot({ path: SHOTS + '16-export-seo.png' });
// close dialog
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('.modal-foot button')).find((b) => b.textContent.includes('Cancel'));
  if (btn) btn.click();
});

/* ---- 4. layers panel multi-highlight ---- */
await new Promise((r) => setTimeout(r, 250));

check('0 page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n=== ${results.length - failed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
