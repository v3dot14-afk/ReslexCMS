// Subject index + pointer fixes, end to end:
//   - the pure indexing engine (terms, sub-entries, see-also, anchors)
//   - the panel: mark a term, build the index page, fix a dead #link
//   - the book: index page lands in the .epub with working cross-chapter links
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  indexOf, termAnchorPlan, buildIndexHtml, unmarkedTerms, sortKey,
} from '../src/indexing.js';

const DL = '/tmp/dl-index';
const OUT = '/tmp/index-epub';
const SHOTS = '/home/user/ReslexCMS/shots/';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
fs.rmSync(OUT, { recursive: true, force: true });

const results = [];
const check = (name, cond, extra = '') => {
  results.push([name, !!cond]);
  console.log(`${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------- 1. engine */
const page = (id, name, slug, marks) => ({
  id, name, slug, epub: { tocLabel: name },
  root: {
    id: `r-${id}`, tag: 'div', children: marks.map((m, i) => ({
      id: `${id}-m${i}`, tag: 'span', class: '', attrs: m,
      styles: {}, children: [{ id: `${id}-t${i}`, text: 'word' }],
    })),
  },
});
const pages = [
  page('p1', 'One', 'one.html', [
    { 'data-index': 'Harbour' },
    { 'data-index': 'Salt house', 'data-index-sub': 'roof' },
    { 'data-index': 'Quay' },
  ]),
  page('p2', 'Two', 'two.html', [
    { 'data-index': 'harbour' },              // same term, different case
    { 'data-index': 'Tide', 'data-index-see': 'Water' },
  ]),
];
const idx = indexOf(pages);
check('index groups terms case-insensitively', idx.length === 4, idx.map((r) => r.term).join(', '));
check('index sorts alphabetically', idx.map((r) => sortKey(r.term)).join() === 'harbour,quay,salt house,tide',
  idx.map((r) => r.term).join(', '));
const harbour = idx.find((r) => r.term === 'Harbour');
check('a term keeps every chapter it appears in', harbour.entries.length === 2,
  harbour.entries.map((e) => e.slug).join(' → '));
check('sub-entries are kept apart from the term', idx.find((r) => r.term === 'Salt house').entries[0].sub === 'roof');
check('see-also is kept', idx.find((r) => r.term === 'Tide').see === 'Water');

const anchors = termAnchorPlan(pages);
check('every mark gets a unique anchor', anchors.length === 5
  && new Set(anchors.map((a) => a.anchor)).size === 5, anchors.map((a) => a.anchor).join(', '));
check('the second Harbour mark is numbered', anchors.filter((a) => a.term.toLowerCase() === 'harbour')
  .map((a) => a.anchor).join() === 'ix-harbour,ix-harbour-2');

const html = buildIndexHtml(idx, anchors);
check('generated index links to the exact place, not the chapter start',
  html.includes('one.html#ix-harbour') && html.includes('two.html#ix-harbour-2'));
check('generated index renders sub-entries and see-also',
  html.includes('index-subs') && html.includes('see <i>Water</i>'));
check('unmarked words are offered as suggestions',
  unmarkedTerms(idx, pages, 3).length <= 3);

/* --------------------------------------------------------- 2. in the app */
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox'],
  executablePath: await chromium.executablePath(),
  headless: chromium.headless,
  defaultViewport: { width: 1600, height: 950 },
});
const tab = await browser.newPage();
const errors = [];
tab.on('pageerror', (e) => errors.push(String(e)));
tab.on('console', (m) => { if (m.type() === 'error' && !/CONNECTION|fonts\.g/.test(m.text())) errors.push(m.text()); });
const cdp = await tab.createCDPSession();
await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
// start from English so the checks can assert the English copy
await tab.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await tab.goto('http://localhost:5173/', { waitUntil: 'load' });
await tab.waitForSelector('.stage-iframe');
await sleep(2000);

// the Novel template already carries index marks
await tab.keyboard.down('Control'); await tab.keyboard.press('KeyN'); await tab.keyboard.up('Control');
await sleep(800);
await tab.evaluate(() => Array.from(document.querySelectorAll('button')).find((b) => /^Books/.test(b.textContent.trim()))?.click());
await sleep(400);
await tab.evaluate(() => Array.from(document.querySelectorAll('.tpl-card')).find((c) => /Novel/.test(c.textContent))?.click());
await sleep(500);
// the template picker turns the card into a page-picker: take the whole book
const createLabel = await tab.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('.pages-pick-actions button'))
    .find((b) => /Create .*pages/i.test(b.textContent.trim()));
  if (btn) btn.click();
  return btn ? btn.textContent.trim() : '';
});
check('the page picker accepts the whole book', /4 pages/i.test(createLabel), createLabel);
await sleep(2000);
const isBook = await tab.evaluate(() => {
  const tabBook = Array.from(document.querySelectorAll('[class*=tab] button'))
    .find((b) => b.textContent.trim() === 'Book' && b.offsetParent);
  const picker = document.querySelector('.book-row-name, .book-chapters');
  return !!tabBook || !!picker || !!document.querySelector('.stage-book-badge');
});
check('Novel template opens as a book', isBook);

await tab.evaluate(() => {
  const book = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Book');
  if (book && !document.querySelector('.book-panel')) book.click();
});
await sleep(500);
await tab.evaluate(() => Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Outline')?.click());
await sleep(500);
const switches = await tab.evaluate(() => Array.from(document.querySelectorAll('.outline-switch button')).map((b) => b.textContent.trim()));
check('the panel offers Outline / Links / Index', switches.length === 3, switches.join(' / '));

await tab.evaluate(() => Array.from(document.querySelectorAll('.outline-switch button')).find((b) => /Index/.test(b.textContent)).click());
await sleep(500);
const terms = await tab.evaluate(() => Array.from(document.querySelectorAll('.index-row .index-term')).map((e) => e.textContent.trim()));
check('the template ships with index terms', terms.length >= 6, terms.join(', '));

await tab.evaluate(() => Array.from(document.querySelectorAll('.index-bar button')).find((b) => /Собрать|Build/.test(b.textContent)).click());
await sleep(1500);
const built = await tab.evaluate(() => ({
  pageName: document.querySelector('.code-path, .editor-path')?.textContent?.trim(),
  facts: Array.from(document.querySelectorAll('.outline-panel .pointer-fact')).map((f) => f.textContent.trim()),
  stageText: document.querySelector('.stage-iframe').contentDocument.body.innerText,
}));
check('building the index creates a page with entries',
  /Nova|Index/i.test(built.stageText) && built.facts.some((f) => /terms?|терминов/.test(f)), built.facts.join(' | '));
const wanted = ['Pier', 'Salt house', 'Lighthouse'];
check('the built index lists the marked terms',
  wanted.every((t) => built.stageText.includes(t)),
  `${wanted.filter((t) => !built.stageText.includes(t)).join(', ') || 'all present'} · ${built.stageText.length} chars`);
await tab.screenshot({ path: SHOTS + '53-subject-index.png' });

/* ---------------------------------------------------- 3. pointer actions */
await tab.evaluate(() => Array.from(document.querySelectorAll('.outline-switch button')).find((b) => /Links/.test(b.textContent)).click());
await sleep(600);
const links = await tab.evaluate(() => ({
  rows: document.querySelectorAll('.pointer-row').length,
  problems: Array.from(document.querySelectorAll('.outline-panel .pointer-fact')).map((f) => f.textContent.trim()),
}));
check('links view lists what the page points at', links.rows > 0, `${links.rows} rows, ${links.problems.join(' / ')}`);

// every row has an actions menu (the old panel had a row of unexplained icons)
const menus = await tab.evaluate(() => {
  const row = document.querySelector('.pointer-row');
  const btn = row?.querySelectorAll('.pointer-go');
  return btn ? btn.length : 0;
});
check('each link has an actions menu', menus >= 1, `${menus} buttons`);

// a jump must bring the target into view every time — even on a re-click
const stageBox = async () => tab.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const view = doc.documentElement.clientHeight || doc.body.clientHeight;
  const box = doc.querySelector('.bss-box.bss-sel');
  const r = box?.getBoundingClientRect();
  return {
    scrollY: Math.round(doc.documentElement.scrollTop || doc.body.scrollTop),
    hasBox: !!box,
    inView: r ? r.top >= -2 && r.bottom <= view + 2 : false,
    scrollable: doc.documentElement.scrollHeight > view + 8,
  };
});
const clickLastLink = async () => {
  const n = await tab.evaluate(() => document.querySelectorAll('.pointer-main').length);
  await tab.evaluate((i) => document.querySelectorAll('.pointer-main')[i].click(), n - 1);
  await sleep(900);
};
// jump tests need a long chapter page with links, not the short index page
await tab.evaluate(() => {
  const book = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Book');
  if (book && !document.querySelector('.book-panel')) book.click();
});
await sleep(400);
const chapterRow = await tab.evaluate(() => {
  const row = Array.from(document.querySelectorAll('.book-row-main'))
    .find((b) => /chapter|глава/i.test(b.textContent));
  if (row) row.click();
  return row ? row.textContent.replace(/\s+/g, ' ').trim() : '';
});
await sleep(700);
check('a chapter can be opened from the book panel', /chapter/i.test(chapterRow), chapterRow || 'no chapter row');
await tab.evaluate(() => {
  Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Outline')?.click();
});
await sleep(300);
await tab.evaluate(() => Array.from(document.querySelectorAll('.outline-switch button')).find((b) => /Links/.test(b.textContent)).click());
await sleep(500);
const tall = await tab.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const view = doc.documentElement.clientHeight || doc.body.clientHeight;
  return { scrollable: doc.documentElement.scrollHeight > view + 8, rows: document.querySelectorAll('.pointer-main').length };
});
if (tall.rows > 1 && tall.scrollable) {
  await clickLastLink();
  const first = await stageBox();
  await tab.evaluate(() => {
    const doc = document.querySelector('.stage-iframe').contentDocument;
    doc.documentElement.scrollTop = 0;
    doc.body.scrollTop = 0;
  });
  await sleep(300);
  await clickLastLink();
  const again = await stageBox();
  check('a link jump selects the target and brings it into view',
    first.hasBox && first.inView && again.hasBox && again.inView,
    `1st: ${first.inView ? 'in view' : 'off-screen'} @${first.scrollY} · 2nd: ${again.inView ? 'in view' : 'off-screen'} @${again.scrollY}`);
  check('jumping to an already-selected element scrolls again', again.scrollY > 0 && first.scrollY === again.scrollY,
    `scrollY ${first.scrollY} → ${again.scrollY}`);
  await tab.screenshot({ path: SHOTS + '55-links-jump.png' });
  // an index entry jumps to its first mention, opening that chapter when needed
  await tab.evaluate(() => Array.from(document.querySelectorAll('.outline-switch button')).find((b) => /Index/.test(b.textContent)).click());
  await sleep(500);
  await tab.evaluate(() => Array.from(document.querySelectorAll('.outline-switch button')).find((b) => /Index/.test(b.textContent)).click());
  await sleep(500);
  // an index row opens the term (fold-out), its → opens the first mention
  const idxJump = await tab.evaluate(() => {
    const rows = [...document.querySelectorAll('.index-item')];
    const target = rows[rows.length - 1];
    const term = target?.querySelector('.index-term')?.textContent?.trim() || '';
    const doc = document.querySelector('.stage-iframe').contentDocument;
    doc.documentElement.scrollTop = 0;
    doc.body.scrollTop = 0;
    target?.querySelector('.pointer-go')?.click();
    return { term, rows: rows.length };
  });
  await sleep(1400);
  const afterIndex = await stageBox();
  const shownTerm = await tab.evaluate(() => {
    const doc = document.querySelector('.stage-iframe').contentDocument;
    return doc.querySelector('.bss-sel') ? doc.querySelector('.bss-box.bss-sel + .bss-label')?.textContent || '' : '';
  });
  check('an index entry jumps to its first mention on the right chapter',
    afterIndex.hasBox && afterIndex.inView,
    `«${idxJump.term}» of ${idxJump.rows} terms → ${afterIndex.inView ? 'in view' : 'off-screen'} @${afterIndex.scrollY}${shownTerm ? ' · selected ' + shownTerm : ''}`);
} else {
  check('a link jump selects the target and brings it into view', false, `${tall.rows} links, scrollable=${tall.scrollable}`);
}

/* -------------------------------------------------- 4. the exported book */
await tab.evaluate(() => Array.from(document.querySelectorAll('.topbar button')).find((b) => /Export/.test(b.textContent)).click());
await sleep(700);
await tab.evaluate(() => Array.from(document.querySelectorAll('.modal-box button, .modal-foot button'))
  .find((b) => /epub/i.test(b.textContent))?.click());
await sleep(6000);
const file = fs.readdirSync(DL).find((f) => f.endsWith('.epub'));
check('the book exports as .epub', !!file, file || 'none');
if (file) {
  fs.mkdirSync(OUT, { recursive: true });
  execFileSync('unzip', ['-o', '-q', `${DL}/${file}`, '-d', OUT]);
  const chapters = fs.readdirSync(`${OUT}/OEBPS`).filter((f) => f.endsWith('.xhtml'));
  const indexFile = chapters.find((f) => fs.readFileSync(`${OUT}/OEBPS/${f}`, 'utf8').includes('class="epub-index"'));
  check('the index page is inside the .epub', !!indexFile, indexFile || 'none');
  if (indexFile) {
    const body = fs.readFileSync(`${OUT}/OEBPS/${indexFile}`, 'utf8');
    const hrefs = [...body.matchAll(/href="([^"#]*)#(ix-[a-z0-9-]+)"/g)].map((m) => m[1]);
    check('index links are rewritten to .xhtml chapters', hrefs.length > 0 && hrefs.every((h) => /\.xhtml$/.test(h)),
      hrefs.slice(0, 3).join(', '));
    const targets = [...body.matchAll(/#(ix-[a-z0-9-]+)"/g)].map((m) => m[1]);
    const allMarks = chapters.map((f) => fs.readFileSync(`${OUT}/OEBPS/${f}`, 'utf8')).join('\n');
    const dead = targets.filter((t) => !allMarks.includes(`id="${t}"`));
    check('every index anchor exists in a chapter', dead.length === 0, dead.slice(0, 3).join(', ') || 'all found');
  }
  const nav = fs.readFileSync(`${OUT}/OEBPS/nav.xhtml`, 'utf8');
  check('the index is in the book TOC', /Index/.test(nav));
}

check('0 page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n=== ${results.length - failed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
