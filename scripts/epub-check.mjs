// EPUB 3 conformance + round-trip checks for the book mode.
// Runs in headless Chromium against the dev server (real export → real re-open).
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { readdir, rm, mkdir, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const URL = process.env.APP_URL || 'http://localhost:5173/';
const DL = '/tmp/reslex-epub-check';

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

const waitFile = async (ext) => {
  for (let i = 0; i < 40; i++) {
    const files = (await readdir(DL)).filter((f) => f.endsWith(ext));
    if (files.length) return `${DL}/${files[0]}`;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
};

async function makeBook(name) {
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyN');
  await page.keyboard.up('Control');
  await page.waitForSelector('.tpl-card', { timeout: 10000 });
  await page.evaluate((n) => {
    Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes(n)).click();
  }, name);
  await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
  await page.evaluate(() => {
    Array.from(document.querySelectorAll('.pages-pick-actions button'))
      .find((b) => /Create|Создать/.test(b.textContent)).click();
  });
  await new Promise((r) => setTimeout(r, 1800));
}

/* ---------------------------------------------------------------- novels */

await makeBook('Novel');
check('book template opens in book mode', await page.evaluate(() =>
  document.querySelector('.left-tabs button.is-active') !== null));

await page.evaluate(() => {
  Array.from(document.querySelectorAll('.left-tabs button')).find((b) => /Book|Книга/.test(b.textContent)).click();
});
await new Promise((r) => setTimeout(r, 500));

const panel = await page.evaluate(() => ({
  mode: document.querySelector('.book-mode-label')?.textContent.trim(),
  chapters: document.querySelectorAll('.book-row').length,
  title: document.querySelector('.book-fields input')?.value,
}));
check('book panel shows metadata and chapters', panel.chapters === 4 && /Book mode/.test(panel.mode || ''),
  `${panel.chapters} chapters, “${panel.title}”`);

// export from the File menu (synchronous download inside the click)
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar-left button')).find((b) => /^(File|Файл)$/.test(b.textContent.trim())).click();
});
await new Promise((r) => setTimeout(r, 250));
// the File menu item is “Export (Ctrl+E)” — it exports the book itself, no dialog
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.menu-item, [role="menuitem"], .menu button, button'))
    .find((b) => /^(Export|Экспорт)\b/i.test(b.textContent.trim()))?.click();
});
const epubPath = await waitFile('.epub');
check('export produces a .epub file', !!epubPath, epubPath ? epubPath.split('/').pop() : 'nothing downloaded');
if (!epubPath) {
  await browser.close();
  console.log(`\n=== ${passed} passed, ${failed} failed ===`);
  process.exit(1);
}

const raw = await readFile(epubPath);
const head = raw.subarray(0, 64).toString('latin1');
check('mimetype is the first entry and stored uncompressed', head.startsWith('PK\u0003\u0004') && head.includes('mimetype')
  && head.includes('application/epub+zip'), `${raw.length} bytes`);

const out = '/tmp/reslex-epub-out';
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await run('unzip', ['-q', epubPath, '-d', out]);
const list = (await run('find', [out, '-type', 'f'])).stdout.trim().split('\n').map((f) => f.replace(out + '/', '')).sort();
const has = (p) => list.includes(p);

check('container.xml present', has('META-INF/container.xml'));
check('package document present', has('OEBPS/content.opf'));
check('navigation document present', has('OEBPS/nav.xhtml'));
check('NCX fallback present', has('OEBPS/toc.ncx'));
check('shared stylesheet present', has('OEBPS/styles/book.css'));
check('chapters use .xhtml', list.filter((f) => f.startsWith('OEBPS/') && /\.xhtml$/.test(f)).length === 5,
  list.filter((f) => f.startsWith('OEBPS/') && /\.xhtml$/.test(f)).join(', '));

const opf = await readFile(`${out}/OEBPS/content.opf`, 'utf8');
check('OPF declares EPUB 3 with a unique identifier', /version="3.0"/.test(opf) && /unique-identifier="pub-id"/.test(opf) && /<dc:identifier/.test(opf));
check('OPF has the nav item property', /properties="nav"/.test(opf));
check('OPF modified timestamp appears exactly once', (opf.match(/dcterms:modified/g) || []).length === 1);
check('spine lists every chapter in order', (opf.match(/<itemref /g) || []).length === 4, `${(opf.match(/<itemref /g) || []).length} itemrefs`);
check('cover chapter carries the pre-paginated property', /rendition:layout-pre-paginated/.test(opf));

const nav = await readFile(`${out}/OEBPS/nav.xhtml`, 'utf8');
check('nav document is an EPUB 3 toc', /epub:type="toc"/.test(nav) && /<ol>/.test(nav));
const navLinks = (nav.match(/href="[a-z0-9-]+\.xhtml"/g) || []).length;
check('nav links point at .xhtml chapters', navLinks >= 4, `${navLinks} links (toc + landmarks)`);
check('nav has landmarks', /epub:type="landmarks"/.test(nav));

const css = await readFile(`${out}/OEBPS/styles/book.css`, 'utf8');
check('book stylesheet carries the design styles', css.includes('.book-cover') && css.includes('.book-chapter'),
  `${Math.round(css.length / 1024)} KB`);
check('stylesheet keeps the book typography', /font-family:\s*Georgia/.test(css));

const ch1 = await readFile(`${out}/OEBPS/chapter-1.xhtml`, 'utf8');
check('chapter is well-formed XHTML', ch1.startsWith('<?xml') && /xmlns="http:\/\/www.w3.org\/1999\/xhtml"/.test(ch1));
check('chapter has no editor bookkeeping attributes', !/data-rid/.test(ch1) && !/data-bss-/.test(ch1));
/* the manuscript may wrap indexed words in spans, so compare the text content */
const ch1Text = ch1.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
check('chapter keeps the manuscript text', ch1Text.includes('The tide came in the way it always did'),
  ch1.match(/<p[^>]*>/g)?.length + ' paragraphs');

/* ------------------------------------------------- fixed-layout variant */

await makeBook('Fixed-Layout Report');
const fixedInfo = await page.evaluate(() => {
  const d = document.querySelector('.stage-iframe').contentDocument;
  const stage = d.getElementById('bss-stage');
  return {
    bodyClass: d.body.className,
    width: Math.round(stage.getBoundingClientRect().width),
    height: Math.round(stage.getBoundingClientRect().height),
  };
});
check('fixed-layout pages get a page box of the book size', fixedInfo.width === 1200 && fixedInfo.height >= 1600,
  `${fixedInfo.width}×${fixedInfo.height}, ${fixedInfo.bodyClass}`);

await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar-left button')).find((b) => /^(File|Файл)$/.test(b.textContent.trim())).click();
});
await new Promise((r) => setTimeout(r, 250));
// the File menu item is “Export (Ctrl+E)” — it exports the book itself, no dialog
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.menu-item, [role="menuitem"], .menu button, button'))
    .find((b) => /^(Export|Экспорт)\b/i.test(b.textContent.trim()))?.click();
});
const fixedPath = await waitFile('.epub');
const out2 = '/tmp/reslex-epub-fixed';
await rm(out2, { recursive: true, force: true });
await mkdir(out2, { recursive: true });
await run('unzip', ['-q', fixedPath, '-d', out2]);
const opf2 = await readFile(`${out2}/OEBPS/content.opf`, 'utf8');
const css2 = await readFile(`${out2}/OEBPS/styles/book.css`, 'utf8');
check('fixed-layout book declares pre-paginated metadata', /<meta property="rendition:layout">pre-paginated<\/meta>/.test(opf2));
check('fixed-layout stylesheet locks the page box', /width:\s*1200px;\s*height:\s*1600px/.test(css2));
check('fixed-layout pages use the viewport meta', /name="viewport" content="width=1200, height=1600"/.test(
  await readFile(`${out2}/OEBPS/summary.xhtml`, 'utf8')));

/* ---------------------------------------------- open an epub back (SIGIL-like) */

await page.evaluate(() => {
  Array.from(document.querySelectorAll('.left-tabs button')).find((b) => /Book|Книга/.test(b.textContent)).click();
});
await new Promise((r) => setTimeout(r, 400));
const fileInput = await page.$('.book-head input[type=file]');
await fileInput.uploadFile(fixedPath);
await new Promise((r) => setTimeout(r, 4000));
const reopened = await page.evaluate(() => ({
  name: document.querySelector('.design-name')?.textContent.trim(),
  chapters: Array.from(document.querySelectorAll('.book-row-name')).map((e) => e.textContent),
  title: document.querySelector('.book-fields input')?.value,
  stageLen: document.querySelector('.stage-iframe').contentDocument.getElementById('bss-stage').innerText.length,
}));
check('a .epub can be opened for editing', reopened.chapters.length === 4 && reopened.title === 'Housing After the Boom',
  `“${reopened.name}”, ${reopened.chapters.length} chapters → ${reopened.chapters.join(' / ')}`);
check('opened chapters render their text', reopened.stageLen > 10, `${reopened.stageLen} characters on the stage`);
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await page.screenshot({ path: '/home/user/ReslexCMS/shots/44-epub-opened.png' });
await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
