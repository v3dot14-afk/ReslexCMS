// Guards the two things a website must not show: a book-only tab bar and a
// "create a site / create a book" split. Everything is created from one plain
// “Create…” entry, and Book / Outline belong to book mode only.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { DICT } from '../src/i18n.js';
import { TEMPLATES } from '../src/data/templates.js';

const URL = process.env.APP_URL || 'http://localhost:5173/';
const SHOTS = '/home/user/ReslexCMS/shots/';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------ 1. the dictionary itself */
const missingRu = TEMPLATES.filter((tpl) => !DICT.ru[`tpl.${tpl.key}.name`] || !DICT.ru[`tpl.${tpl.key}.desc`]);
check('every design name and description exists in both languages', missingRu.length === 0,
  missingRu.slice(0, 4).map((tpl) => tpl.key).join(', '));
const sameWord = TEMPLATES.filter((tpl) => DICT.ru[`tpl.${tpl.key}.name`] === DICT.en[`tpl.${tpl.key}.name`]
  && /[A-Za-z]/.test(tpl.name));
check('design names are really translated, not copied', sameWord.length === 0,
  sameWord.slice(0, 4).map((tpl) => tpl.key).join(', '));
const cats = [...new Set(TEMPLATES.map((tpl) => tpl.category))];
const missingCat = cats.filter((c) => !DICT.ru[`cat.${c}`] || DICT.ru[`cat.${c}`] === c);
check('every design category is translated', missingCat.length === 0, missingCat.join(', '));

// no split between “site” and “book” anywhere in the interface copy
const splitCopy = Object.entries(DICT.en).filter(([k, v]) => k.startsWith('top.') && /new (site|design|book)/i.test(String(v)));
check('the interface never offers separate “new site” and “new book” entries', splitCopy.length === 0,
  splitCopy.map(([k, v]) => `${k}=${v}`).join(', '));

/* ------------------------------------------------------------ 2. the app */
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1500, height: 1000 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
await sleep(2200);

const tabs = () => page.evaluate(() => [...document.querySelectorAll('.left-tabs')]
  .flatMap((g) => [...g.querySelectorAll('button')].map((b) => b.textContent.trim())));
const openMenu = async (index) => {
  await page.evaluate((i) => [...document.querySelectorAll('.topbar-left .menu-label')][i].click(), index);
  await sleep(300);
  const drop = await page.evaluate(() => {
    const d = [...document.querySelectorAll('.menu-drop')].pop();
    if (!d) return null;
    return {
      items: [...d.querySelectorAll('.menu-item')].map((b) => b.textContent.trim()),
      seps: d.querySelectorAll('.menu-sep').length,
      firstSep: d.firstElementChild?.classList.contains('menu-sep'),
      lastSep: d.lastElementChild?.classList.contains('menu-sep'),
    };
  });
  await page.evaluate(() => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
  await sleep(150);
  return drop;
};

// a website from a template
await page.keyboard.down('Control'); await page.keyboard.press('KeyN'); await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await sleep(2200);
const cards = await page.evaluate(() => [...document.querySelectorAll('.tpl-card')].map((c) => c.textContent.trim()));
check('the gallery shows every design', cards.length === TEMPLATES.length, `${cards.length} cards`);
const galleryTitle = await page.evaluate(() => document.querySelector('.modal-head span')?.textContent.trim());
check('the gallery is titled “Create”, not “New Design”', /^Create$/i.test(galleryTitle || ''), galleryTitle || 'no title');
const catButtons = await page.evaluate(() => [...document.querySelectorAll('.tpl-cats button')].map((b) => b.textContent.trim()));
check('the gallery categories are English in English', catButtons[0] === 'All' && catButtons.includes('Basics'), catButtons.slice(0, 4).join(', '));

await page.evaluate(() => {
  const card = [...document.querySelectorAll('.tpl-card')].find((c) => /Digital Agency/.test(c.textContent));
  card.click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
const createLabel = await page.evaluate(() => [...document.querySelectorAll('.pages-pick-actions button')]
  .map((b) => b.textContent.trim()).find((x) => /^Create/.test(x)));
check('the create button is one neutral label', /^Create \(\d+ pages?\)$/.test(createLabel || ''), createLabel || 'no button');
await page.evaluate(() => [...document.querySelectorAll('.pages-pick-actions button')]
  .find((b) => /^Create/.test(b.textContent.trim())).click());
await sleep(2000);

const siteTabs = await tabs();
check('a website shows no Book tab', !siteTabs.some((x) => /^Book$|^Книга$/.test(x)), siteTabs.join(', '));
check('a website shows no Outline tab', !siteTabs.some((x) => /^Outline$|^Оглавление$/.test(x)), siteTabs.join(', '));
check('a website has no book panel in the DOM',
  await page.evaluate(() => !document.querySelector('.book-panel') && !document.querySelector('.outline-panel')));

const fileMenu = await openMenu(0);
check('the File menu has one “Create…” entry', fileMenu.items.filter((x) => /^Create/.test(x)).length === 1,
  fileMenu.items[0]);
check('the File menu has no “New site” / “New book” wording',
  !fileMenu.items.some((x) => /new (site|design|book)/i.test(x)), fileMenu.items.slice(0, 3).join(' · '));
check('no menu starts or ends with a stray separator',
  !fileMenu.firstSep && !fileMenu.lastSep && fileMenu.seps <= 4, `${fileMenu.seps} separators`);
check('a website can be turned into a book from the File menu',
  fileMenu.items.some((x) => /Turn this site into a book/i.test(x)));

const viewMenu = await openMenu(2);
check('the View menu hides the book panels in a website',
  !viewMenu.items.some((x) => /Book panel|Outline/i.test(x)), viewMenu.items.slice(0, 4).join(' · '));
await page.screenshot({ path: SHOTS + 'a1-site-tabs.png' });

// a book from a book template
await page.keyboard.down('Control'); await page.keyboard.press('KeyN'); await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await sleep(2200);
await page.evaluate(() => [...document.querySelectorAll('.tpl-cats button')].find((b) => /^Books$/.test(b.textContent)).click());
await sleep(600);
const books = await page.evaluate(() => [...document.querySelectorAll('.tpl-name')].map((e) => e.textContent.trim()));
check('the Books category lists the three book designs', books.length === 3, books.join(', '));
await page.evaluate(() => document.querySelector('.tpl-card').click());
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
await page.evaluate(() => [...document.querySelectorAll('.pages-pick-actions button')]
  .find((b) => /^Create/.test(b.textContent.trim())).click());
await sleep(2600);

const bookTabs = await tabs();
check('a book shows the Book tab', bookTabs.some((x) => /^Book$/.test(x)), bookTabs.join(', '));
check('a book shows the Outline tab', bookTabs.some((x) => /^Outline$/.test(x)), bookTabs.join(', '));
const projectName = await page.evaluate(() => document.querySelector('.project-name, .design-name')?.textContent.trim()
  || document.querySelector('.topbar-center')?.textContent.replace(/\s+/g, ' ').trim());
check('the new book is named by its design, in English', /Novel/.test(projectName || ''), projectName || 'no name');
await page.evaluate(() => [...document.querySelectorAll('.left-tabs button')].find((b) => /^Book$/.test(b.textContent)).click());
await sleep(700);
const head = await page.evaluate(() => document.querySelector('.book-head')?.textContent.replace(/\s+/g, ' ').trim());
check('the book panel speaks book mode', /Book mode/i.test(head || '') && !/site/i.test(head || ''), head);
check('the book panel offers no way back to a website',
  await page.evaluate(() => !/Turn this design into a book/.test(document.querySelector('.left-bottom')?.textContent || '')));
await page.screenshot({ path: SHOTS + 'a2-book-tabs.png' });

// a book exports straight from the top bar — the website options are not offered
const DL = '/tmp/reslex-mode-tabs-dl';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const cdp = await page.createCDPSession();
await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL }).catch(() => {});
const exportTitle = await page.evaluate(() => document.querySelector('.btn-primary-top')?.title || '');
check('the top-bar export button says it exports a book', /epub/i.test(exportTitle), exportTitle);
await page.evaluate(() => document.querySelector('.btn-primary-top').click());
await sleep(6000);
const files = fs.existsSync(DL) ? fs.readdirSync(DL).filter((f) => f.endsWith('.epub')) : [];
check('the book is exported without a website dialog', files.length === 1, files.join(', ') || 'nothing downloaded');

check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const total = passed + failed;
console.log(`\n=== ${passed} passed, ${failed} failed (${total} checks) ===`);
process.exit(failed ? 1 : 0);
