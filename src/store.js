// Reslex Studio — central store (project + UI state + history).
import { useSyncExternalStore } from 'react';
import { collectIds, uid, walk, isText } from './model.js';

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
    customCss: '',
    customJs: '',
    settings: { websiteUrl: '', minify: false },
    createdAt: Date.now(),
  };
}

function defaultUi() {
  return {
    selectedId: null,   // primary (last picked) — drives Options/Style panels
    selectedIds: [],    // full selection (ctrl/shift+click multi-select)
    editingId: null,
    viewport: { name: 'Responsive', width: null },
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
  };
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
  for (const page of project.pages) {
    let found = null;
    walk(page.root, (n) => { if (n.id === id) found = n; });
    if (found) return id;
  }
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
    toast('Autosave failed — storage full. Export the project to a file.', 'error');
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
    ui: { ...state.ui, selectedId: null, selectedIds: [], editingId: null },
  });
  scheduleAutosave();
}

export function select(id) {
  const ids = id ? [id] : [];
  if (state.ui.selectedId === id && (state.ui.selectedIds || []).length === ids.length) return;
  setUi({ selectedId: id || null, selectedIds: ids, editingId: null });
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
  const item = { id, message, type };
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

export function pageIdsUsed(project) {
  const set = new Set();
  for (const page of project.pages) collectIds(page.root, set);
  return set;
}

/** Insert parsed nodes into the active page under parent/index. */
export function insertNodes(nodes, parentId, index) {
  let firstId = null;
  const ok = commit('Add element', (draft) => {
    const page = draft.pages.find((p) => p.id === draft.activePageId);
    if (!page) return false;
    const used = pageIdsUsed(draft);
    let parent = null;
    walk(page.root, (n) => { if (n.id === parentId) parent = n; });
    if (!parent) {
      parent = page.root;
      parentId = page.root.id;
    }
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
    return true;
  });
  if (ok && firstId) select(firstId);
  return ok;
}

export function deleteSelected() {
  const ids = (state.ui.selectedIds || []).filter(Boolean);
  if (!ids.length) return;
  const ok = commit('Delete', (draft) => {
    const page = draft.pages.find((p) => p.id === draft.activePageId);
    if (!page) return false;
    const targets = topMostIds(page.root, ids).filter((id) => id !== page.root.id);
    if (!targets.length) return false;
    let removed = false;
    for (const id of targets) {
      const rec = (node) => {
        if (!node.children) return false;
        const i = node.children.findIndex((c) => c.id === id);
        if (i >= 0) { node.children.splice(i, 1); removed = true; return true; }
        return node.children.some(rec);
      };
      rec(page.root);
    }
    return removed;
  });
  if (ok) select(null);
}

export function duplicateSelected() {
  const ids = (state.ui.selectedIds || []).filter(Boolean);
  if (!ids.length) return;
  const newIds = [];
  const ok = commit('Duplicate', (draft) => {
    const page = draft.pages.find((p) => p.id === draft.activePageId);
    if (!page) return false;
    const targets = topMostIds(page.root, ids);
    if (!targets.length) return false;
    const used = pageIdsUsed(draft);
    let any = false;
    for (const id of targets) {
      let src = null;
      walk(page.root, (n) => { if (n.id === id) src = n; });
      if (!src) continue;
      const parent = findParentLocal(page.root, id);
      if (!parent) continue;
      const copy = JSON.parse(JSON.stringify(src));
      walk(copy, (n) => {
        if (used.has(n.id)) n.id = uid(isText(n) ? 't' : 'rx');
        used.add(n.id);
      });
      const i = parent.children.findIndex((c) => c.id === id);
      parent.children.splice(i + 1, 0, copy);
      newIds.push(copy.id);
      any = true;
    }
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
  const page = activePage();
  if (!page) return;
  let src = null;
  walk(page.root, (n) => { if (n.id === id) src = n; });
  if (!src) return;
  setUi({ clipboard: JSON.parse(JSON.stringify(src)) });
  toast('Copied to clipboard');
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
    const page = draft.pages.find((p) => p.id === draft.activePageId);
    if (!page) return false;
    const parent = findParentLocal(page.root, id);
    if (!parent) return false;
    const i = parent.children.findIndex((c) => c.id === id);
    const j = i + dir;
    if (j < 0 || j >= parent.children.length) return false;
    const [node] = parent.children.splice(i, 1);
    parent.children.splice(j, 0, node);
    return true;
  });
}

/** Update a single element in the active page. */
export function updateNode(id, recipe, { label = 'Edit element', coalesce = null } = {}) {
  return commit(label, (draft) => {
    const page = draft.pages.find((p) => p.id === draft.activePageId);
    if (!page) return false;
    let target = null;
    walk(page.root, (n) => { if (n.id === id) target = n; });
    if (!target) return false;
    const res = recipe(target, draft);
    return res === false ? false : true;
  }, { coalesce });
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
