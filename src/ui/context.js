// Context menu item builders shared across panels and the stage.
import {
  copySelected, cutSelected, pasteClipboard, duplicateSelected, deleteSelected,
  moveElement, commit, updateNode, select, toast, openDialog, getState,
  setUi, updateLibrary, insertNodes, setActivePage,
  treeRoot, treeOf, enterComponentEdit, createComponentFromSelection,
  detachComponentInstance, updateComponentFromInstance,
  syncMasterInstances,
} from '../store.js';
import { findNode, walk, serializeNode, parseHtml, uid, isText, collectIds, VOID_TAGS } from '../model.js';
import { indexOf, termAnchorPlan, buildIndexHtml } from '../indexing.js';

const sep = () => ({ sep: true });

function currentRoot() {
  return treeRoot();
}

export function canvasContextMenu(rid) {
  const root = currentRoot();
  const node = root ? findNode(root, rid) : null;
  if (!node) return [];
  const isRoot = root && root.id === rid;
  const items = [];

  items.push({ label: 'Cut', icon: 'bi-scissors', shortcut: 'Ctrl+X', onClick: () => cutSelected(), disabled: isRoot });
  items.push({ label: 'Copy', icon: 'bi-clipboard', shortcut: 'Ctrl+C', onClick: () => copySelected() });
  items.push({ label: 'Paste into', icon: 'bi-clipboard-check', shortcut: 'Ctrl+V', onClick: () => pasteClipboard(rid), disabled: !getState().ui.clipboard });
  items.push({ label: 'Duplicate', icon: 'bi-copy', shortcut: 'Ctrl+D', onClick: () => duplicateSelected(), disabled: isRoot });
  items.push(sep());
  items.push({ label: 'Move up', icon: 'bi-arrow-up', onClick: () => moveElement(rid, -1), disabled: isRoot });
  items.push({ label: 'Move down', icon: 'bi-arrow-down', onClick: () => moveElement(rid, 1), disabled: isRoot });
  items.push(sep());

  if (!isText(node)) {
    if (node.componentRef) {
      items.push({ label: 'Edit Component', icon: 'bi-boxes', onClick: () => enterComponentEdit(node.componentRef) });
      items.push({ label: 'Update Component from Instance', icon: 'bi-arrow-repeat', onClick: () => updateComponentFromInstance(rid) });
      items.push({ label: 'Detach Component', icon: 'bi-link-45deg', onClick: () => detachComponentInstance(rid) });
      items.push(sep());
    } else if (!isRoot) {
      items.push({
        label: 'Create Component…', icon: 'bi-boxes',
        onClick: () => openDialog('prompt', {
          title: 'Create component', label: 'Component name',
          value: node.label || 'My Component',
          onOk: (name) => createComponentFromSelection(name),
        }),
      });
    }
    items.push({
      label: 'Add to Library', icon: 'bi-bookmark-star', onClick: () => openDialog('addToLibrary', { id: rid }),
    });
    items.push({
      label: 'Convert to Custom Code', icon: 'bi-code-slash', onClick: () => convertToCustomCode(rid), disabled: isRoot,
    });
    items.push({
      label: 'Copy HTML', icon: 'bi-filetype-html', onClick: () => {
        const html = serializeNode(node, { mode: 'model', pretty: true });
        navigator.clipboard?.writeText(html).then(() => toast('HTML copied')).catch(() => toast('Clipboard unavailable', 'error'));
      },
    });
    items.push(sep());
  }

  items.push({ label: 'Hide / Show', icon: node.hidden ? 'bi-eye' : 'bi-eye-slash', onClick: () => updateNode(rid, (n) => { n.hidden = !n.hidden; }, { label: 'Toggle visibility' }), disabled: isRoot });
  items.push({ label: 'Rename label…', icon: 'bi-pencil', onClick: () => openDialog('renameLabel', { id: rid }), disabled: isRoot });
  items.push(sep());
  items.push({ label: 'Delete', icon: 'bi-trash', shortcut: 'Del', danger: true, onClick: () => deleteSelected(), disabled: isRoot });
  return items;
}

export function convertToCustomCode(rid) {
  const ok = commit('Convert to HTML', (draft) => {
    const tree = treeOf(draft);
    if (!tree) return false;
    let target = null;
    walk(tree.root, (n) => { if (n.id === rid) target = n; });
    if (!target) return false;
    const html = serializeNode(target, { mode: 'model', pretty: true });
    const custom = {
      id: uid(), tag: 'div', class: '', attrs: { 'data-bss': 'custom' },
      styles: { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} },
      children: [{ id: uid('t'), text: html }],
    };
    // replace target in parent
    const rec = (n) => {
      if (!n.children) return false;
      const i = n.children.findIndex((c) => c.id === rid);
      if (i >= 0) { n.children[i] = custom; return true; }
      return n.children.some(rec);
    };
    if (tree.root.id === rid) return false;
    const done = rec(tree.root);
    if (done && tree.masterId) syncMasterInstances(draft, tree.masterId);
    return done;
  });
  if (ok) { select(rid); toast('Converted to Custom Code'); }
}

export function layerContextMenu(rid) {
  const root = currentRoot();
  const node = root ? findNode(root, rid) : null;
  if (!node) return [];
  const isRoot = root && root.id === rid;
  return [
    { label: 'Select', icon: 'bi-cursor', onClick: () => select(rid) },
    { label: 'Copy', icon: 'bi-clipboard', onClick: () => copySelected() },
    { label: 'Paste into', icon: 'bi-clipboard-check', onClick: () => pasteClipboard(rid), disabled: !getState().ui.clipboard },
    { label: 'Duplicate', icon: 'bi-copy', onClick: () => duplicateSelected(), disabled: isRoot },
    { sep: true },
    { label: 'Move up', icon: 'bi-arrow-up', onClick: () => moveElement(rid, -1), disabled: isRoot },
    { label: 'Move down', icon: 'bi-arrow-down', onClick: () => moveElement(rid, 1), disabled: isRoot },
    { sep: true },
    { label: 'Rename label…', icon: 'bi-pencil', onClick: () => openDialog('renameLabel', { id: rid }), disabled: isRoot },
    { label: 'Add to Library', icon: 'bi-bookmark-star', onClick: () => openDialog('addToLibrary', { id: rid }), disabled: isRoot || isText(node) },
    ...(!isText(node) && node.componentRef ? [
      { sep: true },
      { label: 'Edit Component', icon: 'bi-boxes', onClick: () => enterComponentEdit(node.componentRef) },
      { label: 'Update Component from Instance', icon: 'bi-arrow-repeat', onClick: () => updateComponentFromInstance(rid) },
      { label: 'Detach Component', icon: 'bi-link-45deg', onClick: () => detachComponentInstance(rid) },
    ] : []),
    { sep: true },
    { label: 'Delete', icon: 'bi-trash', danger: true, onClick: () => deleteSelected(), disabled: isRoot },
  ];
}

export function componentContextMenu(item) {
  const fav = getState().library.favorites;
  const isFav = fav.includes(item.key);
  return [
    {
      label: isFav ? 'Remove from Favorites' : 'Add to Favorites',
      icon: isFav ? 'bi-star-fill' : 'bi-star',
      onClick: () => {
        updateLibrary((lib) => {
          if (isFav) lib.favorites = lib.favorites.filter((k) => k !== item.key);
          else lib.favorites.push(item.key);
        });
      },
    },
    { label: 'Insert into page', icon: 'bi-plus-circle', onClick: () => insertByKey(item) },
    { label: 'Copy HTML', icon: 'bi-filetype-html', onClick: () => {
      navigator.clipboard?.writeText(item.html).then(() => toast('Component HTML copied')).catch(() => {});
    } },
  ];
}

/** Book blocks that are generated, not copied: their content comes from the book. */
const GENERATED_BLOCKS = {
  'book-index': 'index',
};

export function insertByKey(item) {
  const s = getState();
  const root = treeRoot();
  if (!root) return;
  const generated = GENERATED_BLOCKS[item.key];
  if (generated === 'index') {
    // the index lists terms that already exist in the book, so a static snippet
    // would be a lie — build the real one from the marks instead
    const pages = s.project?.pages || [];
    const idx = indexOf(pages);
    if (!idx.length) {
      toast('Сначала пометьте термины в панели Outline → Index', 'info', 4200);
      return;
    }
    const html = buildIndexHtml(idx, termAnchorPlan(pages));
    const { nodes } = parseHtml(html, collectIds(root));
    if (nodes.length) insertNodes(nodes, root.id, null);
    toast(`Указатель собран из ${idx.length} терминов`, 'success');
    return;
  }
  const used = collectIds(root);
  const { nodes } = parseHtml(item.html, used);
  let parentId = root.id;
  if (s.ui.selectedId) {
    let sel = null;
    walk(root, (n) => { if (n.id === s.ui.selectedId) sel = n; });
    // only treat the selection as a container when it holds element children
    // or is an empty non-void element — never nest into text-only leaves
    if (sel && !isText(sel) && !VOID_TAGS.has(sel.tag)
        && (!(sel.children || []).length || (sel.children || []).some((c) => !isText(c)))) {
      parentId = sel.id;
    }
  }
  insertNodes(nodes, parentId, null);
}

export function pageContextMenu(pageId) {
  return [
    { label: 'Open', icon: 'bi-box-arrow-in-right', onClick: () => setActivePage(pageId) },
    { label: 'Rename…', icon: 'bi-pencil', onClick: () => openDialog('renamePage', { pageId }) },
    { label: 'Duplicate', icon: 'bi-copy', onClick: () => duplicatePage(pageId) },
    { label: 'Page settings…', icon: 'bi-gear', onClick: () => openDialog('pageSettings', { pageId }) },
    { sep: true },
    { label: 'Export HTML', icon: 'bi-download', onClick: () => import('../export.js').then((m) => m.exportPage(pageId)) },
    { label: 'Delete', icon: 'bi-trash', danger: true, onClick: () => deletePage(pageId) },
  ];
}

export function duplicatePage(pageId) {
  let newId = null;
  commit('Duplicate page', (draft) => {
    const src = draft.pages.find((p) => p.id === pageId);
    if (!src) return false;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = uid('pg');
    copy.name = `${src.name} copy`;
    copy.slug = uniqueSlug(draft, src.slug);
    const used = new Set();
    draft.pages.forEach((p) => collectIds(p.root, used));
    walk(copy.root, (n) => {
      if (used.has(n.id)) n.id = uid(isText(n) ? 't' : 'rx');
      used.add(n.id);
    });
    const i = draft.pages.findIndex((p) => p.id === pageId);
    draft.pages.splice(i + 1, 0, copy);
    newId = copy.id;
    return true;
  });
  if (newId) setActivePage(newId);
}

export function deletePage(pageId) {
  const s = getState();
  if (s.project.pages.length <= 1) { toast('A design needs at least one page', 'error'); return; }
  openDialog('confirm', {
    title: 'Delete page',
    message: 'Delete this page and all of its content? This can be undone with Ctrl+Z.',
    confirmLabel: 'Delete',
    onConfirm: () => {
      commit('Delete page', (draft) => {
        const i = draft.pages.findIndex((p) => p.id === pageId);
        if (i < 0) return false;
        draft.pages.splice(i, 1);
        if (draft.activePageId === pageId) draft.activePageId = draft.pages[Math.max(0, i - 1)].id;
        return true;
      });
    },
  });
}

function uniqueSlug(draft, slug) {
  const base = slug.replace(/\.html$/, '');
  let n = 2;
  let candidate = `${base}-${n}.html`;
  while (draft.pages.some((p) => p.slug === candidate)) {
    n += 1;
    candidate = `${base}-${n}.html`;
  }
  return candidate;
}

export function fileContextMenu(fileKey) {
  const isJs = fileKey === 'js';
  const isGenerated = fileKey === 'generated';
  const p = getState().project;
  const cssFile = (p?.cssFiles || []).find((f) => f.id === fileKey) || null;
  const isLocalCss = cssFile && cssFile.type === 'local';
  return [
    { label: 'Open in Editor', icon: 'bi-code-slash', disabled: !!cssFile && cssFile.type === 'external',
      onClick: () => setUi({ editorOpen: true, editorTab: isJs ? 'js' : 'css', editorFile: fileKey }) },
    cssFile && { label: 'Settings…', icon: 'bi-gear', onClick: () => openDialog('cssFileSettings', { fileId: fileKey }) },
    !isGenerated && { label: 'Copy all content', icon: 'bi-clipboard', onClick: () => {
      const proj = getState().project;
      const content = cssFile ? (cssFile.content || '') : isJs ? proj.customJs : '';
      navigator.clipboard?.writeText(content || '').then(() => toast('Copied'));
    } },
    isLocalCss && { label: 'Clear', icon: 'bi-eraser', danger: true, onClick: () => {
      commit('Clear stylesheet', (draft) => {
        const f = (draft.cssFiles || []).find((x) => x.id === fileKey);
        if (!f) return false;
        f.content = '';
        return true;
      });
    } },
    cssFile && { label: 'Delete stylesheet', icon: 'bi-trash', danger: true, onClick: () => {
      commit('Delete stylesheet', (draft) => {
        const i = (draft.cssFiles || []).findIndex((x) => x.id === fileKey);
        if (i < 0) return false;
        draft.cssFiles.splice(i, 1);
        return true;
      });
      const ui = getState().ui;
      if (ui.editorFile === fileKey) setUi({ editorFile: 'generated' });
      toast('Stylesheet deleted');
    } },
  ].filter(Boolean);
}
