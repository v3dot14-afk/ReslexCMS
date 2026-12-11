// Checks for the new editing helpers: font picker, value suggestions,
// image sources that must survive Preview, and the media library sync.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const URL = process.env.APP_URL || 'http://localhost:5173/';
const SHOTS = '/home/user/ReslexCMS/shots/';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 2200));

/** start from a multi-page design with real images */
await page.keyboard.down('Control'); await page.keyboard.press('KeyN'); await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 15000 });
await page.evaluate(() => [...document.querySelectorAll('.tpl-card')].find((c) => /Digital Agency/.test(c.textContent)).click());
await page.waitForSelector('.pages-pick-row');
await page.evaluate(() => [...document.querySelectorAll('.pages-pick-actions button')].find((b) => /^Create\b/.test(b.textContent.trim())).click());
await new Promise((r) => setTimeout(r, 1800));
const stage = page.frames().find((f) => f !== page.mainFrame());

/* ---------------- 1. font picker ---------------- */
await stage.evaluate(() => document.querySelector('h1, h2').click());
await new Promise((r) => setTimeout(r, 700));
await page.evaluate(() => document.querySelector('.right-tabs button:last-child').click());
await new Promise((r) => setTimeout(r, 500));

await page.evaluate(() => document.querySelector('.font-field-btn').click());
await new Promise((r) => setTimeout(r, 700));
const picker = await page.evaluate(() => {
  const el = document.querySelector('.font-picker');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    tabs: [...el.querySelectorAll('.font-picker-tabs button')].map((b) => b.textContent.trim()),
    rows: el.querySelectorAll('.font-row').length,
    samples: [...el.querySelectorAll('.font-row-name')].slice(0, 3).map((n) => getComputedStyle(n).fontFamily),
    inView: r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
  };
});
check('font picker lists installed / web / system / generic sources',
  picker && picker.tabs.length === 4 && picker.rows > 10, picker ? `${picker.rows} fonts` : 'not open');
check('font list previews each family in its own font',
  picker && picker.samples[0] && picker.samples[0] !== picker.samples[2],
  picker ? picker.samples.join(' | ').slice(0, 60) : '');
check('font picker stays inside the window', picker?.inView);

// pick a webfont and make sure it lands on the element
await page.evaluate(() => {
  const input = document.querySelector('.font-picker input');
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, 'Merriweather');
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 350));
await page.evaluate(() => document.querySelector('.font-row').click());
await new Promise((r) => setTimeout(r, 800));
const fontOnElement = await stage.evaluate(() => {
  const el = document.querySelector('h1, h2');
  return getComputedStyle(el).fontFamily;
});
check('chosen font is applied to the selected element', /Merriweather/.test(fontOnElement), fontOnElement.slice(0, 40));
await page.screenshot({ path: SHOTS + '49-font-applied.png' });

/* the toolbar font button styles the whole design */
await page.evaluate(() => [...document.querySelectorAll('.tool-btn')].find((b) => (b.title || '').startsWith('Font')).click());
await new Promise((r) => setTimeout(r, 600));
const toolbarPicker = await page.evaluate(() => !!document.querySelector('.font-picker'));
check('toolbar font button opens the same picker', toolbarPicker);
await page.keyboard.press('Escape');
await page.mouse.click(700, 820);
await new Promise((r) => setTimeout(r, 400));

/* ---------------- 2. value suggestions ---------------- */
const combos = await page.evaluate(() => document.querySelectorAll('.value-combo').length);
check('style fields offer ready-made values', combos >= 5, `${combos} fields`);
const suggestion = await page.evaluate(async () => {
  const head = [...document.querySelectorAll('.opt-section-head')].find((h) => /Size/.test(h.textContent));
  head?.click();
  await new Promise((r) => setTimeout(r, 250));
  const row = [...document.querySelectorAll('.style-row')].find((r) => r.querySelector('.style-name')?.textContent === 'Max width');
  row?.querySelector('.value-combo-btn')?.click();
  await new Promise((r) => setTimeout(r, 250));
  const list = document.querySelector('.value-combo-list');
  if (!list) return null;
  const r = list.getBoundingClientRect();
  const items = [...list.querySelectorAll('.value-combo-item')].map((i) => i.textContent);
  const inView = r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;
  const pick = items.find((i) => i === '1140px');
  [...list.querySelectorAll('.value-combo-item')].find((i) => i.textContent === pick)?.click();
  return { items, inView };
});
check('suggestion list opens with sensible values', !!suggestion && suggestion.items.length > 5,
  suggestion ? suggestion.items.slice(0, 4).join(', ') : 'no list');
check('suggestion list never leaves the screen', suggestion?.inView);
const maxWidth = await stage.evaluate(() => {
  const el = document.querySelector('h1, h2');
  return getComputedStyle(el).maxWidth;
});
check('picking a suggestion sets the CSS value', maxWidth === '1140px', maxWidth);

/* typing your own value still works */
const typed = await page.evaluate(async () => {
  const row = [...document.querySelectorAll('.style-row')].find((r) => r.querySelector('.style-name')?.textContent === 'Width');
  const input = row?.querySelector('input');
  if (!input) return null;
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, '82%');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return '82%';
});
await new Promise((r) => setTimeout(r, 600));
const widthNow = await stage.evaluate(() => getComputedStyle(document.querySelector('h1, h2')).width);
check('free-text values still work next to the suggestions', typed === '82%' && widthNow !== 'auto', widthNow);

/* options panel: link suggestions come from the project's pages */
await stage.evaluate(() => document.querySelector('a[href]').click());
await new Promise((r) => setTimeout(r, 600));
await page.evaluate(() => document.querySelector('.right-tabs button').click());
await new Promise((r) => setTimeout(r, 500));
const hrefOptions = await page.evaluate(async () => {
  const row = [...document.querySelectorAll('.opt-row')].find((r) => /Link/.test(r.textContent));
  row?.querySelector('.value-combo-btn')?.click();
  await new Promise((r) => setTimeout(r, 250));
  const items = [...document.querySelectorAll('.value-combo-item')].map((i) => i.textContent);
  document.querySelector('.value-combo-btn')?.click();
  return items;
});
check('link field suggests the project pages', hrefOptions.includes('index.html') && hrefOptions.includes('contact.html'),
  hrefOptions.slice(0, 5).join(', '));

/* ---------------- 3. image source survives Preview ---------------- */
const photo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#16b981"/></svg>');
await stage.evaluate(() => { const img = document.querySelectorAll('img')[1]; img.scrollIntoView({ block: 'center' }); img.click(); });
await new Promise((r) => setTimeout(r, 700));
await page.evaluate((src) => {
  const input = document.querySelector('input[placeholder="data:image/… or https://…"]');
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, src);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}, photo);
await new Promise((r) => setTimeout(r, 900));
const beforePreview = await stage.evaluate(() => {
  const img = document.querySelectorAll('img')[1];
  return { w: img.naturalWidth, src: img.getAttribute('src').slice(0, 30) };
});
check('typed image source renders on the stage', beforePreview.w > 0, `${beforePreview.w}px wide`);

await page.keyboard.down('Control'); await page.keyboard.press('KeyP'); await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 3000));
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 1500));
const afterPreview = await stage.evaluate(() => {
  const img = document.querySelectorAll('img')[1];
  return { w: img.naturalWidth, src: img.getAttribute('src').slice(0, 30) };
});
check('image survives closing Preview', afterPreview.w > 0 && afterPreview.src === beforePreview.src,
  `before ${beforePreview.w}px / after ${afterPreview.w}px`);

/* broken links get a placeholder instead of an empty box, and recover */
await page.evaluate(() => {
  const input = document.querySelector('input[placeholder="data:image/… or https://…"]');
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, 'https://example.invalid/missing.png');
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 1600));
const broken = await stage.evaluate(() => {
  const img = document.querySelectorAll('img')[1];
  return { fallback: img.getAttribute('data-fallback'), w: img.naturalWidth, src: img.getAttribute('src').slice(0, 22) };
});
check('broken image shows a placeholder', broken.fallback === '1' && broken.w > 0, broken.src);
await page.screenshot({ path: SHOTS + '44-broken-image.png' });

await page.evaluate((src) => {
  const input = document.querySelector('input[placeholder="data:image/… or https://…"]');
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, src);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}, photo);
await new Promise((r) => setTimeout(r, 1400));
const recovered = await stage.evaluate(() => {
  const img = document.querySelectorAll('img')[1];
  return { fallback: img.getAttribute('data-fallback'), w: img.naturalWidth };
});
check('fixing the source restores the picture', recovered.fallback === null && recovered.w > 0, `${recovered.w}px`);

/* undo/redo keeps the image (it was adopted into the media library) */
await page.keyboard.down('Control'); await page.keyboard.press('KeyZ'); await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 700));
await page.keyboard.down('Control'); await page.keyboard.press('KeyY'); await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 900));
const afterUndo = await stage.evaluate(() => {
  const img = document.querySelectorAll('img')[1];
  return { w: img.naturalWidth, src: img.getAttribute('src').slice(0, 24) };
});
check('undo/redo does not lose the picked image', afterUndo.w > 0, `${afterUndo.w}px`);

check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
