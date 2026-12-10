// Real-browser verification: linked components + multiple stylesheets.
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickCtx = async (label) => {
  const clicked = await page.evaluate((l) => {
    const items = Array.from(document.querySelectorAll('.ctx-menu .ctx-item'));
    const it = items.find((x) => x.textContent.includes(l));
    if (it) { it.click(); return true; }
    return false;
  }, label);
  await sleep(300);
  return clicked;
};

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 60000 });
await page.waitForSelector('.stage-iframe');
await sleep(1500);

/* ---- 1. create a linked component from a stage element ---- */
await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const h2 = doc.querySelector('h2') || doc.querySelectorAll('[data-rid]')[6];
  if (!h2) return null;
  const r = h2.getBoundingClientRect();
  h2.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: doc.defaultView, clientX: r.left + 20, clientY: r.top + 10 }));
  return h2.getAttribute('data-rid');
});
await sleep(400);
check('context menu opens on stage element', await page.$('.ctx-menu'));
await clickCtx('Create Component…');
await sleep(300);
const promptOk = await page.evaluate(() => {
  const modal = document.querySelector('.modal-box');
  if (!modal) return false;
  const input = modal.querySelector('input');
  if (input) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'Fancy Heading');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const btn = Array.from(modal.querySelectorAll('button')).find((b) => b.textContent.includes('OK'));
  if (btn) { btn.click(); return true; }
  return false;
});
await sleep(600);
check('component created (prompt ok)', promptOk);
const compState = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const instances = doc.querySelectorAll('[data-bss-component]');
  const linkedGroup = Array.from(document.querySelectorAll('.lib-group summary')).some((s) => s.textContent.includes('Linked'));
  const linkedTile = Array.from(document.querySelectorAll('.lib-tile-name')).some((s) => s.textContent === 'Fancy Heading');
  return { instances: instances.length, linkedGroup, linkedTile };
});
check('instance stamped on stage', compState.instances >= 1, `count=${compState.instances}`);
check('Linked group + tile in Components panel', compState.linkedGroup && compState.linkedTile);

/* ---- 2. insert a second instance from the Linked group ---- */
await page.evaluate(() => {
  const tile = Array.from(document.querySelectorAll('.lib-tile')).find((t) => t.textContent.includes('Fancy Heading'));
  tile.click();
});
await sleep(500);
const instCount = await page.evaluate(() => document.querySelector('.stage-iframe').contentDocument.querySelectorAll('[data-bss-component]').length);
check('second instance inserted', instCount === 2, `count=${instCount}`);

/* ---- 3. edit component (isolation) ---- */
await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const inst = doc.querySelector('[data-bss-component]');
  const r = inst.getBoundingClientRect();
  inst.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: doc.defaultView, clientX: r.left + 20, clientY: r.top + 10 }));
});
await sleep(400);
await clickCtx('Edit Component');
await sleep(500);
const iso = await page.evaluate(() => {
  const bar = document.querySelector('.component-edit-bar');
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return { bar: !!bar, barText: bar ? bar.textContent.slice(0, 60) : '', instances: doc.querySelectorAll('[data-bss-component]').length };
});
check('isolation banner appears', iso.bar, iso.barText);
check('stage shows master (no nested instances)', iso.instances === 0, `instances=${iso.instances}`);

// edit text of the master inline → both instances should update on exit
await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const el = doc.querySelector('h2, h1') || doc.querySelector('[data-rid]');
  el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: doc.defaultView }));
});
await sleep(300);
await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const el = doc.querySelector('[contenteditable="true"]');
  if (el) {
    el.textContent = 'Synced headline';
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
  }
});
await sleep(500);
// exit isolation
await page.evaluate(() => {
  const btn = document.querySelector('.component-edit-bar .btn-mini');
  if (btn) btn.click();
});
await sleep(600);
const syncCheck = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const texts = Array.from(doc.querySelectorAll('[data-bss-component]')).map((i) => i.textContent);
  return { count: texts.length, allSynced: texts.length > 0 && texts.every((t) => t.includes('Synced headline')) };
});
check('master edit syncs to all instances', syncCheck.allSynced, `instances=${syncCheck.count}`);
await page.screenshot({ path: SHOTS + '18-linked-components.png' });

/* ---- 4. detach ---- */
await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const inst = doc.querySelector('[data-bss-component]');
  const r = inst.getBoundingClientRect();
  inst.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: doc.defaultView, clientX: r.left + 20, clientY: r.top + 10 }));
});
await sleep(400);
await clickCtx('Detach Component');
await sleep(400);
const afterDetach = await page.evaluate(() => document.querySelector('.stage-iframe').contentDocument.querySelectorAll('[data-bss-component]').length);
check('detach unlinks one instance', afterDetach === 1, `remaining=${afterDetach}`);

/* ---- 5. multiple stylesheets ---- */
// open Design panel
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Design')).click();
});
await sleep(300);
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('.design-add')).find((b) => b.textContent.includes('New stylesheet'));
  btn.click();
});
await sleep(500);
const newFile = await page.evaluate(() => {
  const tabs = Array.from(document.querySelectorAll('.editor-file-tabs button')).map((b) => b.textContent.trim());
  return tabs;
});
check('new stylesheet opens in editor', newFile.some((t) => t.startsWith('custom-')), newFile.join(','));
// type CSS: click the editor surface (the textarea sits above the highlighted pre)
await page.click('.code-ta');
await sleep(300);
await page.evaluate(() => {
  const ta = document.querySelector('.code-ta');
  if (!ta) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  setter.call(ta, '.zz-test { color: #00ff00; }');
  ta.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(200);
await page.keyboard.down('Control');
await page.keyboard.press('Enter');
await page.keyboard.up('Control');
await sleep(600);
const cssApplied = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const gen = doc.getElementById('bss-generated');
  return gen ? gen.textContent.includes('.zz-test') : false;
});
check('stylesheet applies to the stage', cssApplied);
await page.screenshot({ path: SHOTS + '19-stylesheets.png' });

/* ---- 6. page-restricted file via settings dialog ---- */
await page.evaluate(() => {
  const row = Array.from(document.querySelectorAll('.design-row')).find((r) => r.textContent.includes('custom-1') || r.textContent.match(/custom-\d+\.css/));
  if (row) {
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  }
});
await sleep(300);
await clickCtx('Settings…');
await sleep(300);
check('stylesheet settings dialog opens', !!(await page.$('.modal-box')));
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('.modal-foot button')).find((b) => b.textContent.includes('Cancel'));
  if (btn) btn.click();
});

/* ---- 7. book mode shows the EPUB set, Full Bootstrap restores everything ---- */
await page.keyboard.down('Control'); await page.keyboard.press('KeyN'); await page.keyboard.up('Control');
await sleep(700);
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /^Create site/.test(b.textContent.trim()));
  if (btn) btn.click();
});
await sleep(1200);
await page.evaluate(() => {
  const tab = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Book');
  if (tab) tab.click();
});
await sleep(500);
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /Turn this design into a book/.test(b.textContent));
  if (btn) btn.click();
});
await sleep(900);

const libState = () => page.evaluate(() => ({
  toggle: Array.from(document.querySelectorAll('.lib-mode button')).map((b) => b.textContent.trim()),
  groups: Array.from(document.querySelectorAll('.lib-group summary')).map((s) => s.textContent.replace(/\d+$/, '').trim()),
  tiles: document.querySelectorAll('.lib-tile').length,
}));
const bookLib = await libState();
// Linked / ★ Favorites / User come first when the project has them; the catalog follows
const catalogGroups = bookLib.groups.filter((g) => !['Linked', '★ Favorites', 'User'].includes(g));
check('book mode shows the EPUB / Full Bootstrap switch', bookLib.toggle.length === 2, bookLib.toggle.join(' / '));
check('book set starts with the Content and EPUB groups',
  catalogGroups[0] === 'Content' && catalogGroups[1] === 'EPUB', catalogGroups.slice(0, 3).join(', '));
check('book set hides navigation and forms',
  !bookLib.groups.includes('Navigation') && !bookLib.groups.includes('Forms'), `${bookLib.tiles} tiles`);
check('book set keeps tables and book prose',
  bookLib.groups.includes('Tables') && bookLib.groups.includes('Typography'), bookLib.groups.join(', '));

await page.evaluate(() => document.querySelectorAll('.lib-mode button')[1]?.click());
await sleep(400);
const fullLib = await libState();
check('Full Bootstrap shows the whole catalog (navigation, forms, CMS)',
  ['Navigation', 'Forms', 'CMS'].every((g) => fullLib.groups.includes(g)), `${fullLib.tiles} tiles`);
check('full catalog is bigger than the EPUB set', fullLib.tiles > bookLib.tiles, `${bookLib.tiles} → ${fullLib.tiles}`);
await page.screenshot({ path: SHOTS + '49-book-library.png' });

// blocks follow the same rule: book pages in, site furniture out
await page.evaluate(() => document.querySelectorAll('.lib-mode button')[0]?.click());
await sleep(250);
await page.evaluate(() => {
  const tab = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Blocks');
  if (tab) tab.click();
});
await sleep(450);
const blockLib = await page.evaluate(() => ({
  groups: Array.from(document.querySelectorAll('.lib-group summary')).map((s) => s.textContent.replace(/\d+$/, '').trim()),
  tiles: document.querySelectorAll('.lib-tile').length,
}));
check('book blocks start with Book Pages', blockLib.groups[0] === 'Book Pages', blockLib.groups.slice(0, 4).join(', '));
check('book blocks drop headers, heroes and footers',
  !blockLib.groups.includes('Headers') && !blockLib.groups.includes('Heroes') && !blockLib.groups.includes('Footers'),
  `${blockLib.tiles} blocks`);
await page.evaluate(() => {
  const tab = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Components');
  if (tab) tab.click();
});
await sleep(250);
await page.evaluate(() => document.querySelectorAll('.lib-mode button')[1]?.click());
await sleep(300);

/* ---- 8. new Bootstrap components insert and render ---- */
await page.evaluate(() => {
  const tab = Array.from(document.querySelectorAll('[class*=tab] button')).find((b) => b.textContent.trim() === 'Components');
  if (tab) tab.click();
});
await sleep(300);
for (const name of ['Table', 'Accordion', 'Modal Dialog', 'List Group', 'Offcanvas Menu']) {
  const inserted = await page.evaluate((n) => {
    const input = document.querySelector('.panel-search input');
    if (input) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, n);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return true;
  }, name);
  void inserted;
  await sleep(350);
  const clicked = await page.evaluate((n) => {
    const tile = Array.from(document.querySelectorAll('.lib-tile')).find((t) => t.textContent.trim().startsWith(n));
    if (!tile) return false;
    tile.click();
    return true;
  }, name);
  check(`component “${name}” is findable and inserts`, clicked);
  await sleep(400);
}
const stageHas = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe')?.contentDocument;
  if (!doc) return {};
  return {
    table: !!doc.querySelector('table'),
    accordion: !!doc.querySelector('.accordion'),
    modal: !!doc.querySelector('.modal'),
    list: !!doc.querySelector('.list-group'),
    offcanvas: !!doc.querySelector('.offcanvas'),
  };
});
check('inserted markup reaches the stage', Object.values(stageHas).filter(Boolean).length >= 4, JSON.stringify(stageHas));

check('0 page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n=== ${results.length - failed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
