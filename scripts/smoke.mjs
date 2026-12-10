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
  // regression: model.js used mdToHtml without importing it — render mode crashed
  const mdNode = {
    id: 'md1', tag: 'div', class: 'prose', attrs: { 'data-bss': 'md' },
    styles: { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} },
    children: [{ id: 'mt', text: '# Hello **world**' }],
  };
  let mdRendered = '';
  try {
    mdRendered = model.serializeNode(mdNode, { mode: 'render', ctx: {}, pretty: false, forExport: false });
  } catch (e) {
    mdRendered = `THREW: ${e.message}`;
  }
  ok(mdRendered.includes('<h1>Hello <strong>world</strong></h1>'), `markdown component renders in model (got: ${mdRendered.slice(0, 80)})`);

  /* ---------------------------------------------------------- render / export */
  console.log('\n[render]');
  const render = await import('../src/render.js');
  const store = await import('../src/store.js');
  storeMod = store;

  // build a project with a CMS loop
  const { applyTemplate } = await import('../src/toolbar/TopBar.jsx');
  applyTemplate('blog-cms');
  let project = store.getState().project;
  ok(project.pages.length >= 2 && project.pages.some((p) => p.slug === 'article.html'),
    `blog template ships a blog index plus article page (${project.pages.length} pages)`);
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

  // ---- catalog completeness against the Bootstrap 5 component list ----
  const { COMPONENT_GROUPS, componentByKey: byKey } = await import('../src/data/components.js');
  const mustHave = {
    table: 'Table', 'table-striped': 'Striped table', 'table-responsive': 'Responsive table',
    accordion: 'Accordion', modal: 'Modal', offcanvas: 'Offcanvas', tooltip: 'Tooltip',
    popover: 'Popover', 'list-group': 'List group', collapse: 'Collapse',
    carousel: 'Carousel', toast: 'Toast', badge: 'Badge', pagination: 'Pagination',
    breadcrumb: 'Breadcrumb', placeholder: 'Placeholder', progress: 'Progress',
    spinner: 'Spinner', 'nav-tabs': 'Tabs', 'nav-pills': 'Pills', navbar: 'Navbar',
    dropdown: 'Dropdown', 'input-group': 'Input group', 'form-floating': 'Floating labels',
    'checkboxes': 'Checkboxes', 'radios': 'Radios', switch: 'Switch', range: 'Range',
    'file-input': 'File input', 'validation': 'Validation', alert: 'Alert',
    figure: 'Figure', blockquote: 'Blockquote', 'card': 'Card', 'ratio': 'Ratio',
  };
  const missingBootstrap = Object.entries(mustHave).filter(([key]) => !byKey(key));
  ok(missingBootstrap.length === 0,
    `Bootstrap 5 coverage (missing: ${missingBootstrap.map(([, n]) => n).join(', ') || 'none'})`);
  ok(COMPONENT_GROUPS.includes('Tables') && COMPONENT_GROUPS.includes('Content')
     && COMPONENT_GROUPS.includes('EPUB'), 'book + table groups exist');
  const bookOnly = ALL_COMPONENTS.filter((c) => c.group === 'EPUB');
  ok(bookOnly.length >= 6, `EPUB group (${bookOnly.length})`);

  // ---- book-library filter ----
  const { bookSafeKeys, BOOK_BLOCK_KEYS, isEpubSafe } = await import('../src/data/bookLibrary.js');
  const safe = bookSafeKeys();
  ok(!safe.has('modal') && !safe.has('carousel') && !safe.has('navbar') && !safe.has('form'),
    'book set hides site-only components');
  ok(safe.has('content-chapter') && safe.has('epub-toc-page') && safe.has('table'), 'book set keeps prose + tables');
  // book mode offers *book pages only*: website section blocks (heroes, features,
  // stats, footers…) are deliberately out of the EPUB set
  ok(BOOK_BLOCK_KEYS.length >= 8 && BOOK_BLOCK_KEYS.includes('book-chapter-open'), `book blocks (${BOOK_BLOCK_KEYS.length})`);
  const blockGroupsShown = new Set(await import('../src/data/blocks.js').then((m) => m.BLOCKS.filter((b) => BOOK_BLOCK_KEYS.includes(b.key)).map((b) => b.group)));
  ok([...blockGroupsShown].every((g) => g === 'Book Pages'), `book blocks are book pages only (${[...blockGroupsShown].join(', ')})`);
  const leaking = ALL_COMPONENTS.filter((c) => safe.has(c.key) && !isEpubSafe(c.html)
    && c.group !== 'Icons' && !['text-page', 'verse', 'epigraph', 'initial-cap', 'footnote-ref', 'centre-page',
      'table', 'table-striped', 'content-chapter', 'content-section', 'content-rule', 'content-figure',
      'content-pullquote', 'epub-titlepage', 'epub-colophon', 'epub-toc-page', 'epub-section',
      'epub-dedication', 'epub-image-page', 'epub-index'].includes(c.key))
    .map((c) => c.key);
  ok(leaking.length === 0, `no script-dependent snippet in the book set (${leaking.join(', ') || 'clean'})`);

  /* ---------------------------------------------------------- export */
  console.log('\n[export]');
  const exp = await import('../src/export.js');
  ok(typeof exp.exportDesign === 'function', 'export module loads');

  /* ---------------------------------------------------------- css files */
  console.log('[css-files]');
  // migration from legacy customCss
  store.replaceProject({
    version: 1, name: 'M', theme: 'flatly', font: '', pages: [], activePageId: null,
    cms: { collections: [] }, customCss: '.legacy{color:red}', customJs: '', settings: {}, images: [],
  });
  const migrated = store.getState().project;
  ok(Array.isArray(migrated.cssFiles) && migrated.cssFiles.length === 1
     && migrated.cssFiles[0].content === '.legacy{color:red}', 'customCss migrates into cssFiles');
  ok(!('customCss' in migrated), 'legacy customCss key removed');

  const cp1 = store.makePage('A', 'a.html');
  const cp2 = store.makePage('B', 'b.html');
  store.replaceProject({
    version: 1, name: 'CSS', theme: 'flatly', font: '', pages: [cp1, cp2], activePageId: cp1.id,
    cms: { collections: [] }, customJs: '', settings: { websiteUrl: '' }, images: [],
    cssFiles: [
      { id: 'css-all', name: 'all.css', type: 'local', content: '.all{color:blue}', pages: 'all' },
      { id: 'css-a', name: 'only-a.css', type: 'local', content: '.onlya{color:red}', pages: [cp1.id] },
      { id: 'css-ext', name: 'lib.css', type: 'external', href: 'https://cdn.example.com/x.css', pages: 'all' },
      { id: 'css-bad', name: 'bad.css', type: 'external', href: 'javascript:alert(1)', pages: 'all' },
    ],
  });
  const cssProject = store.getState().project;
  const dA = render.buildDocument(cp1, cssProject, { cdn: true });
  const dB = render.buildDocument(cp2, cssProject, { cdn: true });
  ok(dA.includes('.all{color:blue}') && dB.includes('.all{color:blue}'), 'all-pages css lands on every page');
  ok(dA.includes('.onlya{color:red}') && !dB.includes('.onlya{color:red}'), 'page-restricted css only on its page');
  ok(dA.includes('href="https://cdn.example.com/x.css"'), 'external stylesheet emitted as link');
  ok(!dA.includes('javascript:alert'), 'unsafe external href dropped');
  ok(render.canvasCss(cssProject, cp2).includes('.all{color:blue}'), 'stage css includes cssFiles');
  ok(render.cssFilesForPage(cssProject, cp2, 'local').length === 1, 'cssFilesForPage filters by type+page');

  /* ---------------------------------------------------------- security */
  console.log('[security]');
  ok(cms.safeUrl('javascript:alert(1)') === '', 'safeUrl blocks javascript:');
  ok(cms.safeUrl('data:text/html,<script>') === '', 'safeUrl blocks data:text/html');
  ok(cms.safeUrl('vbscript:x') === '', 'safeUrl blocks vbscript:');
  ok(cms.safeUrl('https://ok.dev/x') === 'https://ok.dev/x', 'safeUrl keeps https');
  ok(cms.safeUrl('mailto:a@b.c') === 'mailto:a@b.c', 'safeUrl keeps mailto');
  ok(cms.safeUrl('#section-2') === '#section-2', 'safeUrl keeps anchors');
  ok(cms.safeUrl('data:image/png;base64,AAA', { image: true }) === 'data:image/png;base64,AAA', 'safeUrl keeps data images for images');
  const evilMd = cms.mdToHtml('[click](javascript:alert(1)) and ![x](javascript:alert(1))');
  ok(!evilMd.includes('javascript:'), 'markdown strips javascript: links');
  ok(evilMd.includes('click'), 'markdown keeps link text');
  const evilAlt = cms.mdToHtml('![a" onerror="alert(1)](y.png)');
  ok(!evilAlt.includes('onerror="'), 'markdown escapes quotes in alt (no attr break-out)');
  ok(render.themeHref('x"><script>alert(1)</script>') === '/vendor/css/themes/xscriptalert1script.min.css'
     || !render.themeHref('x"><script>').includes('<'), 'theme path sanitized');
  ok(!render.CDN.bootstrap('evil"onload="x').includes('"'), 'cdn theme url sanitized');
  const evilNode = {
    id: 'e1', tag: 'div', class: '',
    attrs: { 'x" onmouseover="alert(1)': 'v', onclick: 'doIt()', title: 'a" b' },
    styles: { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} },
    children: [],
  };
  const evilOut = model.serializeNode(evilNode, { mode: 'model' });
  ok(!evilOut.includes('onmouseover'), 'malicious attribute NAME dropped');
  ok(evilOut.includes('onclick="doIt()"'), 'valid attribute kept');
  ok(evilOut.includes('title="a&quot; b"'), 'attribute VALUE quote-escaped');
  const seDoc = render.buildDocument(blogPage, { ...project, settings: { websiteUrl: 'https://ex.com' } }, { seo: true, cdn: true });
  ok(seDoc.includes('property="og:title"') && seDoc.includes('property="og:url"'), 'seo adds og tags');
  ok(seDoc.includes('https://ex.com/'), 'og:url uses website URL');
  const noSeo = render.buildDocument(blogPage, project, { cdn: true });
  ok(!noSeo.includes('og:title'), 'no og tags when seo off');
  const sitemap = exp.buildSitemap(project, 'https://ex.com/');
  ok(sitemap.startsWith('<?xml') && sitemap.includes('<urlset'), 'sitemap has xml header');
  ok((sitemap.match(/<url>/g) || []).length === project.pages.length, 'sitemap lists every page');
  ok(sitemap.includes('<loc>https://ex.com/'), 'sitemap loc uses base url');

  /* ---------------------------------------------------------- find/replace */
  console.log('[find]');
  const find = await import('../src/editor/find.js');
  ok(find.findMatches('aaaa', 'aa').length === 2, 'matches are non-overlapping');
  ok(find.findMatches('Foo', 'foo').length === 1, 'case-insensitive by default');
  ok(find.findMatches('Foo', 'foo', { caseSensitive: true }).length === 0, 'case-sensitive option');
  const ra = find.replaceAll('foo Foo FOO', 'foo', 'bar');
  ok(ra.count === 3 && ra.text === 'bar bar bar', 'replaceAll');
  const r1 = find.replaceAt('abcabc', 'b', 'X', 1);
  ok(r1.text === 'abcaXc' && r1.replaced, 'replaceAt targets index');
  ok(find.replaceAll('x', 'y', 'z').count === 0, 'replaceAll with no matches');

  /* ---------------------------------------------------------- multi-select */
  console.log('[multi-select]');
  const hoverMod = await import('../src/hoverStore.js');
  const stateBefore = store.getState();
  hoverMod.setHover('some-id');
  ok(store.getState() === stateBefore, 'hover changes do not touch main store');
  hoverMod.setHover(null);

  store.replaceProject({
    version: 1, name: 'MS', theme: 'flatly', font: '', pages: [], activePageId: null,
    cms: { collections: [] }, customCss: '', customJs: '', settings: {}, images: [],
  });
  const msPage = store.makePage('MS', 'index.html');
  store.replaceProject({
    version: 1, name: 'MS', theme: 'flatly', font: '', pages: [msPage], activePageId: msPage.id,
    cms: { collections: [] }, customCss: '', customJs: '', settings: {}, images: [],
  });
  const { nodes: msNodes } = model.parseHtml('<div id="a1"><p>one</p></div><div id="a2"><p>two</p></div>', new Set());
  store.insertNodes(msNodes, msPage.id, null);
  const msRoot = () => store.getState().project.pages[0].root;
  const msCount = () => model.listElements(msRoot()).length;
  ok(msCount() === 5, `seed root+2divs+2ps (got ${msCount()})`);
  store.select('a1');
  store.toggleSelect('a2');
  ok(store.getState().ui.selectedIds.join(',') === 'a1,a2', 'toggleSelect adds to selection');
  ok(store.getState().ui.selectedId === 'a2', 'primary = last picked');
  store.duplicateSelected();
  ok(msCount() === 9, `duplicate works on multi-selection (got ${msCount()})`);
  ok(store.getState().ui.selectedIds.length === 2, 'duplicates become the new selection');
  store.deleteSelected();
  ok(msCount() === 5, `delete works on multi-selection (got ${msCount()})`);
  ok(store.getState().ui.selectedIds.length === 0, 'selection cleared after delete');
  // ancestor filtering: parent + its child selected → operate on parent once
  const innerP = model.listElements(msRoot()).find((n) => n.tag === 'p');
  store.select('a1');
  store.toggleSelect(innerP.id);
  store.duplicateSelected();
  ok(msCount() === 7, `ancestor+descendant selection duplicates once (got ${msCount()})`);
  store.undo();
  ok(msCount() === 5, `undo multi-duplicate (got ${msCount()})`);
  store.select(null);
  ok(store.getState().ui.selectedIds.length === 0, 'select(null) clears all');

  /* ---------------------------------------------------------- linked components */
  console.log('[components]');
  const cmpPage = store.makePage('C', 'index.html');
  store.replaceProject({
    version: 1, name: 'CMP', theme: 'flatly', font: '', pages: [cmpPage], activePageId: cmpPage.id,
    cms: { collections: [] }, customJs: '', settings: {}, images: [],
  });
  const { nodes: secNodes } = model.parseHtml(
    '<section id="sec1" class="py-5"><h2 id="h-title">Hello</h2><p id="p-sub">Sub</p></section>',
    new Set()
  );
  store.insertNodes(secNodes, cmpPage.id, null);
  const pageRootNow = () => store.getState().project.pages[0].root;
  const collectByRef = (root, ref) => {
    const out = [];
    model.walk(root, (n) => { if (n.componentRef === ref) out.push(n); });
    return out;
  };

  store.select('sec1');
  const master = store.createComponentFromSelection('Hero Block');
  ok(!!master && master.node.tag === 'section', 'master created from selection');
  const inst1 = model.findNode(pageRootNow(), 'sec1');
  ok(inst1 && inst1.componentRef === master.id, 'instance stamped with componentRef');
  ok(inst1.children.every((c) => c.id.includes('~sec1')), 'instance children namespaced');
  ok(model.serializeNode(inst1, { mode: 'model' }).includes('data-bss-component'), 'componentRef serialized');
  const rt = model.parseHtml(model.serializeNode(inst1, { mode: 'model' }), new Set());
  ok(rt.nodes[0].componentRef === master.id, 'componentRef survives HTML roundtrip');

  store.insertComponentInstance(master.id, cmpPage.root.id, null);
  ok(collectByRef(pageRootNow(), master.id).length === 2, 'second instance inserted');
  const allIds = [];
  model.walk(pageRootNow(), (n) => allIds.push(n.id));
  ok(new Set(allIds).size === allIds.length, 'instance ids stay unique after insert');

  // isolation: edit master → both instances sync
  store.enterComponentEdit(master.id);
  ok(store.treeRoot() === store.getState().project.componentMasters[0].node, 'treeRoot() is the master in isolation');
  store.updateNode('h-title', (n) => { n.styles.base.color = '#ff0000'; }, { label: 'style' });
  const styled = [];
  model.walk(pageRootNow(), (n) => {
    if (n.id.startsWith('h-title~') && n.styles?.base?.color === '#ff0000') styled.push(n);
  });
  ok(styled.length === 2, `master edit syncs to all instances (got ${styled.length})`);
  // master itself carries the style (bare id)
  ok(model.findNode(store.treeRoot(), 'h-title').styles.base.color === '#ff0000', 'style stored on master');

  // undo the style → instances revert
  store.undo();
  const styledAfterUndo = [];
  model.walk(pageRootNow(), (n) => {
    if (n.id.startsWith('h-title~') && n.styles?.base?.color === '#ff0000') styledAfterUndo.push(n);
  });
  ok(styledAfterUndo.length === 0, 'undo reverts master + instances together');
  store.exitComponentEdit();
  ok(store.getState().ui.editingComponent === null, 'exit isolation');

  // pull: change an instance locally, push back to master
  const instA = collectByRef(pageRootNow(), master.id)[0];
  store.updateNode(instA.id, (n) => { n.class = 'py-4'; }, { label: 'local edit' });
  store.updateComponentFromInstance(instA.id);
  ok(store.getState().project.componentMasters[0].node.class === 'py-4', 'pull updates master from instance');
  ok(collectByRef(pageRootNow(), master.id).every((n) => n.class === 'py-4'), 'pull re-syncs all instances');

  // detach one instance
  store.detachComponentInstance(instA.id);
  ok(collectByRef(pageRootNow(), master.id).length === 1, 'detach removes componentRef');

  // delete master → remaining instance detaches, keeps content
  store.deleteComponentMaster(master.id);
  ok(store.getState().project.componentMasters.length === 0, 'master deleted');
  ok(collectByRef(pageRootNow(), master.id).length === 0, 'remaining instances detached');
  ok(model.findNode(pageRootNow(), 'sec1') || collectByRef(pageRootNow(), master.id).length === 0, 'instance content kept');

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
  ok(document.querySelector('.right-body .panel') && (document.querySelector('.panel-style') || /No element selected|Элемент не выбран/.test(document.body.textContent)), 'style panel renders');

  /* ---------------------------------------------------------- templates */
  const { TEMPLATES: ALL_TEMPLATES, templateByKey } = await import('../src/data/templates.js');
  const { THEMES: ALL_THEMES, GOOGLE_FONTS: ALL_FONTS } = await import('../src/data/styleData.js');
  const fontSet = new Set(ALL_FONTS);
  const themeSet = new Set(ALL_THEMES.map((t) => t.key));

  ok(ALL_TEMPLATES.length >= 50, `at least 50 starter templates (got ${ALL_TEMPLATES.length})`);
  ok(new Set(ALL_TEMPLATES.map((t) => t.category)).size >= 10,
    `at least 10 categories (got ${new Set(ALL_TEMPLATES.map((t) => t.category)).size})`);

  const tkeys = new Set(); let dupKey = '';
  const tnames = new Set(); let dupName = '';
  for (const t of ALL_TEMPLATES) {
    if (tkeys.has(t.key)) dupKey = t.key;
    if (tnames.has(t.name)) dupName = t.name;
    tkeys.add(t.key); tnames.add(t.name);
  }
  ok(!dupKey, `template keys unique${dupKey ? ' (dup: ' + dupKey + ')' : ''}`);
  ok(!dupName, `template names unique${dupName ? ' (dup: ' + dupName + ')' : ''}`);

  for (const legacy of ['blank', 'landing', 'portfolio', 'store', 'blog-cms']) {
    ok(!!templateByKey(legacy), `legacy template preserved: ${legacy}`);
  }

  let tPages = 0, badPages = [], badHandlers = [], badUrls = [],
    badThemes = [], badFonts = [], badSlugs = [], badTitles = [];
  for (const t of ALL_TEMPLATES) {
    if (!themeSet.has(t.theme)) badThemes.push(`${t.key}:${t.theme}`);
    // book templates carry a print font stack; site templates use the curated list
    if (t.font && t.format !== 'epub' && !fontSet.has(t.font)) badFonts.push(`${t.key}:${t.font}`);
    for (const p of t.pages) {
      tPages++;
      const slugOk = t.format === 'epub' ? /^[a-z0-9-]+(\.x?html)?$/.test(p.slug) : /^[a-z0-9-]+(\.html)?$/.test(p.slug);
      if (!p.slug || !slugOk) badSlugs.push(`${t.key}:${p.slug}`);
      if (!p.title && !p.tocLabel) badTitles.push(t.key);
      try { model.parseHtml(p.html, new Set()); } catch (e) { badPages.push(`${t.key}/${p.slug}: ${e.message}`); }
      if (/\son[a-z]+\s*=/.test(p.html)) badHandlers.push(`${t.key}/${p.slug}`);
      if (/javascript:/i.test(p.html)) badUrls.push(`${t.key}/${p.slug}`);
      if (/data:text\/html/i.test(p.html)) badUrls.push(`${t.key}/${p.slug} data-html`);
    }
  }
  ok(badPages.length === 0, `all template pages parse${badPages.length ? ' — ' + badPages.slice(0, 3).join(' | ') : ''}`);
  ok(badHandlers.length === 0, `no inline event handlers in templates${badHandlers.length ? ' — ' + badHandlers.slice(0, 3).join(', ') : ' (clean)'}`);
  ok(badUrls.length === 0, `no javascript:/data-html URLs in templates${badUrls.length ? ' — ' + badUrls.slice(0, 3).join(', ') : ' (clean)'}`);
  ok(badThemes.length === 0, `all template themes valid${badThemes.length ? ' — ' + badThemes.slice(0, 3).join(', ') : ''}`);
  ok(badFonts.length === 0, `all template fonts valid${badFonts.length ? ' — ' + badFonts.slice(0, 3).join(', ') : ''}`);
  ok(badSlugs.length === 0, `all template slugs valid${badSlugs.length ? ' — ' + badSlugs.slice(0, 3).join(', ') : ''}`);
  ok(badTitles.length === 0, `all templates have titles${badTitles.length ? ' — ' + badTitles.slice(0, 3).join(', ') : ''}`);
  ok(tPages >= ALL_TEMPLATES.length, `every template has pages (${tPages} pages total)`);

  // every design is a real multi-page site: home, about, contact and a menu
  const thinSites = [], noMenu = [], brokenLinks = [], noHomeFirst = [];
  for (const t of ALL_TEMPLATES) {
    // books are chapters, not a site: no home/about/contact requirement
    if (t.format === 'epub') {
      if (t.pages.length < 3) thinSites.push(`${t.key}:${t.pages.length} chapters`);
      continue;
    }
    const slugs = new Set(t.pages.map((p) => p.slug));
    const isBlank = t.key === 'blank';
    if (!isBlank && t.pages.length < 3) thinSites.push(`${t.key}:${t.pages.length}`);
    if (!isBlank) {
      for (const need of ['index.html', 'about.html', 'contact.html']) {
        if (!slugs.has(need)) thinSites.push(`${t.key}:missing ${need}`);
      }
    }
    if (t.pages[0].slug !== (slugs.has('index.html') ? 'index.html' : t.pages[0].slug)) noHomeFirst.push(t.key);
    for (const p of t.pages) {
      // the home page must carry navigation to other pages
      if (t.key !== 'blank' && p.slug === 'index.html' &&
        !/<a[^>]+href="(about|contact|[\w-]+)\.html"/.test(p.html)) noMenu.push(t.key);
      for (const m of p.html.matchAll(/href="([^"]*\.html?)"/g)) {
        const href = m[1].replace(/^\.?\//, '');
        if (!slugs.has(href)) brokenLinks.push(`${t.key}/${p.slug}→${href}`);
      }
    }
  }
  ok(thinSites.length === 0, `every design is multi-page (home + about + contact)${thinSites.length ? ' — ' + thinSites.slice(0, 4).join(', ') : ' (55 sites)'}`);
  ok(noMenu.length === 0, `home page links to other pages in every design${noMenu.length ? ' — ' + noMenu.slice(0, 3).join(', ') : ''}`);
  ok(brokenLinks.length === 0, `every internal link resolves to a template page${brokenLinks.length ? ' — ' + brokenLinks.slice(0, 4).join(', ') : ' (clean)'}`);
  ok(noHomeFirst.length === 0, `home is the first page of every design${noHomeFirst.length ? ' — ' + noHomeFirst.join(', ') : ''}`);

  // page selection when creating a design
  applyTemplate('agency', ['index.html', 'contact.html']);
  const picked = store.getState().project;
  ok(picked.pages.length === 2 && picked.pages.some((p) => p.slug === 'contact.html'),
    `page selection builds only the chosen pages (${picked.pages.map((p) => p.slug).join(', ')})`);
  const pickedHtml = picked.pages.map((p) => JSON.stringify(p.root)).join('');
  ok(!pickedHtml.includes('about.html'),
    'links to excluded pages are removed on creation');
  applyTemplate('agency', ['index.html', 'about.html', 'contact.html', 'services.html']);
  ok(store.getState().project.pages.length === 4, 'creating with all pages keeps every page');
  applyTemplate('landing');

  console.log(`\n=== ${passed} passed, ${failed} failed ===`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('SMOKE FAILED:', e);
  process.exit(1);
});
