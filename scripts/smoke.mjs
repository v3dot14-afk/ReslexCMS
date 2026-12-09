// Smoke test: model round-trips, CMS, history, templates and UI mount.
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost:5173/',
  pretendToBeVisual: true,
});

const g = globalThis;
g.window = dom.window;
g.document = dom.window.document;
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true });
g.localStorage = dom.window.localStorage;
g.DOMParser = dom.window.DOMParser;
g.MouseEvent = dom.window.MouseEvent;
g.KeyboardEvent = dom.window.KeyboardEvent;
g.Event = dom.window.Event;
g.CustomEvent = dom.window.CustomEvent;
g.getComputedStyle = dom.window.getComputedStyle;
g.requestAnimationFrame = (cb) => setTimeout(cb, 0);
g.cancelAnimationFrame = (id) => clearTimeout(id);
g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
g.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
g.IS_REACT_ACT_ENVIRONMENT = true;

// silence React act() environment warnings — we flush updates manually
const origError = console.error;
console.error = (...args) => {
  const first = String(args[0] ?? '');
  if (first.includes('act(') || first.includes('wrapped in act') || first.includes('ReactDOM')) return;
  origError(...args);
};

let passed = 0;
let failed = 0;
function ok(cond, name) {
  if (cond) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.error(`  ✗ ${name}`); }
}

let storeMod = null;
const activeRoot = () => {
  const s = storeMod.getState();
  const p = s.project.pages.find((x) => x.id === s.project.activePageId) || s.project.pages[0];
  return p.root;
};

async function main() {
  /* ---------------------------------------------------------- model */
  console.log('\n[model]');
  const model = await import('../src/model.js');
  const used = new Set();
  const html = `<div class="container"><div class="row"><div class="col-md-6"><h1 id="hero">Hi <strong>there</strong></h1></div><div class="col-md-6"><img src="x.png" alt="x"></div></div></div>`;
  const { nodes } = model.parseHtml(html, used);
  ok(nodes.length === 1 && nodes[0].tag === 'div', 'parse root element');
  const hero = model.findNode(nodes[0], 'hero');
  ok(hero && hero.tag === 'h1' && hero.id === 'hero', 'author id preserved as model id');
  const out = model.serializeNode(nodes[0], { mode: 'model', pretty: true });
  ok(out.includes('class="container"') && out.includes('<strong') && out.includes('there</strong>'), 'serialize roundtrip keeps structure');
  ok(out.includes('data-rid='), 'data-rid emitted');

  const round2 = model.parseHtml(out, new Set()).nodes[0];
  ok(model.listElements(round2).length === model.listElements(nodes[0]).length, 'double roundtrip stable');

  // styles → css
  hero.styles.base.color = '#ff0000';
  hero.styles.md['font-size'] = '24px';
  hero.styles.hover.opacity = '0.8';
  const css = model.generateCss(nodes[0]);
  ok(css.includes('[data-rid="hero"]') && css.includes('color: #ff0000'), 'base rule generated');
  ok(css.includes('@media (min-width: 768px)'), 'breakpoint media query generated');
  ok(css.includes('[data-rid="hero"]:hover'), 'hover pseudo generated');

  /* ---------------------------------------------------------- cms / markdown */
  console.log('\n[cms]');
  const cms = await import('../src/cms.js');
  const md = cms.mdToHtml('# Title\n\nSome **bold** and [link](https://x.dev)\n\n- one\n- two');
  ok(md.includes('<h1>Title</h1>') && md.includes('<strong>bold</strong>') && md.includes('<ul>'), 'markdown renders');

  /* ---------------------------------------------------------- render / export */
  console.log('\n[render]');
  const render = await import('../src/render.js');
  const store = await import('../src/store.js');
  storeMod = store;

  // build a project with a CMS loop
  const { applyTemplate } = await import('../src/toolbar/TopBar.jsx');
  applyTemplate('blog-cms');
  let project = store.getState().project;
  ok(project.pages.length === 2, 'blog template has 2 pages');
  ok(project.cms.collections.length === 1 && project.cms.collections[0].items.length === 3, 'cms collection created with items');

  const blogPage = project.pages[0];
  const doc = render.buildDocument(blogPage, project, { cdn: true });
  ok(doc.includes('<!doctype html>'), 'document has doctype');
  ok(doc.includes('bootswatch'), 'cdn theme link used');
  ok(doc.includes('Designing with constraints'), 'loop expanded with first item');
  ok(doc.includes('A guide to responsive grids'), 'loop expanded with second item');
  ok(doc.includes('bss-loop-item'), 'loop wrapper emitted');
  const loopCount = (doc.match(/bss-loop-item/g) || []).length;
  ok(loopCount === 3, `3 loop items rendered (got ${loopCount})`);

  const artPage = project.pages[1];
  const artDoc = render.buildDocument(artPage, project, {});
  ok(artDoc.includes('Designing with constraints'), 'article page bound text resolved');

  /* ---------------------------------------------------------- history */
  console.log('\n[history]');
  store.replaceProject({
    version: 1, name: 'T', theme: 'flatly', font: '', pages: [], activePageId: null,
    cms: { collections: [] }, customCss: '', customJs: {}, settings: {}, images: [],
  });
  const { makePage } = store;
  const page = makePage('Home', 'index.html');
  store.getState().project.pages.push(page);
  store.getState().project.activePageId = page.id;
  // direct mutation not via commit — rebuild state properly:
  store.replaceProject({
    version: 1, name: 'T', theme: 'flatly', font: '', pages: [page], activePageId: page.id,
    cms: { collections: [] }, customCss: '', customJs: '', settings: {}, images: [],
  });

  const { nodes: n2 } = model.parseHtml('<section class="py-5"><p>Hello</p></section>', new Set());
  store.insertNodes(n2, page.id, null);
  ok(model.listElements(store.getState().project.pages[0].root).length >= 2, 'insertNodes adds elements');
  const afterInsert = model.listElements(store.getState().project.pages[0].root).length;
  store.undo();
  ok(model.listElements(store.getState().project.pages[0].root).length < afterInsert, 'undo removes insertion');
  store.redo();
  ok(model.listElements(store.getState().project.pages[0].root).length === afterInsert, 'redo restores insertion');

  const firstEl = model.listElements(store.getState().project.pages[0].root)[0];
  store.updateNode(firstEl.id, (n) => { n.class = 'changed'; }, { label: 'x' });
  ok(model.findNode(store.getState().project.pages[0].root, firstEl.id).class === 'changed', 'updateNode works');
  store.undo();
  ok(model.findNode(store.getState().project.pages[0].root, firstEl.id).class !== 'changed', 'undo updateNode');

  /* ---------------------------------------------------------- components data */
  console.log('\n[data]');
  const { ALL_COMPONENTS } = await import('../src/data/components.js');
  const { BLOCKS } = await import('../src/data/blocks.js');
  ok(ALL_COMPONENTS.length > 150, `component catalog (${ALL_COMPONENTS.length})`);
  ok(BLOCKS.length > 30, `block catalog (${BLOCKS.length})`);
  // every snippet must parse
  let parseFails = 0;
  for (const item of [...ALL_COMPONENTS, ...BLOCKS]) {
    try {
      const r = model.parseHtml(item.html, new Set());
      if (!r.nodes.length) parseFails++;
    } catch { parseFails++; }
  }
  ok(parseFails === 0, `all snippets parse (fails: ${parseFails})`);

  /* ---------------------------------------------------------- export */
  console.log('\n[export]');
  const exp = await import('../src/export.js');
  ok(typeof exp.exportDesign === 'function', 'export module loads');

  /* ---------------------------------------------------------- UI mount */
  console.log('\n[ui]');
  const React = (await import('react')).default;
  const { createRoot } = await import('react-dom/client');
  const { flushSync } = await import('react-dom');
  const App = (await import('../src/App.jsx')).default;

  const root = createRoot(document.getElementById('root'));
  flushSync(() => root.render(React.createElement(App)));
  await new Promise((r) => setTimeout(r, 80));

  ok(document.querySelector('.topbar'), 'topbar rendered');
  ok(document.querySelector('.stage-iframe'), 'stage iframe mounted');
  ok(document.querySelector('.left-col'), 'left panel rendered');
  ok(document.querySelector('.right-col'), 'right panel rendered');
  ok(document.querySelectorAll('.lib-tile').length > 20, `component tiles rendered (${document.querySelectorAll('.lib-tile').length})`);
  ok(document.querySelector('.design-name'), 'design name shown');

  // switch to blocks tab
  const blockTab = Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Blocks'));
  flushSync(() => blockTab.click());
  await new Promise((r) => setTimeout(r, 30));
  ok(document.querySelectorAll('.lib-tile').length > 15, 'blocks tab renders tiles');

  // insert a component by clicking a tile (back to components first)
  const compTab = Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Components'));
  flushSync(() => compTab.click());
  await new Promise((r) => setTimeout(r, 30));
  const before = model.listElements(activeRoot()).length;
  const tile = document.querySelector('.lib-tile');
  flushSync(() => tile.click());
  await new Promise((r) => setTimeout(r, 30));
  const after = model.listElements(activeRoot()).length;
  ok(after > before, `clicking tile inserts component (${before} → ${after})`);

  // undo the insert via keyboard
  const ev = new dom.window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true });
  flushSync(() => window.dispatchEvent(ev));
  await new Promise((r) => setTimeout(r, 30));
  const undone = model.listElements(activeRoot()).length;
  ok(undone === before, `Ctrl+Z undoes insert (${undone} vs ${before})`);

  // open CMS dialog
  const cmsBtn = Array.from(document.querySelectorAll('.topbar button')).find((b) => b.textContent.includes('CMS'));
  flushSync(() => cmsBtn.click());
  await new Promise((r) => setTimeout(r, 30));
  ok(document.querySelector('.cms-layout'), 'CMS dialog opens');
  const closeBtn = document.querySelector('.modal-x');
  flushSync(() => closeBtn.click());
  await new Promise((r) => setTimeout(r, 30));
  ok(!document.querySelector('.cms-layout'), 'CMS dialog closes');

  // styles panel
  const styleTab = Array.from(document.querySelectorAll('.right-tabs button')).find((b) => b.textContent.includes('Style'));
  flushSync(() => styleTab.click());
  await new Promise((r) => setTimeout(r, 30));
  ok(document.querySelector('.right-body .panel') && (document.querySelector('.panel-style') || document.body.textContent.includes('No element selected')), 'style panel renders');

  console.log(`\n=== ${passed} passed, ${failed} failed ===`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('SMOKE FAILED:', e);
  process.exit(1);
});
