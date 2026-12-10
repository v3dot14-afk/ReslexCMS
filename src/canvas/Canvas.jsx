// The Stage: an iframe where the page is rendered and visually edited.
import { useEffect, useRef, useCallback, useState } from 'react';
import {
  getState, useStore, select, toggleSelect, setUi, toast, insertNodes,
  updateNode, openContextMenu, moveElementTo, insertComponentInstance,
  treeRoot, setActivePage,
} from '../store.js';
import { useHover, setHover, getHover } from '../hoverStore.js';
import {
  findNode, nodeLabel, isText, VOID_TAGS, parseHtml, textNode, walk,
} from '../model.js';
import { canvasCss, renderPageBody, themeHref } from '../render.js';
import { fontLinkHref } from '../data/styleData.js';
import { componentByKey, blockByKey } from '../data/registry.js';
import { getDragPayload } from '../dragState.js';
import { STAGE_SRCDOC, localUrl } from './stageDoc.js';

/** Books behave differently on the stage: page margins and a page box. */
function bookStageCss(project) {
  if (project.format !== 'epub') return '';
  const book = project.book || {};
  const w = book.pageWidth || 1200;
  const h = book.pageHeight || 1600;
  return `
/* book stage — never exported */
body.bss-book { background: #fff; }
body.bss-fixed #bss-stage {
  width: ${w}px; min-height: ${h}px; position: relative; overflow: hidden; margin: 0 auto;
  box-shadow: 0 0 0 1px rgba(0,0,0,.12);
}
body.bss-fixed #bss-stage .fx-cover-wrap { width: ${w}px; height: ${h}px; }
body.bss-fixed #bss-stage > div > .book-cover,
body.bss-fixed #bss-stage > div > .po-cover,
body.bss-fixed #bss-stage > div > .fx-cover-wrap,
body.bss-fixed #bss-stage > div > .fx-page { min-height: ${h}px; }
body.bss-fixed #bss-stage::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  border: 1px dashed rgba(79, 140, 255, .35);
}`;
}

const DRAG_TYPE = 'application/x-reslex-builder';

/* ------------------------------------------------------------------ helpers */

function pageRoot(project) {
  // component isolation mode: the stage renders the master's subtree
  const editing = getState().ui.editingComponent;
  if (editing) {
    const m = (project.componentMasters || []).find((x) => x.id === editing);
    if (m) {
      return { id: '__component__', slug: '__component__.html', name: m.name, title: m.name, root: m.node };
    }
  }
  const page = project.pages.find((p) => p.id === project.activePageId) || project.pages[0];
  return page || null;
}

function canHaveChildren(node) {
  if (!node || isText(node)) return false;
  if (VOID_TAGS.has(node.tag)) return false;
  if (node.tag === 'textarea' || node.tag === 'select' || node.tag === 'option') return false;
  return true;
}

function isEditableNode(node) {
  if (!node || isText(node)) return true;
  if (VOID_TAGS.has(node.tag)) return false;
  if (['input', 'textarea', 'select', 'img', 'video', 'iframe', 'hr', 'br'].includes(node.tag)) return false;
  // fully-text children (or empty) are safely editable as a whole
  return (node.children || []).every((c) => isText(c));
}

function isInteractiveDom(el) {
  const tag = el.tagName.toLowerCase();
  return ['input', 'textarea', 'select', 'option', 'video', 'audio'].includes(tag);
}

/* ------------------------------------------------------------------ smart guides */

const GUIDE_THRESHOLD = 6;

/** Rects to compare against: everything on the stage except the dragging source. */
function guideCandidates(doc, excludeId) {
  const out = [];
  const stage = doc.getElementById('bss-stage') || doc.body;
  const els = stage.querySelectorAll('[data-rid]');
  for (const el of els) {
    const id = el.getAttribute('data-rid');
    if (!id || id === excludeId) continue;
    if (el.closest('#bss-overlay')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 && r.height < 2) continue;
    out.push({ id, r });
    if (out.length > 400) break;
  }
  return out;
}

/**
 * Alignment guides for the rect the dropped element will occupy.
 * Returns { vert: [{x, y1, y2, delta}], horz: [{y, x1, x2, delta}] }.
 */
function computeGuides(doc, rect, excludeId) {
  const T = GUIDE_THRESHOLD;
  const vert = new Map(); // key: rounded x
  const horz = new Map();
  const cur = {
    l: rect.left, cx: rect.left + rect.width / 2, r: rect.left + rect.width,
    t: rect.top, cy: rect.top + rect.height / 2, b: rect.top + rect.height,
  };
  for (const { r } of guideCandidates(doc, excludeId)) {
    const cand = {
      l: r.left, cx: r.left + r.width / 2, r: r.right,
      t: r.top, cy: r.top + r.height / 2, b: r.bottom,
    };
    // vertical lines from left/center/right edges
    for (const ck of ['l', 'cx', 'r']) {
      const d = Math.abs(cur[ck] - cand[ck]);
      if (d > T) continue;
      const x = Math.round(cand[ck]);
      const prev = vert.get(x);
      const span = { y1: r.top, y2: r.bottom, delta: d };
      if (prev) {
        prev.y1 = Math.min(prev.y1, span.y1);
        prev.y2 = Math.max(prev.y2, span.y2);
        prev.delta = Math.min(prev.delta, span.delta);
      } else {
        vert.set(x, { x, ...span });
      }
    }
    // horizontal lines from top/center/bottom edges
    for (const ck of ['t', 'cy', 'b']) {
      const d = Math.abs(cur[ck] - cand[ck]);
      if (d > T) continue;
      const y = Math.round(cand[ck]);
      const prev = horz.get(y);
      const span = { x1: r.left, x2: r.right, delta: d };
      if (prev) {
        prev.x1 = Math.min(prev.x1, span.x1);
        prev.x2 = Math.max(prev.x2, span.x2);
        prev.delta = Math.min(prev.delta, span.delta);
      } else {
        horz.set(y, { y, ...span });
      }
    }
  }
  // each guide only spans the elements it relates to (plus the landing rect)
  const vertList = Array.from(vert.values()).map((g) => ({
    ...g,
    y1: Math.min(g.y1, rect.top),
    y2: Math.max(g.y2, rect.top + rect.height),
  }));
  const horzList = Array.from(horz.values()).map((g) => ({
    ...g,
    x1: Math.min(g.x1, rect.left),
    x2: Math.max(g.x2, rect.left + rect.width),
  }));
  const byDelta = (a, b) => a.delta - b.delta;
  return {
    vert: vertList.sort(byDelta).slice(0, 4),
    horz: horzList.sort(byDelta).slice(0, 4),
  };
}

/* ------------------------------------------------------------------ landing size */

/**
 * Work out how big the dropped thing will be so smart guides can compare it.
 * - dragging an existing element → its own size
 * - dragging a block/component → measure it off-screen in the stage document
 */
function annotateLanding(doc, drop, info) {
  let w = 0;
  let h = 0;
  let srcId = null;
  if (info.payload?.type === 'node' && info.payload.id) {
    const src = doc.querySelector(`[data-rid="${String(info.payload.id).replace(/"/g, '\\"')}"]`);
    if (src) {
      const r = src.getBoundingClientRect();
      w = r.width;
      h = r.height;
      srcId = info.payload.id;
    }
  }
  if ((!w || !h) && info.heightOnly) {
    w = drop.rect.width || 0;
    h = info.heightOnly;
  }

  if (drop.orientation === 'box') {
    if (w) drop.rect.width = w;
    if (h) drop.rect.height = h;
  } else if (drop.orientation === 'h') {
    // horizontal indicator: the element will occupy a full row
    const host = hostRectOf(doc, drop);
    drop.rect.x = host ? host.left : 0;
    drop.rect.len = host ? host.width : drop.rect.len;
    if (h) drop.rect.height = h;
  } else if (drop.orientation === 'v') {
    if (w) drop.rect.len = Math.max(drop.rect.len, w);
  }
  drop.sourceId = srcId;
}

function hostRectOf(doc, drop) {
  if (!drop.parentId) return null;
  const el = doc.querySelector(`[data-rid="${String(drop.parentId).replace(/"/g, '\\"')}"]`);
  return el ? el.getBoundingClientRect() : null;
}

/** Read what is being dragged from the drag payload (data is only available on drop). */
function dragPayloadInfo(e, doc) {
  let payload = null;
  try {
    const raw = e.dataTransfer.getData(DRAG_TYPE);
    if (raw) payload = JSON.parse(raw);
  } catch { payload = null; }
  if (!payload) {
    // during dragover most browsers hide the data — remember the last known payload
    payload = getDragPayload();
  }
  let heightOnly = 0;
  if (payload && (payload.type === 'component' || payload.type === 'block')) {
    heightOnly = measureLibraryItem(doc, payload);
  }
  return { payload, heightOnly };
}

let measureHost = null;

/** Measure a library block/component in an isolated, invisible wrapper. */
function measureLibraryItem(doc, payload) {
  const item = payload.type === 'component' ? componentByKey(payload.key) : blockByKey(payload.key);
  if (!item?.html) return 0;
  const host = doc.getElementById('bss-stage') || doc.body;
  const hostWidth = host.clientWidth || 1200;
  if (!measureHost) {
    measureHost = doc.createElement('div');
    measureHost.className = 'bss-measure';
    measureHost.style.cssText = `position:absolute;left:-99999px;top:0;width:${hostWidth}px;visibility:hidden;pointer-events:none;`;
  }
  if (!measureHost.isConnected) host.appendChild(measureHost);
  measureHost.style.width = `${hostWidth}px`;
  measureHost.innerHTML = item.html;
  const h = measureHost.getBoundingClientRect().height;
  measureHost.innerHTML = '';
  return h;
}

/* ------------------------------------------------------------------ component */

export default function Canvas() {
  const st = useStore();
  const hoverId = useHover();
  const iframeRef = useRef(null);
  const editingRef = useRef(null); // { id, el }
  const dragRef = useRef(null);    // { startX, startY, started, mode, id }
  const dropRef = useRef(null);    // { parentId, index, orientation, rect, label }
  const [loaded, setLoaded] = useState(false);

  const page = st.project ? pageRoot(st.project) : null;
  const zoom = st.ui.zoom;
  const vp = st.ui.viewport;
  const ui = st.ui;

  /* ------------------------------------------------------------ build */

  const build = useCallback(() => {
    const iframe = iframeRef.current;
    const project = getState().project;
    if (!iframe || !project) return;
    const doc = iframe.contentDocument;
    if (!doc || !doc.body) return;
    const pg = pageRoot(project);
    if (!pg) return;

    const sx = doc.documentElement.scrollLeft;
    const sy = doc.documentElement.scrollTop;

    const themeEl = doc.getElementById('bss-theme');
    if (themeEl) themeEl.setAttribute('href', localUrl(themeHref(project.theme)));

    const iconsEl = doc.getElementById('bss-icons');
    if (iconsEl && !iconsEl.getAttribute('href')) {
      iconsEl.setAttribute('href', localUrl('vendor/css/bootstrap-icons.min.css'));
    }

    const fontsEl = doc.getElementById('bss-fonts');
    if (fontsEl) {
      const href = project.font ? fontLinkHref(project.font) : '';
      if (href && fontsEl.getAttribute('href') !== href) fontsEl.setAttribute('href', href);
      else if (!href) fontsEl.removeAttribute('href');
    }

    const gen = doc.getElementById('bss-generated');
    if (gen) gen.textContent = canvasCss(project, pg) + bookStageCss(project);

    // fixed-layout books: the stage shows a real page of the book's proportions
    const book = project.format === 'epub' ? project.book || {} : null;
    const fixedPage = book && (pg.epub?.fixedLayout ?? book.layout === 'fixed');
    if (book) {
      doc.body.classList.add('bss-book');
      doc.body.classList.toggle('bss-fixed', !!fixedPage);
      doc.body.style.width = '';
      if (fixedPage) {
        doc.body.style.width = `${book.pageWidth || 1200}px`;
        doc.documentElement.style.setProperty('--book-page-h', `${book.pageHeight || 1600}px`);
      }
    } else {
      doc.body.classList.remove('bss-book', 'bss-fixed');
      doc.body.style.width = '';
    }

    const stage = doc.getElementById('bss-stage');
    if (stage) {
      stage.innerHTML = renderPageBody(pg, project);
      // broken images fall back to a visible placeholder instead of a blank box
      if (iframe.contentWindow && iframe.contentWindow.__bssImageScan) {
        iframe.contentWindow.__bssImageScan(stage);
      }
    }

    doc.documentElement.scrollLeft = sx;
    doc.documentElement.scrollTop = sy;
    if (iframe.contentWindow) {
      iframe.contentWindow.scrollTo(sx, sy);
    }

    editingRef.current = null;
    doc.body.classList.remove('bss-editing');
    clearOverlay(doc);
    updateOverlay();
    // updateOverlay is declared below and is stable ([]); excluded intentionally
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------------------------------------ overlay */

  const clearOverlay = (doc) => {
    const ov = doc.getElementById('bss-overlay');
    if (ov) ov.innerHTML = '';
  };

  const updateOverlay = useCallback(() => {
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    const ov = doc?.getElementById('bss-overlay');
    if (!doc || !ov) return;
    const s = getState();
    const pg = pageRoot(s.project);
    if (!pg) return;

    ov.innerHTML = '';
    const scrollX = doc.documentElement.scrollLeft || doc.body.scrollLeft || 0;
    const scrollY = doc.documentElement.scrollTop || doc.body.scrollTop || 0;

    const makeBox = (id, cls, labelText) => {
      const el = doc.querySelector(`[data-rid="${cssEscape(id)}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;
      const box = doc.createElement('div');
      box.className = `bss-box ${cls}`;
      box.style.left = `${r.left + scrollX - 1}px`;
      box.style.top = `${r.top + scrollY - 1}px`;
      box.style.width = `${r.width + 2}px`;
      box.style.height = `${r.height + 2}px`;
      ov.appendChild(box);
      if (labelText) {
        const label = doc.createElement('div');
        label.className = `bss-label ${cls === 'bss-sel' ? 'bss-label-sel' : ''}`;
        label.textContent = labelText;
        label.style.left = `${r.left + scrollX - 1}px`;
        label.style.top = `${r.top + scrollY - 1}px`;
        ov.appendChild(label);
      }
      return { box, r };
    };

    const selectedIds = s.ui.selectedIds || [];
    const hovered = getHover();
    if (hovered && !selectedIds.includes(hovered)) {
      const n = findNode(pg.root, hovered);
      if (n) makeBox(hovered, 'bss-hover', nodeLabel(n));
    }
    for (const id of selectedIds) {
      const n = findNode(pg.root, id);
      if (n) makeBox(id, 'bss-sel', id === s.ui.selectedId ? nodeLabel(n) : null);
    }

    // drop indicator
    const d = dropRef.current;
    if (d) {
      const line = doc.createElement('div');
      if (d.orientation === 'box') {
        line.className = 'bss-box bss-drop';
        line.style.left = `${d.rect.left + scrollX}px`;
        line.style.top = `${d.rect.top + scrollY}px`;
        line.style.width = `${d.rect.width}px`;
        line.style.height = `${d.rect.height}px`;
      } else if (d.orientation === 'v') {
        line.className = 'bss-line';
        line.style.left = `${d.rect.x + scrollX}px`;
        line.style.top = `${d.rect.y + scrollY - 1.5}px`;
        line.style.width = `${d.rect.len}px`;
        line.style.height = '3px';
        line.style.transformOrigin = 'center';
        // vertical line: rotate visual
        line.style.width = '3px';
        line.style.height = `${d.rect.len}px`;
        line.style.left = `${d.rect.x + scrollX - 1.5}px`;
        line.style.top = `${d.rect.y + scrollY}px`;
      } else {
        line.className = 'bss-line';
        line.style.left = `${d.rect.x + scrollX}px`;
        line.style.top = `${d.rect.y + scrollY - 1.5}px`;
        line.style.width = `${d.rect.len}px`;
      }
      ov.appendChild(line);

      // smart guides: alignment of the landing rect with neighbouring elements
      const landing = d.orientation === 'box'
        ? { left: d.rect.left, top: d.rect.top, width: d.rect.width, height: d.rect.height }
        : d.orientation === 'v'
          ? { left: d.rect.x, top: d.rect.y, width: 1, height: d.rect.len }
          : { left: d.rect.x, top: d.rect.y, width: d.rect.len, height: 1 };
      const guides = computeGuides(doc, landing, d.sourceId);
      for (const g of guides.vert) {
        const gl = doc.createElement('div');
        gl.className = 'bss-guide bss-guide-v';
        gl.style.left = `${g.x + scrollX}px`;
        gl.style.top = `${g.y1 + scrollY}px`;
        gl.style.height = `${Math.max(2, g.y2 - g.y1)}px`;
        ov.appendChild(gl);
      }
      for (const g of guides.horz) {
        const gl = doc.createElement('div');
        gl.className = 'bss-guide bss-guide-h';
        gl.style.top = `${g.y + scrollY}px`;
        gl.style.left = `${g.x1 + scrollX}px`;
        gl.style.width = `${Math.max(2, g.x2 - g.x1)}px`;
        ov.appendChild(gl);
      }
    }
  }, []);

  /* ------------------------------------------------------------ drop math */

  const computeDrop = useCallback((clientX, clientY) => {
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!doc) return null;
    const stack = doc.elementsFromPoint(clientX, clientY);
    let target = null;
    for (const el of stack) {
      if (el.closest && el.closest('#bss-overlay')) continue;
      if (el.hasAttribute && el.hasAttribute('data-rid')) { target = el; break; }
    }
    if (!target) return null;

    const rid = target.getAttribute('data-rid');
    const s = getState();
    const pg = pageRoot(s.project);
    if (!pg) return null;
    const model = findNode(pg.root, rid);
    if (!model) return null;

    const rect = target.getBoundingClientRect();
    const edge = Math.min(48, rect.height * 0.3);

    // sibling insertion near top/bottom edges
    if (canHaveChildren(model) && target.parentElement) {
      const parentRid = parentRidOf(target);
      if (clientY < rect.top + edge && parentRid) {
        return { parentId: parentRid, index: indexOfRid(target), orientation: 'h',
          rect: { x: rect.left, y: rect.top, len: rect.width } };
      }
      if (clientY > rect.bottom - edge && parentRid) {
        return { parentId: parentRid, index: indexOfRid(target) + 1, orientation: 'h',
          rect: { x: rect.left, y: rect.bottom, len: rect.width } };
      }
      // inside: find child insertion index
      const childEls = Array.from(target.children).filter((c) => c.hasAttribute('data-rid'));
      if (!childEls.length) {
        return { parentId: rid, index: 0, orientation: 'box',
          rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
      }
      let index = childEls.length;
      let lineRect = null;
      for (let i = 0; i < childEls.length; i++) {
        const cr = childEls[i].getBoundingClientRect();
        const midY = cr.top + cr.height / 2;
        const midX = cr.left + cr.width / 2;
        if (clientY < midY || (Math.abs(clientY - midY) < cr.height * 0.4 && clientX < midX)) {
          index = i;
          const prev = i > 0 ? childEls[i - 1].getBoundingClientRect() : null;
          if (prev && Math.abs(prev.top - cr.top) < 8 && cr.left >= prev.right - 12) {
            // row layout → vertical line between
            const x = (prev.right + cr.left) / 2;
            lineRect = { x, y: Math.min(prev.top, cr.top), len: Math.max(prev.height, cr.height), orientation: 'v' };
          } else {
            const y = i > 0 ? (childEls[i - 1].getBoundingClientRect().bottom + cr.top) / 2 : cr.top;
            const x = Math.min(prev ? prev.left : cr.left, cr.left);
            const w = Math.max(prev ? prev.right - prev.left : 0, cr.width);
            lineRect = { x, y, len: w, orientation: 'h' };
          }
          break;
        }
      }
      if (lineRect) {
        return { parentId: rid, index, orientation: lineRect.orientation, rect: lineRect };
      }
      return { parentId: rid, index, orientation: 'box',
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
    }

    // void / non-container: sibling insert
    const parentRid = parentRidOf(target);
    if (!parentRid) return null;
    const isLast = indexOfRid(target) === target.parentElement.children.length - 1;
    return { parentId: parentRid, index: indexOfRid(target) + (isLast ? 1 : 0), orientation: 'h',
      rect: isLast
        ? { x: rect.left, y: rect.bottom, len: rect.width }
        : { x: rect.left, y: rect.top, len: rect.width } };

    function parentRidOf(el) {
      let p = el.parentElement;
      while (p && !p.hasAttribute('data-rid')) p = p.parentElement;
      return p ? p.getAttribute('data-rid') : null;
    }
    function indexOfRid(el) {
      const sibs = Array.from(el.parentElement.children).filter((c) => c.hasAttribute('data-rid'));
      return sibs.indexOf(el);
    }
  }, []);

  const cssEscape = (s) => String(s).replace(/"/g, '\\"');

  /* ------------------------------------------------------------ events */

  const bindEvents = useCallback((doc) => {
    const getRid = (e) => {
      const el = e.target;
      if (!el || !el.closest) return null;
      if (el.closest('#bss-overlay')) return null;
      const t = el.closest('[data-rid]');
      return t ? t.getAttribute('data-rid') : null;
    };

    const onMouseMove = (e) => {
      if (editingRef.current) return;

      // drag-to-move in progress?
      const d = dragRef.current;
      if (d && !d.started) {
        const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
        if (dist > 6) {
          d.started = true;
          d.mode = 'move';
          doc.body.classList.add('bss-dragging');
        }
      }
      if (d && d.started && d.mode === 'move') {
        const drop = computeDrop(e.clientX, e.clientY);
        dropRef.current = drop;
        updateOverlay();
        return;
      }

      const rid = getRid(e);
      if (rid !== getHover()) setHover(rid);
      // overlay refreshes via the hoverId effect — no per-mousemove rebuild
    };

    const onClick = (e) => {
      // commit inline edit first
      if (editingRef.current && editingRef.current.el !== e.target) {
        commitInlineEdit(true);
      }
      const rid = getRid(e);
      if (!rid) {
        if (!editingRef.current) select(null);
        return;
      }
      // Alt+click on a link follows it to the matching page (Ctrl stays multi-select)
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const link = e.target.closest && e.target.closest('a[href]');
        const href = link?.getAttribute('href') || '';
        const slug = href.replace(/^\.?\//, '');
        if (slug && /\.html?$/i.test(slug)) {
          const target = getState().project?.pages.find((p) => p.slug === slug);
          if (target) {
            e.preventDefault();
            e.stopPropagation();
            setActivePage(target.id);
            toast(`Opened ${target.name}`, 'success');
            return;
          }
        }
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        toggleSelect(rid);
      } else {
        select(rid);
      }
      // scroll into view if needed
      const el = doc.querySelector(`[data-rid="${cssEscape(rid)}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > doc.documentElement.clientHeight) {
          el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    };

    const onDblClick = (e) => {
      const rid = getRid(e);
      if (!rid) return;
      e.preventDefault();
      e.stopPropagation();
      startInlineEdit(rid, e.target);
    };

    const onContextMenu = (e) => {
      const rid = getRid(e);
      if (!rid) return;
      e.preventDefault();
      select(rid);
      import('../ui/context.js').then(({ canvasContextMenu }) => {
        openContextMenu(e.clientX, e.clientY, canvasContextMenu(rid));
      });
    };

    const onDragOver = (e) => {
      e.preventDefault();
      const has = Array.from(e.dataTransfer.types || []).some((t) => t === DRAG_TYPE || t === 'Files');
      if (!has) return;
      if (e.dataTransfer.types.includes('Files')) {
        // file drop handled on drop
        e.dataTransfer.dropEffect = 'copy';
        return;
      }
      e.dataTransfer.dropEffect = 'copy';
      const drop = computeDrop(e.clientX, e.clientY);
      if (drop) {
        const info = dragPayloadInfo(e, doc);
        drop.sourceId = info.sourceId;
        annotateLanding(doc, drop, info);
      }
      dropRef.current = drop;
      updateOverlay();
    };

    const onDragLeave = (e) => {
      if (e.relatedTarget === null) {
        dropRef.current = null;
        updateOverlay();
      }
    };

    const onDrop = (e) => {
      e.preventDefault();
      const drop = dropRef.current;
      dropRef.current = null;
      updateOverlay();

      // image files → upload into media + insert
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length && files[0].type.startsWith('image/')) {
        import('../panels/media.js').then(({ addImageFile, insertImageNode }) => {
          addImageFile(files[0]).then((img) => {
            if (!img) return;
            insertImageNode(img, drop);
          }).catch(() => toast('Failed to read image', 'error'));
        });
        return;
      }

      const raw = e.dataTransfer.getData(DRAG_TYPE);
      if (!raw) return;
      let payload;
      try { payload = JSON.parse(raw); } catch { return; }
      if (!drop) return;

      if (payload.type === 'component' || payload.type === 'block') {
        const item = payload.type === 'component' ? componentByKey(payload.key) : blockByKey(payload.key);
        if (!item) return;
        const used = new Set();
        walk(pageRoot(getState().project).root, (n) => used.add(n.id));
        const { nodes } = parseHtml(item.html, used);
        insertNodes(nodes, drop.parentId, drop.index);
      } else if (payload.type === 'node') {
        const root = treeRoot();
        if (payload.id === drop.parentId) return;
        let isDesc = false;
        walk(findNode(root, payload.id) || { children: [] }, (n) => { if (n.id === drop.parentId) isDesc = true; });
        if (isDesc) { toast('Cannot drop an element inside itself', 'error'); return; }
        moveElementTo(payload.id, drop.parentId, drop.index);
      } else if (payload.type === 'component-link') {
        insertComponentInstance(payload.key, drop.parentId, drop.index);
      }
    };

    doc.addEventListener('mousemove', onMouseMove, true);
    doc.addEventListener('click', onClick, true);
    doc.addEventListener('dblclick', onDblClick, true);
    doc.addEventListener('contextmenu', onContextMenu, true);
    doc.addEventListener('dragover', onDragOver, true);
    doc.addEventListener('dragleave', onDragLeave, true);
    doc.addEventListener('drop', onDrop, true);
    doc.addEventListener('scroll', () => updateOverlay(), true);

    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      if (editingRef.current) {
        if (editingRef.current.el.contains(e.target)) return;
        commitInlineEdit(true);
      }
      const rid = getRid(e);
      if (!rid) return;
      if (isInteractiveDom(e.target)) return;
      dragRef.current = { startX: e.clientX, startY: e.clientY, started: false, id: rid };
    };
    const onMouseUp = () => {
      const d = dragRef.current;
      dragRef.current = null;
      if (d && d.started) {
        doc.body.classList.remove('bss-dragging');
        const drop = dropRef.current;
        dropRef.current = null;
        updateOverlay();
        if (drop && drop.parentId !== d.id) {
          const root = treeRoot();
          let isDesc = false;
          walk(findNode(root, d.id) || { children: [] }, (n) => { if (n.id === drop.parentId) isDesc = true; });
          if (!isDesc && drop.parentId !== d.id) {
            moveElementTo(d.id, drop.parentId, drop.index);
          }
        }
      }
    };
    const onDragEnd = () => {
      dropRef.current = null;
      updateOverlay();
    };
    doc.addEventListener('mousedown', onMouseDown, true);
    doc.addEventListener('mouseup', onMouseUp, true);
    doc.addEventListener('dragend', onDragEnd, true);
    doc.addEventListener('drop', onDragEnd, true);
    // commitInlineEdit/startInlineEdit are recreated per render but only read
    // refs + getState() — safe to bind once per document
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computeDrop, updateOverlay]);

  /* ------------------------------------------------------------ inline edit */

  const commitInlineEdit = (save) => {
    const editing = editingRef.current;
    if (!editing) return;
    const { id, el } = editing;
    editingRef.current = null;
    const doc = iframeRef.current?.contentDocument;
    if (doc) doc.body.classList.remove('bss-editing');
    el.removeAttribute('contenteditable');
    const newText = el.innerText.replace(/\n$/, '');
    if (save) {
      const s = getState();
      const pg = pageRoot(s.project);
      const node = pg ? findNode(pg.root, id) : null;
      if (node) {
        const oldText = (node.children || []).filter(isText).map((c) => c.text).join('');
        if (oldText !== newText) {
          updateNode(id, (n) => {
            n.children = [textNode(newText)];
            return true;
          }, { label: 'Edit text' });
        }
      }
    } else {
      // revert
      const s = getState();
      const pg = pageRoot(s.project);
      const node = pg ? findNode(pg.root, id) : null;
      if (node) el.innerText = (node.children || []).filter(isText).map((c) => c.text).join('');
    }
    updateOverlay();
  };

  const startInlineEdit = (rid, target) => {
    const s = getState();
    const pg = pageRoot(s.project);
    if (!pg) return;
    let node = findNode(pg.root, rid);
    let el = target.closest('[data-rid]');
    // climb to a fully-text element if needed
    while (node && el && !isEditableNode(node)) {
      const parentEl = el.parentElement;
      const parentRid = parentEl?.getAttribute('data-rid');
      if (!parentRid) break;
      const pn = findNode(pg.root, parentRid);
      if (!pn) break;
      node = pn;
      el = parentEl;
      if (isEditableNode(node)) break;
    }
    if (!node || !el || !isEditableNode(node)) {
      toast('This element has rich content — edit it in Code view', 'info');
      return;
    }
    if (editingRef.current) commitInlineEdit(true);
    editingRef.current = { id: node.id, el };
    const doc = iframeRef.current.contentDocument;
    doc.body.classList.add('bss-editing');
    el.setAttribute('contenteditable', 'true');
    el.focus();
    // select all
    const range = doc.createRange();
    range.selectNodeContents(el);
    const sel = doc.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    setUi({ editingId: node.id });

    const onKey = (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); finish(true); }
      if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    };
    const onBlur = () => finish(true);
    const finish = (save) => {
      el.removeEventListener('keydown', onKey, true);
      el.removeEventListener('blur', onBlur, true);
      commitInlineEdit(save);
      setUi({ editingId: null });
    };
    el.addEventListener('keydown', onKey, true);
    el.addEventListener('blur', onBlur, true);
  };

  /* ------------------------------------------------------------ effects */

  useEffect(() => {
    if (!loaded) return;
    // rAF-throttle: bursts of commits (sliders, typing) rebuild at most
    // once per frame instead of once per keystroke
    const raf = requestAnimationFrame(() => build());
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, st.docVersion, page?.id, st.ui.editingComponent]);

  useEffect(() => {
    if (!loaded) return;
    updateOverlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, st.ui.selectedIds, hoverId, zoom, vp.width]);

  useEffect(() => {
    const onResize = () => updateOverlay();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [updateOverlay]);

  // A "reveal" request comes from anywhere that jumps to an element (Links
  // panel, outline, index, find). It is keyed by a sequence number, so jumping
  // to the element that is already selected still scrolls it into view.
  useEffect(() => {
    const rid = st.ui.revealId;
    if (!loaded || !rid) return;
    const doc = iframeRef.current?.contentDocument;
    const el = doc?.querySelector(`[data-rid="${cssEscape(rid)}"]`);
    if (!el) return;
    const frame = doc.documentElement;
    const r = el.getBoundingClientRect();
    const viewH = frame.clientHeight || doc.body?.clientHeight || 0;
    const viewW = frame.clientWidth || doc.body?.clientWidth || 0;
    const above = r.top < 0;
    const below = r.bottom > viewH;
    const offside = r.left < 0 || r.right > viewW;
    if (above || below || offside) {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      setTimeout(updateOverlay, 320);
    } else {
      updateOverlay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, st.ui.revealSeq]);

  // bind events once per iframe document (handles StrictMode remounts too)
  const boundDocRef = useRef(null);
  const setupDoc = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body || !doc.getElementById('bss-stage')) return false;
    if (boundDocRef.current === doc) return true;
    boundDocRef.current = doc;
    bindEvents(doc);
    setLoaded(true);
    build();
    return true;
  }, [bindEvents, build]);

  useEffect(() => {
    const iv = iframeRef.current;
    if (!iv) return;
    setupDoc();
    const onLoad = () => { boundDocRef.current = null; setupDoc(); };
    iv.addEventListener('load', onLoad);
    return () => iv.removeEventListener('load', onLoad);
  }, [setupDoc]);

  /* ------------------------------------------------------------ render */

  const stageWrapRef = useRef(null);
  const [wrapW, setWrapW] = useState(1200);
  const [wrapH, setWrapH] = useState(700);
  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setWrapW(el.clientWidth);
      setWrapH(el.clientHeight);
    });
    ro.observe(el);
    setWrapW(el.clientWidth);
    setWrapH(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  // the iframe always keeps its layout width; zoom is a single transform on it,
  // wrapped in a box of the scaled size so the stage can scroll correctly
  // a fixed-layout book page has its own size; the stage fits it on screen
  const bookPage = st.project?.format === 'epub'
    ? (() => {
      const book = st.project.book || {};
      const fixed = st.project.pages?.find((p) => p.id === st.project.activePageId)?.epub?.fixedLayout
        ?? book.layout === 'fixed';
      return fixed ? { w: Number(book.pageWidth) || 1200, h: Number(book.pageHeight) || 1600 } : null;
    })()
    : null;
  const fit = bookPage
    ? Math.min(1, (wrapW - 34) / bookPage.w, (wrapH - 30) / bookPage.h)
    : 1;
  const viewZoom = +(zoom * fit).toFixed(4);

  const iframeWidth = bookPage ? bookPage.w
    : vp.width ? vp.width : Math.max(320, Math.floor((wrapW - 34) / zoom));
  const iframeHeight = bookPage ? bookPage.h : Math.max(380, Math.floor((wrapH - 30) / zoom));

  // publish the stage viewport so Preview can reproduce it exactly
  useEffect(() => {
    if (ui.stageWidth !== iframeWidth) setUi({ stageWidth: iframeWidth });
  }, [iframeWidth, ui.stageWidth]);

  return (
    <div className="stage-wrap" ref={stageWrapRef} data-viewport={vp.name}>
      <div
        className="stage-shadow"
        style={{ width: `${Math.round(iframeWidth * viewZoom) + 2}px`, height: `${Math.round(iframeHeight * viewZoom) + 2}px` }}
      >
        <div
          className="stage-frame"
          style={{ width: `${iframeWidth}px`, height: `${iframeHeight}px`, transform: `scale(${viewZoom})` }}
        >
          <iframe
            ref={iframeRef}
            title="Stage"
            className="stage-iframe"
            srcDoc={STAGE_SRCDOC}
            style={{ width: `${iframeWidth}px`, height: `${iframeHeight}px` }}
          />
        </div>
      </div>
      {bookPage ? (
        <div className="stage-width-badge stage-book-badge">
          <i className="bi bi-book"></i> page {bookPage.w}×{bookPage.h} · {Math.round(viewZoom * 100)}%
        </div>
      ) : vp.width ? (
        <div className="stage-width-badge">{vp.width}px</div>
      ) : null}
      {!loaded && <div className="stage-loading">Loading stage…</div>}
    </div>
  );
}


