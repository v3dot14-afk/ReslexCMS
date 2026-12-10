// Structural EPUB check — the things an e-reader (and epubcheck) complain about:
//   * every file is well-formed XML and every manifest item exists
//   * the spine only references manifest ids; the cover page is reachable
//   * dc:identifier, NCX dtb:uid and the identifier grammar agree
//   * every internal href (nav, NCX, chapters, index) resolves to a real
//     file and, when it has a fragment, to a real id
//   * per-page fixed layout reaches the manifest and the chapter CSS
// The archive is produced by the app itself, so this is the real output.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

const URL = process.env.APP_URL || 'http://localhost:5173/';
const DL = '/tmp/epub-struct-dl';
const OUT = '/tmp/epub-struct-out';

const results = [];
const check = (name, ok, extra = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ` — ${extra}` : ''}`);
};

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1500, height: 1000 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2200);

fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const client = await page.createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });

// a book with a subject index (the most demanding export we have)
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await sleep(2500);
await page.evaluate(() => Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Novel')).click());
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
await page.evaluate(() => Array.from(document.querySelectorAll('.pages-pick-actions button')).find((b) => /4 pages|whole book/i.test(b.textContent))?.click());
await sleep(2400);
await page.evaluate(() => [...document.querySelectorAll('[class*=tab] button')].find((b) => b.textContent.trim() === 'Outline')?.click());
await sleep(500);
await page.evaluate(() => [...document.querySelectorAll('.outline-switch button')].find((b) => /Index/.test(b.textContent))?.click());
await sleep(600);
await page.evaluate(() => [...document.querySelectorAll('.index-bar button, .index-foot button')].find((b) => /Собрать|Build/.test(b.textContent))?.click());
await sleep(1800);

// make one page fixed-layout so the per-page rule is exercised
await page.evaluate(() => [...document.querySelectorAll('[class*=tab] button')].find((b) => b.textContent.trim() === 'Book')?.click());
await sleep(600);
const fixedSet = await page.evaluate(() => {
  const row = [...document.querySelectorAll('.book-row')].find((r) => /chapter one/i.test(r.textContent));
  const btn = row?.querySelectorAll('button')[1];
  if (!btn) return false;
  btn.click();
  return true;
});
void fixedSet;
await sleep(700);

await page.evaluate(() => [...document.querySelectorAll('.topbar button')].find((b) => /Export/.test(b.textContent))?.click());
await sleep(700);
await page.evaluate(() => [...document.querySelectorAll('.modal-box button, .modal-foot button')].find((b) => /epub/i.test(b.textContent))?.click());
await sleep(7000);
const file = fs.readdirSync(DL).find((f) => f.endsWith('.epub'));
check('the book exports as .epub', !!file, file || 'nothing downloaded');

if (file) {
  execFileSync('unzip', ['-o', '-q', path.join(DL, file), '-d', OUT]);
  const files = [];
  const walkDir = (dir, prefix = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walkDir(path.join(dir, entry.name), `${prefix}${entry.name}/`);
      else files.push(`${prefix}${entry.name}`);
    }
  };
  walkDir(OUT);
  const read = (rel) => fs.readFileSync(path.join(OUT, rel), 'utf8');
  const xmlFiles = files.filter((f) => /\.(opf|ncx|xhtml|xml)$/.test(f));
  const broken = xmlFiles.filter((f) => XMLValidator.validate(read(f)) !== true);
  check('every XML file is well-formed', broken.length === 0, broken.slice(0, 3).join(', ') || `${xmlFiles.length} files`);

  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', preserveOrder: false, isArray: (name) => ['item', 'itemref', 'navPoint', 'reference'].includes(name) });
  const opf = parser.parse(read('OEBPS/content.opf')).package;
  const meta = opf.metadata;
  const items = opf.manifest.item;
  const ids = new Set(items.map((i) => i['@id']));
  const missingFiles = items.filter((i) => !files.includes(`OEBPS/${i['@href']}`) && i['@href'] !== 'toc.ncx' ? !files.includes(`OEBPS/${i['@href']}`) : false)
    .map((i) => i['@href']);
  check('every manifest item exists in the archive', missingFiles.length === 0, missingFiles.join(', ') || `${items.length} items`);
  const spine = (opf.spine.itemref || []).map((r) => r['@idref']);
  check('the spine only references manifest ids', spine.every((id) => ids.has(id)), spine.join(' '));
  check('the visible cover page is in the spine and the manifest',
    !files.includes('OEBPS/cover.xhtml')
    || (spine.includes('page-cover-xhtml') && ids.has('page-cover-xhtml')),
    files.includes('OEBPS/cover.xhtml') ? spine.slice(0, 2).join(', ') : 'no cover page');

  const identifier = String(meta['dc:identifier']?.['#text'] ?? meta['dc:identifier'] ?? '');
  check('dc:identifier is a valid urn', /^urn:(uuid:[0-9a-f-]{36}|isbn:\d{13})$/i.test(identifier), identifier);
  // A cover *image* is optional (a text-only cover page is fine); when one is
  // declared it must carry properties="cover-image" and the EPUB 2 <meta
  // name="cover"> must name that manifest item — otherwise shelves show no cover.
  const metaList = Array.isArray(meta.meta) ? meta.meta : meta.meta ? [meta.meta] : [];
  const coverMeta = metaList.find((m) => m['@name'] === 'cover');
  const coverId = coverMeta ? String(coverMeta['@content']) : '';
  const coverImageItems = items.filter((i) => /cover-image/.test(i['@properties'] || ''));
  check('the cover image and its EPUB 2 meta agree',
    coverImageItems.length === 0
      ? !coverId
      : coverImageItems.length === 1 && coverId === coverImageItems[0]['@id'] && ids.has(coverId),
    coverImageItems.length ? `${coverImageItems[0]['@href']} = ${coverId}` : 'no cover image (text cover)');

  const ncx = parser.parse(read('OEBPS/toc.ncx')).ncx;
  const navPoints = ncx.navMap.navPoint || [];
  check('the NCX has navigation points', navPoints.length >= 4, `${navPoints.length} points`);
  check('every NCX point has a unique id and a contiguous playOrder',
    new Set(navPoints.map((p) => p['@id'])).size === navPoints.length
    && navPoints.every((p, i) => Number(p['@playOrder']) === i + 1 || navPoints.length < 2),
    navPoints.map((p) => `${p['@id']}:${p['@playOrder']}`).slice(0, 4).join(' '));
  check('the NCX uid is the package identifier', String(ncx.head.meta.find((m) => m['@name'] === 'dtb:uid')['@content']) === identifier,
    String(ncx.head.meta.find((m) => m['@name'] === 'dtb:uid')['@content']));

  // every internal link resolves: file exists, and #fragment exists in that file
  const allHrefs = [];
  for (const f of files.filter((x) => /\.(xhtml|ncx)$/.test(x))) {
    const body = read(f);
    for (const m of body.matchAll(/href="([^"]+)"/g)) allHrefs.push({ from: f, href: m[1] });
    for (const m of body.matchAll(/<content src="([^"]+)"/g)) allHrefs.push({ from: f, href: m[1] });
  }
  const internal = allHrefs.filter((h) => !/^(https?:|mailto:|tel:|data:)/i.test(h.href));
  const deadFiles = internal.filter((h) => {
    const [filePart] = h.href.split('#');
    return filePart && !files.includes(`OEBPS/${filePart}`);
  });
  check('every internal link points at a file in the archive', deadFiles.length === 0,
    deadFiles.slice(0, 3).map((h) => `${h.from}→${h.href}`).join(', ') || `${internal.length} links`);
  const deadFragments = internal.filter((h) => {
    const [filePart, frag] = h.href.split('#');
    if (!frag) return false;
    const target = filePart ? `OEBPS/${filePart}` : h.from;
    if (!files.includes(target)) return false;
    return !new RegExp(`id="${frag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(read(target));
  });
  check('every #fragment exists in its target chapter', deadFragments.length === 0,
    deadFragments.slice(0, 3).map((h) => `${h.from}→${h.href}`).join(', ') || 'all anchors resolve');

  // fixed layout: a page marked fixed must carry the property and its page box
  const fixedItems = items.filter((i) => /pre-paginated/.test(i['@properties'] || ''));
  check('a fixed page declares pre-paginated in the manifest', fixedItems.length >= 1,
    fixedItems.map((i) => i['@href']).join(', ') || 'none');
  if (fixedItems.length) {
    const fixedDoc = read(`OEBPS/${fixedItems[0]['@href']}`);
    check('the fixed page carries its own page box', /width:\s*\d+px;\s*height:\s*\d+px/.test(fixedDoc)
      && /name="viewport" content="width=\d+/.test(fixedDoc), fixedItems[0]['@href']);
  }

  // the reflowable chapters must NOT be locked to a page box
  const reflow = items.filter((i) => /chapter/.test(i['@href']) && !/pre-paginated/.test(i['@properties'] || ''));
  check('reflowable chapters are not locked to a fixed box',
    reflow.every((i) => !/name="viewport" content="width=\d+/.test(read(`OEBPS/${i['@href']}`))),
    reflow.map((i) => i['@href']).join(', ') || 'all fixed');

  check('mimetype is stored first and uncompressed',
    (() => {
      const head = fs.readFileSync(path.join(DL, file)).subarray(0, 60).toString('latin1');
      return head.includes('mimetype') && head.includes('application/epub+zip');
    })());

  // print a compact report so a failure is diagnosable from the log alone
  console.log('\narchive:', files.length, 'files ·', items.length, 'manifest items ·', spine.length, 'spine entries');
}

check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n=== ${results.length - failed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
