// Reslex Studio — central store (project + UI state + history).
import { useSyncExternalStore } from 'react';
import { collectIds, uid, walk, isText, VOID_TAGS, parseHtml } from './model.js';
import {
  moveSection, moveSectionBy, setHeadingLevel, renameHeading, isAuthoredId,
} from './outline-edit.js';
import { adoptProjectImages } from './ui/imageRuntime.js';
import { t_ } from './i18n.js';

const HISTORY_LIMIT = 80;
const AUTOSAVE_KEY = 'reslex-studio-autosave-v1';
const LIB_KEY = 'reslex-studio-library-v1';

/* ---------------------------------------------------------------- defaults */

export function emptyProject(name = 'Untitled Design') {
  return {
    version: 1,
    name,
    theme: 'flatly',
    font: '',
    pages: [],
    activePageId: null,
    cms: { collections: [] },
    cssFiles: [defaultCssFile()],
    componentMasters: [],
    customJs: '',
    settings: { websiteUrl: '', minify: false },
    createdAt: Date.now(),
  };
}

export function defaultCssFile(name = 'custom.css') {
  return { id: uid('css'), name, type: 'local', content: '', pages: 'all' };
}

/**
 * Bring older / partial project objects up to the current schema:
 * - customCss string → cssFiles[] (multiple stylesheets with page visibility)
 * - missing componentMasters[] (linked components)
 */
export function normalizeProject(p) {
  if (!p || typeof p !== 'object') return p;
  if (!Array.isArray(p.cssFiles)) {
    p.cssFiles = [{
      id: uid('css'),
      name: 'custom.css',
      type: 'local',
      content: typeof p.customCss === 'string' ? p.customCss : '',
      pages: 'all',
    }];
  }
  delete p.customCss;
  if (!Array.isArray(p.componentMasters)) p.componentMasters = [];
  if (!p.settings) p.settings = { websiteUrl: '', minify: false };
  if (!p.cms) p.cms = { collections: [] };
  if (!Array.isArray(p.images)) p.images = [];
  return p;
}

function defaultUi() {
  return {
    selectedId: null,   // primary (last picked) — drives Options/Style panels
    selectedIds: [],    // full selection (ctrl/shift+click multi-select)
    revealId: null,     // element the stage should scroll to
    revealSeq: 0,       // bumped on every reveal request, even for the same id
    editingId: null,
    editingComponent: null, // linked-component isolation mode (master id)
    viewport: { name: 'vp.Responsive', width: null },
    zoom: 1,
    leftTopTab: 'components',
    leftBottomTab: 'overview',
    rightTab: 'options',
    rightOpen: true,
    leftOpen: true,
    editorOpen: true,
    editorTab: 'html',
    editorFile: 'html',
    styleBp: 'base',
    stylePseudo: 'base',
    dialog: null,
    contextMenu: null,
    historyOpen: false,
    toasts: [],
    clipboard: null,
    findOpen: false,
    componentSearch: '',
    expandedLayers: {},
    savedAt: null,
    dirty: false,
    previewOpen: false,
    codeWrap: false,        // soft-wrap long lines in the code panel
    uiTheme: 'dark',        // application chrome
    lang: 'en',             // interface language: 'en' | 'ru'
    layout: { ...DEFAULT_LAYOUT },
  };
}

/** Remember panel sizes between sessions. */
const LAYOUT_KEY = 'reslex.layout';
export const DEFAULT_LAYOUT = {
  leftWidth: 292,
  rightWidth: 312,
  leftSplit: 0.55,   // share of the left column used by the component library
  editorHeight: 260,
};

function loadLayout() {
  try {
    const raw = JSON.parse(localStorage.getItem(LAYOUT_KEY) || '{}');
    return { ...DEFAULT_LAYOUT, ...raw };
  } catch {
    return { ...DEFAULT_LAYOUT };
  }
}

export function saveLayout(patch) {
  const layout = { ...state.ui.layout, ...patch };
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch { /* private mode */ }
  setUi({ layout });
}

function defaultLibrary() {
  return { favorites: [], custom: [] };
}

/* ---------------------------------------------------------------- state */

let state = {
  project: null,
  ui: defaultUi(),
  library: loadLibrary(),
  past: [],
  future: [],
  docVersion: 0,
};

const listeners = new Set();

function notify() {
  for (const fn of listeners) fn();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getState() {
  return state;
}

/** Called once from main.jsx: session-persisted chrome settings. */
export function initUiPrefs() {
  const uiTheme = localStorage.getItem('reslex.uiTheme') === 'light' ? 'light' : 'dark';
  const lang = localStorage.getItem('reslex.lang') === 'ru' ? 'ru' : 'en';
  state = { ...state, ui: { ...state.ui, uiTheme, lang, layout: loadLayout() } };
}

export function setUiTheme(uiTheme) {
  try { localStorage.setItem('reslex.uiTheme', uiTheme); } catch { /* private mode */ }
  setUi({ uiTheme });
}

export function useStore() {
  return useSyncExternalStore(subscribe, getState, getState);
}

function setState(patch) {
  state = { ...state, ...patch };
  notify();
}

export function setUi(patch) {
  const ui = { ...state.ui, ...(typeof patch === 'function' ? patch(state.ui) : patch) };
  setState({ ui });
}

export function closeUiKeys(...keys) {
  const ui = { ...state.ui };
  for (const k of keys) ui[k] = null;
  setState({ ui });
}

/* ---------------------------------------------------------------- library */

function loadLibrary() {
  try {
    const raw = localStorage.getItem(LIB_KEY);
    if (raw) return { ...defaultLibrary(), ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return defaultLibrary();
}

export function saveLibrary() {
  try {
    localStorage.setItem(LIB_KEY, JSON.stringify(state.library));
  } catch { /* quota */ }
}

export function updateLibrary(recipe) {
  const lib = JSON.parse(JSON.stringify(state.library));
  recipe(lib);
  setState({ library: lib });
  saveLibrary();
}

/* ---------------------------------------------------------------- history */

let lastCommit = { label: '', time: 0, index: -1 };

/**
 * Commit a project change.
 * recipe(draft) mutates the draft project; return false to abort.
 * options: { coalesce: 'key' } merges rapid same-key commits (sliders, typing).
 */
export function commit(label, recipe, options = {}) {
  const prev = state.project;
  if (!prev) return false;
  const draft = JSON.parse(JSON.stringify(prev));
  const result = recipe(draft);
  if (result === false) return false;
  // an image typed into "Source" also lands in the media library, so undo/redo
  // and the image picker keep working after the node is rebuilt
  adoptProjectImages(draft);

  const now = Date.now();
  let past = state.past;
  const coalesce = options.coalesce || null;
  const canCoalesce =
    coalesce && lastCommit.label === coalesce && now - lastCommit.time < 900 && past.length > 0;

  if (canCoalesce) {
    // replace top entry's project snapshot chain: keep older history, swap current
    past = state.past;
    setState({
      project: draft,
      past,
      future: [],
      docVersion: state.docVersion + 1,
    });
    lastCommit = { label: coalesce, time: now, index: state.past.length - 1 };
  } else {
    const entry = { label, project: prev, time: now };
    past = [...state.past, entry].slice(-HISTORY_LIMIT);
    setState({
      project: draft,
      past,
      future: [],
      docVersion: state.docVersion + 1,
    });
    lastCommit = { label: coalesce || label, time: now, index: past.length - 1 };
  }

  markDirty();
  return true;
}

export function undo() {
  if (!state.past.length) return;
  const entry = state.past[state.past.length - 1];
  const past = state.past.slice(0, -1);
  const future = [{ label: entry.label, project: state.project, time: Date.now() }, ...state.future].slice(0, HISTORY_LIMIT);
  setState({ project: entry.project, past, future, docVersion: state.docVersion + 1, ui: keepSelectionUi(state.ui, entry.project) });
  lastCommit = { label: '', time: 0, index: -1 };
  markDirty();
}

export function redo() {
  if (!state.future.length) return;
  const entry = state.future[0];
  const future = state.future.slice(1);
  const past = [...state.past, { label: entry.label, project: state.project, time: Date.now() }].slice(-HISTORY_LIMIT);
  setState({ project: entry.project, past, future, docVersion: state.docVersion + 1, ui: keepSelectionUi(state.ui, entry.project) });
  lastCommit = { label: '', time: 0, index: -1 };
  markDirty();
}

export function jumpToHistory(index) {
  // index: index into past array of the entry to restore (undo to that point)
  const { past, future, project } = state;
  if (index < 0 || index >= past.length) return;
  const newPast = past.slice(0, index + 1);
  const entry = past[index];
  // rebuild future as the states we are leaving, newest first
  const leaving = [];
  for (let i = past.length - 1; i > index; i--) {
    leaving.push({ label: past[i].label, project: i === past.length - 1 ? project : past[i + 1].project, time: past[i].time });
  }
  setState({
    project: entry.project,
    past: newPast,
    future: [...leaving, ...future].slice(0, HISTORY_LIMIT),
    docVersion: state.docVersion + 1,
    ui: { ...keepSelectionUi(state.ui, entry.project), historyOpen: false },
  });
  lastCommit = { label: '', time: 0, index: -1 };
  markDirty();
}

function keepSelection(id, project) {
  if (!id) return null;
  const inTree = (root) => {
    let found = false;
    walk(root, (n) => { if (n.id === id) found = true; });
    return found;
  };
  for (const page of project.pages) if (inTree(page.root)) return id;
  for (const m of project.componentMasters || []) if (inTree(m.node)) return id;
  return null;
}

/** Drop selection entries that no longer exist after a history jump. */
function keepSelectionUi(ui, project) {
  const ids = (ui.selectedIds || []).filter((id) => keepSelection(id, project));
  const primary = ids.includes(ui.selectedId) ? ui.selectedId : ids[ids.length - 1] || null;
  return { ...ui, selectedIds: ids, selectedId: primary };
}

/* ---------------------------------------------------------------- persistence */

let saveTimer = null;

function markDirty() {
  setState({ ui: { ...state.ui, dirty: true } });
  scheduleAutosave();
}

export function scheduleAutosave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(autosave, 1200);
}

export function autosave() {
  if (!state.project) return;
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state.project));
    setState({ ui: { ...state.ui, dirty: false, savedAt: Date.now() } });
  } catch {
    toast('toast.autosaveFailed', 'error');
  }
}

export function loadAutosave() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

export function replaceProject(project, { keepHistory = false } = {}) {
  normalizeProject(project);
  setState({
    project,
    past: keepHistory ? state.past : [],
    future: keepHistory ? state.future : [],
    docVersion: state.docVersion + 1,
    ui: {
      ...state.ui,
      selectedId: null,
      selectedIds: [],
      editingId: null,
      editingComponent: null,
      savedAt: null,
      dirty: false,
    },
  });
  lastCommit = { label: '', time: 0, index: -1 };
  if (!keepHistory) scheduleAutosave();
}

/* ---------------------------------------------------------------- selection */

/** Switch the active page — updates the project without touching history. */
export function setActivePage(pageId) {
  if (!state.project || state.project.activePageId === pageId) return;
  const project = { ...state.project, activePageId: pageId };
  setState({
    project,
    docVersion: state.docVersion + 1,
    ui: { ...state.ui, selectedId: null, selectedIds: [], editingId: null, editingComponent: null },
  });
  scheduleAutosave();
}

/**
 * Select an element. Picking the element that is already selected still
 * re-issues a "reveal" tick so callers that jump to an element (Links panel,
 * outline, index) always bring the target into view — selecting it twice used
 * to be a silent no-op, which made a jump look like nothing happened.
 */
export function select(id) {
  const ids = id ? [id] : [];
  if (state.ui.selectedId === id && (state.ui.selectedIds || []).length === ids.length) {
    if (!id) return;
    setUi({ revealId: id, revealSeq: (state.ui.revealSeq || 0) + 1 });
    return;
  }
  setUi({
    selectedId: id || null,
    selectedIds: ids,
    editingId: null,
    ...(id ? { revealId: id, revealSeq: (state.ui.revealSeq || 0) + 1 } : {}),
  });
}

/** Ctrl/Shift+click — add or remove an element from the selection. */
export function toggleSelect(id) {
  if (!id) return;
  const cur = state.ui.selectedIds || [];
  const has = cur.includes(id);
  const ids = has ? cur.filter((x) => x !== id) : [...cur, id];
  const primary = has
    ? (state.ui.selectedId === id ? ids[ids.length - 1] || null : state.ui.selectedId)
    : id;
  setUi({ selectedIds: ids, selectedId: primary, editingId: null });
}

/* ---------------------------------------------------------------- toasts */

let toastSeq = 0;
export function toast(message, type = 'info', timeout = 3200) {
  const id = ++toastSeq;
  // a dictionary key (recognised by its dotted, lower-case shape) is translated
  // at display time, so a toast raised before a language switch still follows
  const item = { id, message, type, isKey: /^[a-z]+\.[a-zA-Z0-9_.]+$/.test(String(message)) };
  setUi({ toasts: [...state.ui.toasts, item] });
  setTimeout(() => {
    const cur = getState();
    setUi({ toasts: cur.ui.toasts.filter((t) => t.id !== id) });
  }, timeout);
}

/* ---------------------------------------------------------------- dialogs */

export function openDialog(type, props = {}) {
  setUi({ dialog: { type, props }, contextMenu: null });
}

export function closeDialog() {
  setUi({ dialog: null });
}

export function openContextMenu(x, y, items) {
  setUi({ contextMenu: { x, y, items } });
}

export function closeContextMenu() {
  if (state.ui.contextMenu) setUi({ contextMenu: null });
}

/* ---------------------------------------------------------------- project ops */

export function activePage() {
  const p = state.project;
  if (!p) return null;
  return p.pages.find((pg) => pg.id === p.activePageId) || p.pages[0] || null;
}

export function makePage(name, slug) {
  const base = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page';
  return {
    id: uid('pg'),
    name,
    slug: base.endsWith('.html') ? base : `${base}.html`,
    title: name,
    description: '',
    root: {
      id: uid(),
      tag: 'div',
      class: '',
      attrs: {},
      styles: { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} },
      children: [],
    },
  };
}

/* ------------------------------------------------------------ subject index (book) */

/**
 * Mark the selected text as an index term. The element keeps its markup — it
 * only gains data-index (and optionally data-index-sub / data-index-see), which
 * the exporter turns into the back-of-the-book index.
 */
export function markIndexTerm(id, term, options = {}) {
  const clean = String(term || '').replace(/\s+/g, ' ').trim();
  if (!id || !clean) return false;
  const sub = String(options.sub || '').trim();
  const see = String(options.see || '').trim();
  return updateNode(id, (n) => {
    n.attrs = n.attrs || {};
    n.attrs['data-index'] = clean;
    if (sub) n.attrs['data-index-sub'] = sub; else delete n.attrs['data-index-sub'];
    if (see) n.attrs['data-index-see'] = see; else delete n.attrs['data-index-see'];
    // an index mark must be linkable: give it an id if it has none
    if (!n.id) n.id = uid();
    // A heading marked as a term reads as the chapter title, so it must keep its
    // text. Any other mark is a word: when the panel suggested a term for it,
    // the word becomes the term ("Water" instead of "it flowed").
    const heading = /^h[1-6]$/i.test(String(n.tag || ''));
    if (!heading && options.replaceText) {
      const first = (n.children || [])[0];
      const only = (n.children || []).length === 1 && first && isText(first);
      if (only && first.text.trim() !== clean) first.text = clean;
    }
  }, { label: t_('store.markIndexTerm') });
}

/** All marks of one term across the book — the panel lists occurrences. */
export function indexOccurrences(term) {
  const key = String(term || '').toLocaleLowerCase();
  const out = [];
  for (const page of state.project?.pages || []) {
    walk(page.root, (n) => {
      if (!n || isText(n)) return;
      if (String(n.attrs?.['data-index'] || '').toLocaleLowerCase() !== key) return;
      out.push({
        pageId: page.id,
        pageName: page.epub?.tocLabel || page.name,
        markId: n.id,
        sub: n.attrs?.['data-index-sub'] || '',
        see: n.attrs?.['data-index-see'] || '',
      });
    });
  }
  return out;
}

/** Remove the mark (the text stays). */
export function unmarkIndexTerm(id) {
  return updateNode(id, (n) => {
    if (!n.attrs) return;
    delete n.attrs['data-index'];
    delete n.attrs['data-index-sub'];
    delete n.attrs['data-index-see'];
  }, { label: t_('store.removeIndexMark') });
}

/** Rename a term across the whole book (one commit → one undo step). */
export function renameIndexTerm(from, to) {
  const clean = String(to || '').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  const key = String(from || '').toLocaleLowerCase();
  return commit('Rename index term', (draft) => {
    let touched = 0;
    for (const page of draft.pages) {
      walk(page.root, (n) => {
        if (String(n.attrs?.['data-index'] || '').toLocaleLowerCase() === key) {
          n.attrs['data-index'] = clean;
          touched += 1;
        }
      });
    }
    // "см. <старый термин>" must follow the rename, or it points at nothing
    if (touched) {
      for (const page of draft.pages) {
        walk(page.root, (n) => {
          const see = n.attrs?.['data-index-see'];
          if (see && String(see).toLocaleLowerCase() === key) n.attrs['data-index-see'] = clean;
        });
      }
    }
    return touched > 0;
  });
}

/** Change the "см." (see) target of one term everywhere it is marked. */
export function setIndexSee(term, see) {
  const key = String(term || '').toLocaleLowerCase();
  const clean = String(see || '').replace(/\s+/g, ' ').trim();
  if (!key) return false;
  return commit('Index cross-reference', (draft) => {
    let touched = 0;
    for (const page of draft.pages) {
      walk(page.root, (n) => {
        if (String(n.attrs?.['data-index'] || '').toLocaleLowerCase() !== key) return;
        n.attrs = n.attrs || {};
        if (clean) n.attrs['data-index-see'] = clean; else delete n.attrs['data-index-see'];
        touched += 1;
      });
    }
    return touched > 0;
  });
}

/** Give a sub-entry to every occurrence of a term ("roof" under "Salt house"). */
export function setIndexSub(term, sub) {
  const key = String(term || '').toLocaleLowerCase();
  const clean = String(sub || '').replace(/\s+/g, ' ').trim();
  if (!key) return false;
  return commit('Index sub-entry', (draft) => {
    let touched = 0;
    for (const page of draft.pages) {
      walk(page.root, (n) => {
        if (String(n.attrs?.['data-index'] || '').toLocaleLowerCase() !== key) return;
        n.attrs = n.attrs || {};
        if (clean) n.attrs['data-index-sub'] = clean; else delete n.attrs['data-index-sub'];
        touched += 1;
      });
    }
    return touched > 0;
  });
}

/**
 * Put the generated index into the book: anchors on every mark plus an index
 * page at the end (or update the existing one). One commit, so one undo.
 */
export function insertSubjectIndex(html, anchors = [], options = {}) {
  const { nodes } = parseHtml(html, new Set());
  if (!nodes.length) return false;
  const reuse = options.pageId || null;
  let madeId = null;
  const ok = commit('Build index', (draft) => {
    // 1. stable anchors on the marks, unique across the whole book
    const used = pageIdsUsed(draft);
    for (const a of anchors) {
      for (const page of draft.pages) {
        if (page.id !== a.pageId) continue;
        walk(page.root, (n) => {
          if (n.id !== a.markId) return;
          if (!n.attrs) n.attrs = {};
          n.attrs.id = a.anchor;
          used.add(a.anchor);
        });
      }
    }
    // 2. the index page itself
    if (reuse) {
      const page = draft.pages.find((p) => p.id === reuse);
      if (page) {
        page.root.children = nodes;
        madeId = page.id;
        return true;
      }
    }
    const name = options.name || t_('store.indexPage');
    const slugBase = options.slug || 'index.html';
    const taken = new Set(draft.pages.map((p) => p.slug));
    let slug = slugBase;
    let n = 2;
    while (taken.has(slug)) { slug = slugBase.replace(/\.html$/, `-${n}.html`); n += 1; }
    const page = makePage(name, slug);
    page.root.children = nodes;
    page.epub = { tocLabel: name, inToc: true, linear: true };
    draft.pages.push(page);
    madeId = page.id;
    return true;
  });
  if (ok && madeId) {
    setActivePage(madeId);
    toast(t_('toast.indexBuilt', { n: anchors.length, name: options.name || t_('store.indexPage') }), 'success');
  }
  return ok;
}

/* ------------------------------------------------ outline (Typora-style) */

/**
 * One commit that edits the page tree through the outline helpers. The recipe
 * gets the page root of the active page, so a move/rename is one undo step.
 */
function outlineCommit(label, recipe) {
  return commit(label, (draft) => {
    const page = draft.pages.find((p) => p.id === draft.activePageId) || draft.pages[0];
    if (!page) return false;
    const out = recipe(page.root, draft, page);
    return out === undefined ? true : out;
  });
}

/** Move a whole section (heading + its content) before another heading/element. */
export function moveHeading(headingId, beforeId, delta = 0) {
  return outlineCommit(delta > 0 ? 'Move section down' : delta < 0 ? 'Move section up' : 'Move section',
    (root) => (delta ? moveSectionBy(root, headingId, delta) : moveSection(root, headingId, beforeId)));
}

/** Promote (−1) or demote (+1) a heading; keeps the page tree in one commit. */
export function setHeadingRank(headingId, delta) {
  return outlineCommit(delta > 0 ? 'Demote heading' : 'Promote heading', (root) => {
    let node = null;
    walk(root, (n) => { if (n && n.id === headingId) node = n; });
    if (!node) return false;
    return setHeadingLevel(node, delta);
  });
}

/** Rename a heading in place (its text only). */
export function renameHeadingTo(headingId, text) {
  return outlineCommit('Rename heading', (root) => {
    let node = null;
    walk(root, (n) => { if (n && n.id === headingId) node = n; });
    if (!node) return false;
    return renameHeading(node, text);
  });
}

/** Give an element an author id so `#anchor` links can reach it. */
export function setElementAnchor(nodeId, name, message) {
  const clean = String(name || '').trim().replace(/^#/, '');
  if (!nodeId || !clean) return false;
  const taken = new Set();
  for (const page of state.project?.pages || []) {
    walk(page.root, (n) => {
      if (!n || isText(n) || n.id === nodeId || n.id === page.root.id) return;
      const own = n.attrs?.id;
      if (own) taken.add(own);
      else if (isAuthoredId(n.id)) taken.add(n.id);
    });
  }
  if (taken.has(clean)) {
    toast(t_('toast.anchorTaken', { id: clean }), 'error');
    return false;
  }
  const ok = updateNode(nodeId, (n) => { n.attrs = n.attrs || {}; n.attrs.id = clean; },
    { label: t_('store.setAnchorId') });
  if (ok && message) toast(message, 'success');
  return ok;
}

export function pageIdsUsed(project) {
  const set = new Set();
  for (const page of project.pages) collectIds(page.root, set);
  return set;
}

/* -------------------------------------------------- active tree (page | component master) */

/**
 * The tree currently shown on the stage: the isolated component master when
 * in edit mode, otherwise the active page root.
 */
export function treeRoot() {
  const s = state;
  if (s.ui.editingComponent && s.project) {
    const m = (s.project.componentMasters || []).find((x) => x.id === s.ui.editingComponent);
    if (m) return m.node;
  }
  const p = activePage();
  return p ? p.root : null;
}

/** Same, but against a draft project inside a commit recipe. */
function activeTree(draft) {
  const mId = state.ui.editingComponent;
  if (mId) {
    const m = (draft.componentMasters || []).find((x) => x.id === mId);
    if (m) return { root: m.node, masterId: mId };
  }
  const page = draft.pages.find((p) => p.id === draft.activePageId);
  return page ? { root: page.root, masterId: null } : null;
}
export { activeTree as treeOf };

/* -------------------------------------------------- linked components */

function cloneNamespaced(node, rootId) {
  const copy = JSON.parse(JSON.stringify(node));
  // every node (incl. text leaves) gets the instance suffix → unique + deterministic
  walk(copy, (x) => { x.id = `${x.id}~${rootId}`; });
  return copy;
}

function stripNamespace(node, rootId) {
  const suf = `~${rootId}`;
  walk(node, (x) => {
    if (x.id.endsWith(suf)) x.id = x.id.slice(0, -suf.length);
  });
}

function syncInstanceNode(n, m) {
  const rootId = n.id;
  n.class = m.class;
  n.attrs = JSON.parse(JSON.stringify(m.attrs || {}));
  n.styles = JSON.parse(JSON.stringify(m.styles || {}));
  if (m.label !== undefined) n.label = m.label;
  n.hidden = m.hidden;
  n.children = (m.children || []).map((c) => cloneNamespaced(c, rootId));
}

/**
 * Re-materialize every instance of `masterId` from its master, across all
 * pages and (cascading) other masters that contain instances. Runs inside
 * the same commit as the master edit so undo/redo stays atomic.
 */
export function syncMasterInstances(draft, masterId) {
  const queue = [masterId];
  const seen = new Set();
  while (queue.length) {
    const mid = queue.shift();
    if (seen.has(mid)) continue;
    seen.add(mid);
    const m = (draft.componentMasters || []).find((x) => x.id === mid);
    if (!m) continue;
    const refresh = (root) => {
      let changed = false;
      walk(root, (n) => {
        if (!isText(n) && n.componentRef === mid) {
          syncInstanceNode(n, m.node);
          changed = true;
        }
      });
      return changed;
    };
    for (const page of draft.pages) refresh(page.root);
    for (const other of draft.componentMasters || []) {
      if (other.id === mid) continue;
      if (refresh(other.node)) queue.push(other.id);
    }
  }
}

export function enterComponentEdit(id) {
  setUi({ editingComponent: id, selectedId: null, selectedIds: [], editingId: null });
}

export function exitComponentEdit() {
  if (state.ui.editingComponent) {
    setUi({ editingComponent: null, selectedId: null, selectedIds: [], editingId: null });
  }
}

/** Turn the selected element into a linked component (first instance + master). */
export function createComponentFromSelection(name) {
  const selId = state.ui.selectedId;
  if (!selId) return null;
  let created = null;
  const ok = commit('Create component', (draft) => {
    const tree = activeTree(draft);
    if (!tree || tree.root.id === selId) return false;
    let node = null;
    walk(tree.root, (n) => { if (n.id === selId) node = n; });
    if (!node || isText(node) || node.componentRef) return false;
    const master = {
      id: uid('cmp'),
      name: (name || '').trim() || 'My Component',
      node: JSON.parse(JSON.stringify(node)),
    };
    draft.componentMasters = draft.componentMasters || [];
    draft.componentMasters.push(master);
    node.componentRef = master.id;
    node.children = (node.children || []).map((c) => cloneNamespaced(c, node.id));
    created = master;
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  });
  if (ok && created) toast(t_('toast.componentCreated', { name: created.name }), 'success');
  return created;
}

/** Insert a fresh instance of a linked component into the active tree. */
export function insertComponentInstance(masterId, parentId = null, index = null) {
  if (state.ui.editingComponent === masterId) {
    toast('toast.cannotInsertSelf', 'error');
    return false;
  }
  let newId = null;
  const ok = commit('Insert component', (draft) => {
    const m = (draft.componentMasters || []).find((x) => x.id === masterId);
    if (!m) return false;
    const tree = activeTree(draft);
    if (!tree) return false;
    let parent = null;
    if (parentId) walk(tree.root, (n) => { if (n.id === parentId) parent = n; });
    if (!parent || isText(parent)) {
      // fall back to the selection only when it is a real container
      // (has element children, or is an empty non-void element)
      const sel = state.ui.selectedId;
      if (sel && sel !== parentId) {
        walk(tree.root, (n) => { if (n.id === sel) parent = n; });
        const kids = parent ? (parent.children || []) : [];
        const isContainer = parent && !isText(parent) && !VOID_TAGS.has(parent.tag)
          && (kids.length === 0 || kids.some((c) => !isText(c)));
        if (!isContainer) parent = null;
      }
    }
    if (!parent || isText(parent)) parent = tree.root;
    if (!parent.children) parent.children = [];
    const rootId = uid();
    const inst = {
      id: rootId,
      tag: m.node.tag || 'div',
      class: m.node.class || '',
      attrs: JSON.parse(JSON.stringify(m.node.attrs || {})),
      styles: JSON.parse(JSON.stringify(m.node.styles || {})),
      label: m.node.label,
      hidden: m.node.hidden,
      componentRef: masterId,
      children: (m.node.children || []).map((c) => cloneNamespaced(c, rootId)),
    };
    const i = index == null ? parent.children.length : index;
    parent.children.splice(Math.max(0, Math.min(i, parent.children.length)), 0, inst);
    newId = rootId;
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  });
  if (ok && newId) select(newId);
  return ok;
}

/** Unlink an instance — keeps its current content as plain markup. */
export function detachComponentInstance(rid) {
  const ok = commit('Detach component', (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    let node = null;
    walk(tree.root, (n) => { if (n.id === rid) node = n; });
    if (!node || !node.componentRef) return false;
    delete node.componentRef;
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  });
  if (ok) toast('toast.componentDetached');
  return ok;
}

/** Pull: overwrite the master with this instance's content, then re-sync all. */
export function updateComponentFromInstance(rid) {
  let ref = null;
  const ok = commit('Update component', (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    let node = null;
    walk(tree.root, (n) => { if (n.id === rid) node = n; });
    if (!node || !node.componentRef) return false;
    const m = (draft.componentMasters || []).find((x) => x.id === node.componentRef);
    if (!m) return false;
    const copy = JSON.parse(JSON.stringify(node));
    stripNamespace(copy, node.id);
    copy.id = uid('cmpnode');
    m.node = copy;
    ref = m.id;
    syncMasterInstances(draft, m.id);
    return true;
  });
  if (ok && ref) toast('toast.componentUpdated', 'success');
  return ok;
}

/** Delete a master; all instances detach and keep their content. */
export function deleteComponentMaster(masterId) {
  const ok = commit('Delete component', (draft) => {
    const i = (draft.componentMasters || []).findIndex((x) => x.id === masterId);
    if (i < 0) return false;
    draft.componentMasters.splice(i, 1);
    const detach = (root) => walk(root, (n) => {
      if (n.componentRef === masterId) delete n.componentRef;
    });
    for (const page of draft.pages) detach(page.root);
    for (const m of draft.componentMasters || []) detach(m.node);
    return true;
  });
  if (ok) {
    if (state.ui.editingComponent === masterId) exitComponentEdit();
    toast('toast.componentDeleted');
  }
  return ok;
}

/** Insert parsed nodes into the active tree (page or component master). */
export function insertNodes(nodes, parentId, index) {
  let firstId = null;
  const ok = commit('Add element', (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    const used = pageIdsUsed(draft);
    collectIds(tree.root, used);
    let parent = null;
    walk(tree.root, (n) => { if (n.id === parentId) parent = n; });
    if (!parent) parent = tree.root;
    if (!parent.children) parent.children = [];
    let i = index == null ? parent.children.length : index;
    for (const node of nodes) {
      walk(node, (n) => {
        if (used.has(n.id)) n.id = uid(isText(n) ? 't' : 'rx');
        used.add(n.id);
      });
      parent.children.splice(i, 0, node);
      if (!firstId && !isText(node)) firstId = node.id;
      i += 1;
    }
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  });
  if (ok && firstId) select(firstId);
  return ok;
}

export function deleteSelected() {
  const ids = (state.ui.selectedIds || []).filter(Boolean);
  if (!ids.length) return;
  const ok = commit('Delete', (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    const targets = topMostIds(tree.root, ids).filter((id) => id !== tree.root.id);
    if (!targets.length) return false;
    let removed = false;
    for (const id of targets) {
      const rec = (node) => {
        if (!node.children) return false;
        const i = node.children.findIndex((c) => c.id === id);
        if (i >= 0) { node.children.splice(i, 1); removed = true; return true; }
        return node.children.some(rec);
      };
      rec(tree.root);
    }
    if (removed && tree.masterId) syncMasterInstances(draft, tree.masterId);
    return removed;
  });
  if (ok) select(null);
}

export function duplicateSelected() {
  const ids = (state.ui.selectedIds || []).filter(Boolean);
  if (!ids.length) return;
  const newIds = [];
  const ok = commit('Duplicate', (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    const targets = topMostIds(tree.root, ids);
    if (!targets.length) return false;
    const used = pageIdsUsed(draft);
    collectIds(tree.root, used);
    let any = false;
    for (const id of targets) {
      let src = null;
      walk(tree.root, (n) => { if (n.id === id) src = n; });
      if (!src) continue;
      const parent = findParentLocal(tree.root, id);
      if (!parent) continue;
      const copy = JSON.parse(JSON.stringify(src));
      if (copy.componentRef) {
        // re-namespace descendants onto the new instance root id
        const oldRoot = copy.id;
        const newRoot = uid();
        copy.id = newRoot;
        walk(copy, (n) => {
          if (n.id === newRoot) return;
          if (n.id.endsWith(`~${oldRoot}`)) {
            n.id = `${n.id.slice(0, n.id.length - oldRoot.length - 1)}~${newRoot}`;
          } else if (isText(n)) {
            n.id = uid('t');
          }
        });
      } else {
        walk(copy, (n) => {
          if (used.has(n.id)) n.id = uid(isText(n) ? 't' : 'rx');
          used.add(n.id);
        });
      }
      const i = parent.children.findIndex((c) => c.id === id);
      parent.children.splice(i + 1, 0, copy);
      newIds.push(copy.id);
      any = true;
    }
    if (any && tree.masterId) syncMasterInstances(draft, tree.masterId);
    return any;
  });
  if (ok && newIds.length) {
    setUi({ selectedIds: newIds, selectedId: newIds[newIds.length - 1], editingId: null });
  }
}

/** Ids that are not descendants of other selected ids (safe bulk targets). */
function topMostIds(root, ids) {
  const set = new Set(ids);
  const parentOf = new Map();
  walk(root, (n) => {
    if (n.children) for (const c of n.children) parentOf.set(c.id, n.id);
  });
  return ids.filter((id) => {
    let p = parentOf.get(id);
    while (p) {
      if (set.has(p)) return false;
      p = parentOf.get(p);
    }
    return true;
  });
}

function findParentLocal(root, id, parent = null) {
  if (root.id === id) return parent;
  if (root.children) {
    for (const c of root.children) {
      const f = findParentLocal(c, id, root);
      if (f) return f;
    }
  }
  return null;
}

export function copySelected() {
  const id = state.ui.selectedId;
  if (!id) return;
  const root = treeRoot();
  if (!root) return;
  let src = null;
  walk(root, (n) => { if (n.id === id) src = n; });
  if (!src) return;
  setUi({ clipboard: JSON.parse(JSON.stringify(src)) });
  toast('toast.copied');
}

export function cutSelected() {
  const id = state.ui.selectedId;
  if (!id) return;
  copySelected();
  deleteSelected();
}

export function pasteClipboard(parentId, index) {
  const clip = state.ui.clipboard;
  if (!clip) return;
  const nodes = [JSON.parse(JSON.stringify(clip))];
  insertNodes(nodes, parentId || state.ui.selectedId, index);
}

export function moveElement(id, dir) {
  commit(dir > 0 ? 'Move down' : 'Move up', (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    const parent = findParentLocal(tree.root, id);
    if (!parent) return false;
    const i = parent.children.findIndex((c) => c.id === id);
    const j = i + dir;
    if (j < 0 || j >= parent.children.length) return false;
    const [node] = parent.children.splice(i, 1);
    parent.children.splice(j, 0, node);
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  });
}

/** Drag-move: relocate `id` under `parentId` at `index` (active tree). */
export function moveElementTo(id, parentId, index) {
  let moved = false;
  const ok = commit('Move element', (draft) => {
    const tree = activeTree(draft);
    if (!tree || id === parentId) return false;
    // cannot move into own descendant
    let moving = null;
    walk(tree.root, (n) => { if (n.id === id) moving = n; });
    if (!moving) return false;
    let isDesc = false;
    walk(moving, (n) => { if (n.id === parentId) isDesc = true; });
    if (isDesc) return false;

    let node = null;
    let oldParent = null;
    let removedIndex = -1;
    const rec = (n) => {
      if (!n.children) return false;
      const i = n.children.findIndex((c) => c.id === id);
      if (i >= 0) { node = n.children[i]; oldParent = n; removedIndex = i; n.children.splice(i, 1); return true; }
      return n.children.some(rec);
    };
    rec(tree.root);
    if (!node || !oldParent) return false;
    let parent = null;
    const findP = (n) => { if (n.id === parentId) { parent = n; return; } if (n.children) n.children.forEach(findP); };
    findP(tree.root);
    if (!parent) return false;
    let idx = index;
    if (oldParent === parent && removedIndex < idx) idx -= 1;
    idx = Math.max(0, Math.min(idx, parent.children.length));
    parent.children.splice(idx, 0, node);
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    moved = true;
    return true;
  });
  if (ok && moved) select(id);
  return ok;
}

/** Update a single element in the active tree (page or component master). */
export function updateNode(id, recipe, { label = 'Edit element', coalesce = null } = {}) {
  return commit(label, (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    let target = null;
    walk(tree.root, (n) => { if (n.id === id) target = n; });
    if (!target) return false;
    const res = recipe(target, draft);
    if (res === false) return false;
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  }, { coalesce });
}

/** Update several nodes of the active tree in one undo step. */
export function updateNodeBatch(ids, recipe, label = 'Edit elements') {
  const wanted = new Set(ids || []);
  if (!wanted.size) return false;
  return commit(label, (draft) => {
    const tree = activeTree(draft);
    if (!tree) return false;
    let touched = 0;
    walk(tree.root, (n) => {
      if (!wanted.has(n.id)) return;
      recipe(n, draft);
      touched++;
    });
    if (!touched) return false;
    if (tree.masterId) syncMasterInstances(draft, tree.masterId);
    return true;
  });
}

/** Update any node across all pages (for library ops). */
export function updateNodeEverywhere(id, recipe, opts = {}) {
  return commit(opts.label || 'Edit element', (draft) => {
    let target = null;
    for (const page of draft.pages) {
      walk(page.root, (n) => { if (n.id === id) target = n; });
      if (target) break;
    }
    if (!target) return false;
    recipe(target, draft);
    return true;
  }, opts);
}
