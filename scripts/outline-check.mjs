// Outline & index editors, end to end:
//   - the pure outline engine (sections, moving a section, heading ranks)
//   - the panel: the ⋮ menu renames/promotes/moves, "Сделать якорем" produces a
//     working link, and the index editor opens occurrences and edits "см."
// Everything here is behaviour a user can see, not just markup.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import {
  sectionNodes, moveSection, moveSectionBy, setHeadingLevel, renameHeading,
  anchorForText, takenIds, termHealth,
} from '../src/outline-edit.js';

const URL = process.env.APP_URL || 'http://localhost:5173/';
const SHOTS = '/home/user/ReslexCMS/shots/';

const results = [];
const check = (name, ok, extra = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ` — ${extra}` : ''}`);
};

/* ------------------------------------------------------------ 1. the engine */

const t = (id, text) => ({ id, text });
const el = (id, tag, kids = []) => ({ id, tag, children: kids });
const pageTree = () => ({
  id: 'rxroot',
  children: [
    el('h1a', 'h1', [t('t1', 'Alpha')]),
    el('pa', 'p', [t('t2', 'alpha')]),
    el('h2a', 'h2', [t('t3', 'Alpha sub')]),
    el('pa2', 'p', [t('t4', 'sub')]),
    el('h1b', 'h1', [t('t5', 'Beta')]),
    el('pb', 'p', [t('t6', 'beta')]),
  ],
});
const order = (root) => root.children.map((c) => c.id).join(',');

check('a section is its heading plus everything up to the next same-or-higher heading',
  sectionNodes(pageTree(), 'h1a').map((n) => n.id).join(',') === 'h1a,pa,h2a,pa2',
  sectionNodes(pageTree(), 'h1a').map((n) => n.id).join(','));
check('a nested heading does not own the following section',
  sectionNodes(pageTree(), 'h2a').map((n) => n.id).join(',') === 'h2a,pa2');

const moved = pageTree();
check('a section can be moved as a block', moveSection(moved, 'h1a', 'pb') && order(moved) === 'h1b,h1a,pa,h2a,pa2,pb', order(moved));
check('a section cannot be dropped into itself', moveSection(pageTree(), 'h1a', 'pa') === false);

const up = pageTree();
check('“move up” lifts the heading and its content above the previous section',
  moveSectionBy(up, 'h1b', -1) && order(up) === 'h1b,pb,h1a,pa,h2a,pa2', order(up));
const down = pageTree();
check('“move down” lands after the next section, content included',
  moveSectionBy(down, 'h1a', 1) && order(down) === 'h1b,pb,h1a,pa,h2a,pa2', order(down));
check('the last section cannot move down', moveSectionBy(pageTree(), 'h1b', 1) === false);

const h = el('h', 'h2', [t('th', 'Title')]);
check('a heading can be demoted and promoted', setHeadingLevel(h, 1) && h.tag === 'h3' && setHeadingLevel(h, -1) && h.tag === 'h2');
check('levels stop at h1 and h6', (() => {
  const a = el('a', 'h1', [t('x', 'x')]);
  const b = el('b', 'h6', [t('y', 'y')]);
  return setHeadingLevel(a, -1) === false && setHeadingLevel(b, 1) === false;
})());

check('anchors are readable slugs', anchorForText('Harbour at dawn!') === 'harbour-at-dawn'
  && anchorForText('  ') === 'section', `${anchorForText('Harbour at dawn!')}, ${anchorForText('  ')}`);
check('renaming a heading keeps its single text node',
  renameHeading(h, '  New title ') && h.children.length === 1 && h.children[0].text === 'New title');
const pagesForIds = [{ root: { id: 'rxroot', children: [el('rxdiv', 'div', [t('t1', 'x')])] } }];
pagesForIds[0].root.children[0].attrs = { id: 'features' };
check('taken ids ignore the page wrapper', [...takenIds(pagesForIds)].join(',') === 'features',
  [...takenIds(pagesForIds)].join(','));
check('the term check names missing "см." targets',
  termHealth([{ key: 'a', term: 'A', see: 'Z', entries: [{ sub: 'x' }] }])[0].problems.length === 2,
  termHealth([{ key: 'a', term: 'A', see: 'Z', entries: [{ sub: 'x' }] }])[0].problems.map((p) => p.kind).join(', '));

/* --------------------------------------------------------------- 2. the app */

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1500, height: 1000 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2200);

// a site from a template gives us headings, links and a real page tree
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await sleep(2500);
await page.evaluate(() => Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Digital Agency')).click());
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
await page.evaluate(() => Array.from(document.querySelectorAll('.pages-pick-actions button')).find((b) => /^Create\b/.test(b.textContent.trim())).click());
await sleep(1800);

// Outline lives in book mode: turn this website into a book from the File menu
check('a website has no Book or Outline tab before it becomes a book',
  await page.evaluate(() => document.querySelectorAll('.left-tabs .bi-book').length === 0));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar-left .menu-label')).find((b) => /File|Файл/.test(b.textContent)).click();
});
await sleep(300);
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.menu-item')).find((b) => /Turn this site into a book|Превратить этот сайт/.test(b.textContent))?.click();
});
await sleep(1500);
await page.evaluate(() => Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Outline')).click());
await sleep(600);

const heads = () => page.evaluate(() => [...document.querySelectorAll('.outline-item .outline-row')].map((r) => ({
  text: (r.querySelector('.outline-text')?.textContent || '').trim(),
  tag: (r.querySelector('.outline-tag')?.textContent || '').trim(),
  subs: (r.querySelector('.outline-sub-count')?.textContent || '').trim(),
})));
const stageHeads = () => page.evaluate(() => [...document.querySelector('.stage-iframe').contentDocument.querySelectorAll('h1,h2,h3,h4,h5,h6')]
  .map((h) => ({ tag: h.tagName.toLowerCase(), text: h.textContent.trim() })));

const outline = await heads();
check('the outline lists the page headings', outline.length >= 5, `${outline.length} headings`);
check('each heading shows the size of its section', outline.some((h) => h.subs), outline.map((h) => `${h.tag}:${h.subs || 0}`).slice(0, 6).join(' '));
check('every heading row has its own menu', await page.evaluate(() => document.querySelectorAll('.outline-more').length === document.querySelectorAll('.outline-item').length));

const openMenu = async (index) => {
  await page.evaluate((i) => document.querySelectorAll('.outline-item .outline-more')[i].click(), index);
  await sleep(400);
  return page.evaluate(() => [...document.querySelectorAll('.ctx-item')].map((b) => b.textContent.trim()));
};
const pickMenu = async (label) => {
  const ok = await page.evaluate((l) => {
    const re = new RegExp(l);
    const b = [...document.querySelectorAll('.ctx-item')].find((x) => re.test(x.textContent));
    if (b) b.click();
    return !!b;
  }, label);
  await sleep(700);
  return ok;
};

const menu = await openMenu(1);
check('the heading menu explains itself in plain words',
  menu.some((m) => /Rename|Переименовать/.test(m)) && menu.some((m) => /Promote|Повысить/.test(m))
  && menu.some((m) => /Move section up|Поднять раздел/.test(m)) && menu.some((m) => /anchor|якор/i.test(m)),
  menu.length ? menu.slice(1, 5).join(' · ') : 'no menu');
await page.screenshot({ path: SHOTS + '58-outline-menu.png' });

// demote → the stage heading changes tag, promote → back
const beforeDemote = (await heads())[1];
await pickMenu('Demote|Понизить');
const afterDemote = (await heads())[1];
check('demoting a heading works on the page, not just in the list',
  Number(afterDemote.tag.slice(1)) === Number(beforeDemote.tag.slice(1)) + 1,
  `${beforeDemote.tag} → ${afterDemote.tag}`);
const stageAfterDemote = (await stageHeads()).find((h) => h.text === beforeDemote.text);
check('the stage shows the new heading level', stageAfterDemote?.tag === afterDemote.tag, stageAfterDemote?.tag || 'heading missing');
await openMenu(1);
await pickMenu('Promote|Повысить');
check('promoting restores the level', (await heads())[1].tag === beforeDemote.tag, (await heads())[1].tag);

// move a whole section up
const stageBefore = (await stageHeads()).map((h) => h.text);
await openMenu(1);
await pickMenu('Move section up|Поднять раздел');
const stageAfter = (await stageHeads()).map((h) => h.text);
check('moving a section really reorders the page',
  stageBefore[0] !== stageAfter[0] && stageAfter.join('|') !== stageBefore.join('|'),
  `${stageBefore.slice(0, 2).join(' / ')} → ${stageAfter.slice(0, 2).join(' / ')}`);

// rename through the menu
const renameTarget = (await heads())[0];
await openMenu(0);
await pickMenu('Rename|Переименовать');
const prompt = await page.evaluate(() => {
  const box = document.querySelector('.modal-box');
  return box ? { caption: box.querySelector('label')?.textContent || '', value: box.querySelector('input')?.value || '', ok: [...box.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null;
});
check('the rename prompt opens with the current title filled in',
  !!prompt && prompt.value === renameTarget.text && prompt.ok.some((b) => /Rename|Переименовать/.test(b)),
  prompt ? `«${prompt.value}» → ${prompt.ok[prompt.ok.length - 1]}` : 'no dialog');
await page.evaluate(() => {
  const box = document.querySelector('.modal-box');
  const input = box.querySelector('input');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, 'Intro renamed');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  [...box.querySelectorAll('button')].find((b) => /Rename|Переименовать|Save|Сохранить|OK/.test(b.textContent)).click();
});
await sleep(700);
check('the renamed heading shows on the stage', (await stageHeads()).some((h) => h.text === 'Intro renamed'),
  (await stageHeads()).slice(0, 2).map((h) => h.text).join(' / '));

// one-click anchor + the link it produces
await openMenu(0);
const anchorLabel = await page.evaluate(() => [...document.querySelectorAll('.ctx-item')].map((b) => b.textContent.trim()).find((x) => /anchor|якор/i.test(x)) || '');
check('the menu offers a ready-made anchor', /#/.test(anchorLabel), anchorLabel);
await pickMenu('Make anchor|якор');
const anchorId = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const h = [...doc.querySelectorAll('h1,h2,h3')].find((x) => x.textContent.trim() === 'Intro renamed');
  return h ? h.id : '';
});
check('the heading really gets the id', anchorId === 'intro-renamed', anchorId || 'none');
await openMenu(0);
const withAnchor = await page.evaluate(() => [...document.querySelectorAll('.ctx-item')].map((b) => b.textContent.trim()));
check('an anchored heading offers its link for copying',
  withAnchor.some((m) => /Copy link|Скопировать ссылку/.test(m) && /#intro-renamed/.test(m)),
  withAnchor.find((m) => /Copy link|Скопировать ссылку/.test(m)) || '');
await page.screenshot({ path: SHOTS + '60-outline-anchor.png' });

/* ------------------------------------------------- 3. the index editor (book) */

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
await sleep(700);

const termRows = () => page.evaluate(() => [...document.querySelectorAll('.index-item')].map((r) => ({
  term: (r.querySelector('.index-term')?.textContent || '').trim(),
  meta: (r.querySelector('.index-meta')?.textContent || '').trim(),
  open: r.classList.contains('is-open'),
})));
const terms = await termRows();
check('the book index lists the marked terms', terms.length >= 8, `${terms.length} terms: ${terms.slice(0, 3).map((r) => r.term).join(', ')}`);

await page.evaluate(() => document.querySelector('.index-row-main').click());
await sleep(500);
const expanded = await page.evaluate(() => ({
  rows: document.querySelectorAll('.index-occ-row').length,
  pages: [...document.querySelectorAll('.index-occ-page')].map((e) => e.textContent.trim()),
  add: !!document.querySelector('.index-occ-add'),
}));
check('a term folds open into its occurrences', expanded.rows >= 1 && expanded.add,
  `${expanded.rows} occurrences on ${[...new Set(expanded.pages)].join(', ')}`);

const jumped = await page.evaluate(() => {
  document.querySelector('.index-occ-row')?.click();
  return true;
});
void jumped;
await sleep(2400);
const landed = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  const box = doc.querySelector('.bss-box.bss-sel');
  const view = doc.documentElement.clientHeight || doc.body.clientHeight;
  const r = box?.getBoundingClientRect();
  return { hasBox: !!box, inView: r ? r.top >= -2 && r.bottom <= view + 2 : false };
});
check('clicking an occurrence opens that spot in the text', landed.hasBox && landed.inView,
  landed.inView ? 'selected and in view' : 'not shown');

// "см." through the term menu
await page.evaluate(() => {
  const item = document.querySelector('.index-item');
  const btns = item.querySelectorAll('.pointer-go');
  btns[btns.length - 1].click();
});
await sleep(400);
const termMenu = await page.evaluate(() => [...document.querySelectorAll('.ctx-item')].map((b) => b.textContent.trim()));
check('the term menu offers the index operations',
  termMenu.some((m) => /Rename|Переименовать/.test(m)) && termMenu.some((m) => /See|См\./.test(m))
  && termMenu.some((m) => /Sub-entry|Подзапись/.test(m)),
  termMenu.join(' · '));
await pickMenu('See …|См\.');
const seePrompt = await page.evaluate(() => {
  const box = document.querySelector('.modal-box');
  return box ? [...box.querySelectorAll('button')].map((b) => b.textContent.trim()) : null;
});
check('the “see” prompt offers a Save button', !!seePrompt && seePrompt.some((b) => /Save|Сохранить/.test(b)), (seePrompt || []).join(' / '));
await page.evaluate(() => {
  const box = document.querySelector('.modal-box');
  const input = box.querySelector('input');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, 'Tide');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  [...box.querySelectorAll('button')].find((b) => /Save|Сохранить/.test(b.textContent)).click();
});
await sleep(800);
const withSee = await termRows();
check('the cross-reference shows up on the term', /See also Tide|см\. Tide/i.test(withSee[0].meta), `${withSee[0].term}: ${withSee[0].meta}`);
await page.screenshot({ path: SHOTS + '59-index-editor.png' });

check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n=== ${results.length - failed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
