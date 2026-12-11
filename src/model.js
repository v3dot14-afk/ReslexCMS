// Reslex Studio — document model.
// The design is a tree of nodes. Elements carry classes, attributes,
// responsive inline styles (rendered into generated CSS) and children.
// Text is modelled as leaf nodes so it can be interleaved with elements.

import { mdToHtml } from './markdown.js';
import { t_ } from './i18n.js';

export const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

export const INLINE_TAGS = new Set([
  'a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'cite', 'code', 'data', 'dfn',
  'em', 'i', 'img', 'kbd', 'mark', 'q', 'rp', 'rt', 'ruby', 's', 'samp',
  'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr',
  'button', 'label', 'input', 'select', 'textarea',
]);

export const BREAKPOINTS = [
  { key: 'base', label: 'All', min: 0 },
  { key: 'sm', label: 'sm', min: 576 },
  { key: 'md', label: 'md', min: 768 },
  { key: 'lg', label: 'lg', min: 992 },
  { key: 'xl', label: 'xl', min: 1200 },
  { key: 'xxl', label: 'xxl', min: 1400 },
];

const BOOLEAN_ATTRS = new Set([
  'allowfullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls',
  'disabled', 'formnovalidate', 'hidden', 'ismap', 'loop', 'multiple',
  'muted', 'nomodule', 'novalidate', 'open', 'readonly', 'required', 'selected',
]);

let uidCounter = 0;
export function uid(prefix = 'rx') {
  uidCounter += 1;
  return `${prefix}${Date.now().toString(36).slice(-4)}${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function textNode(text) {
  return { id: uid('t'), text: String(text ?? '') };
}

export function isText(node) {
  return node && typeof node.text === 'string' && !node.tag;
}

export function el(tag, { id, class: cls = '', attrs = {}, styles, children = [] } = {}) {
  return {
    id: id || uid(),
    tag,
    class: cls,
    attrs: { ...attrs },
    styles: styles || emptyStyles(),
    children,
  };
}

export function emptyStyles() {
  return { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} };
}

/* ------------------------------------------------------------------ traversal */

export function walk(root, fn, parent = null, index = -1) {
  if (!root) return;
  if (fn(root, parent, index) === false) return;
  if (root.children) {
    root.children.forEach((c, i) => walk(c, fn, root, i));
  }
}

export function findNode(root, id) {
  if (!root) return null;
  if (root.id === id) return root;
  if (root.children) {
    for (const c of root.children) {
      const f = findNode(c, id);
      if (f) return f;
    }
  }
  return null;
}

export function findParent(root, id, parent = null) {
  if (!root) return null;
  if (root.id === id) return parent;
  if (root.children) {
    for (const c of root.children) {
      const f = findParent(c, id, root);
      if (f) return f;
    }
  }
  return null;
}

export function findIndex(root, id) {
  if (!root || !root.children) return -1;
  return root.children.findIndex((c) => c.id === id);
}

/** Flat list of element (non-text) nodes in document order. */
export function listElements(root) {
  const out = [];
  walk(root, (n) => {
    if (!isText(n)) out.push(n);
  });
  return out;
}

/** Collect every node id in a tree into a Set. */
export function collectIds(root, set = new Set()) {
  walk(root, (n) => set.add(n.id));
  return set;
}

export function pathTo(root, id) {
  const path = [];
  function rec(n) {
    if (!n) return false;
    path.push(n);
    if (n.id === id) return true;
    if (n.children && n.children.some(rec)) return true;
    path.pop();
    return false;
  }
  rec(root);
  return path;
}

export function isDescendantOf(root, maybeAncestorId, id) {
  const parent = findParent(root, id);
  let p = parent;
  while (p) {
    if (p.id === maybeAncestorId) return true;
    p = findParent(root, p.id);
  }
  return false;
}

/* ------------------------------------------------------------------ mutation */

export function cloneNode(node) {
  const copy = JSON.parse(JSON.stringify(node));
  walk(copy, (n) => { n.id = uid(isText(n) ? 't' : 'rx'); });
  return copy;
}

export function cloneWithSameIds(node) {
  return JSON.parse(JSON.stringify(node));
}

/** Make sure a node tree has unique ids within the given used-set. */
export function ensureUniqueIds(root, node, used) {
  walk(node, (n) => {
    if (used.has(n.id)) n.id = uid(isText(n) ? 't' : 'rx');
    used.add(n.id);
  });
  return node;
}

export function removeNode(root, id) {
  const parent = findParent(root, id);
  if (!parent) return false;
  const i = parent.children.findIndex((c) => c.id === id);
  if (i >= 0) {
    parent.children.splice(i, 1);
    return true;
  }
  return false;
}

export function insertNode(root, parentId, index, node) {
  const parent = findNode(root, parentId);
  if (!parent || !parent.children) return false;
  const i = Math.max(0, Math.min(index, parent.children.length));
  parent.children.splice(i, 0, node);
  return true;
}

export function moveNode(root, id, newParentId, index) {
  const parent = findParent(root, id);
  if (!parent) return false;
  const i = parent.children.findIndex((c) => c.id === id);
  const [node] = parent.children.splice(i, 1);
  const target = findNode(root, newParentId);
  if (!target || !target.children) {
    parent.children.splice(i, 0, node);
    return false;
  }
  let ti = Math.max(0, Math.min(index, target.children.length));
  // index was computed while the node was still in the tree — adjust
  if (parent === target && i < ti) ti -= 1;
  target.children.splice(ti, 0, node);
  return true;
}

/**
 * Move by ids with correct index adjustment when the drop index was measured
 * on a tree that still contained the dragged node.
 */
export function moveNodeById(root, id, newParentId, index) {
  return moveNode(root, id, newParentId, index);
}

/* ------------------------------------------------------------------ html -> model */

function parseInlineStyle(styleText) {
  const out = {};
  if (!styleText) return out;
  styleText.split(';').forEach((decl) => {
    const idx = decl.indexOf(':');
    if (idx < 0) return;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (prop && val) out[prop] = val;
  });
  return out;
}

function elementToModel(dom, used) {
  const tag = dom.tagName.toLowerCase();
  const node = {
    id: '',
    tag,
    class: dom.getAttribute('class') || '',
    attrs: {},
    styles: emptyStyles(),
    children: [],
  };

  // id handling — reuse author ids as model ids when free
  let rawId = dom.getAttribute('id');
  if (rawId && !used.has(rawId) && /^[\w-]+$/.test(rawId)) {
    node.id = rawId;
  } else {
    node.id = uid();
    if (rawId) node.attrs.id = rawId;
  }
  used.add(node.id);

  for (const attr of Array.from(dom.attributes)) {
    const name = attr.name.toLowerCase();
    if (name === 'class' || name === 'id' || name === 'style') continue;
    if (name === 'data-bss-loop') continue; // handled below
    if (name === 'data-bss-component') continue; // handled below
    if (name === 'data-rid') continue;      // regenerated on render
    if (name.startsWith('data-bss-bind-')) {
      node.bind = node.bind || {};
      node.bind[name.slice('data-bss-bind-'.length)] = attr.value;
      continue;
    }
    node.attrs[name] = BOOLEAN_ATTRS.has(name) ? true : attr.value;
  }

  if (dom.hasAttribute('data-bss-loop')) {
    node.loop = { collection: dom.getAttribute('data-bss-loop') || '', limit: 0 };
  }
  if (dom.hasAttribute('data-bss-component')) {
    const ref = dom.getAttribute('data-bss-component');
    if (ref) node.componentRef = ref;
  }

  const inline = parseInlineStyle(dom.getAttribute('style'));
  if (Object.keys(inline).length) node.styles.base = inline;

  for (const child of Array.from(dom.childNodes)) {
    if (child.nodeType === 3) {
      const text = child.textContent;
      if (text.length) node.children.push({ id: uid('t'), text });
    } else if (child.nodeType === 1) {
      node.children.push(elementToModel(child, used));
    }
  }

  if (VOID_TAGS.has(tag)) node.children = [];
  return node;
}

/**
 * Parse an HTML string into model node(s).
 * Returns { nodes } — an array of top-level nodes.
 */
export function parseHtml(html, used = new Set()) {
  const doc = new DOMParser().parseFromString(`<div id="bss-root">${html}</div>`, 'text/html');
  const root = doc.getElementById('bss-root');
  const nodes = [];
  if (!root) return { nodes };
  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === 3) {
      if (child.textContent.trim()) nodes.push({ id: uid('t'), text: child.textContent });
    } else if (child.nodeType === 1) {
      nodes.push(elementToModel(child, used));
    }
  }
  return { nodes };
}

/* ------------------------------------------------------------------ model -> html */

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

// attribute names must never break out of the attribute position
// (blocks quotes, spaces, <, >, /, = — the injection characters)
const ATTR_NAME_SAFE = /^[^\s"'<>/=]+$/;
const BIND_KEY_SAFE = /^[a-zA-Z0-9_-]+$/;

function serializeAttrs(node, { domId, forExport }) {
  const parts = [];
  const id = domId || node.id;
  // An element may carry two ids in the model: the generated one (used as the
  // DOM id / data-rid) and the id the author typed in Options. Only one may be
  // emitted — otherwise `<a id="rx1" id="features">` makes every #features link
  // dead, because the browser keeps the first attribute and ignores the second.
  const authored = node.attrs?.id;
  const useAuthored = authored && (!id || authored !== id);
  const domAttr = id && !useAuthored ? id : '';
  if (domAttr) parts.push(`id="${escapeAttr(domAttr)}"`);
  if (useAuthored) parts.push(`id="${escapeAttr(authored)}"`);
  if (node.class && node.class.trim()) parts.push(`class="${escapeAttr(node.class.trim())}"`);
  for (const [name, value] of Object.entries(node.attrs || {})) {
    if (!ATTR_NAME_SAFE.test(name)) continue;
    if (name.toLowerCase() === 'id') continue; // already emitted above
    if (value === true) parts.push(name);
    else if (value === false || value == null || value === '') continue;
    else parts.push(`${name}="${escapeAttr(value)}"`);
  }
  if (!forExport || needsRid(node)) parts.push(`data-rid="${escapeAttr(node.id)}"`);
  if (node.loop) parts.push(`data-bss-loop="${escapeAttr(node.loop.collection)}"`);
  if (node.componentRef) parts.push(`data-bss-component="${escapeAttr(node.componentRef)}"`);
  if (node.bind) {
    for (const [k, v] of Object.entries(node.bind)) {
      if (v && BIND_KEY_SAFE.test(k)) parts.push(`data-bss-bind-${k}="${escapeAttr(v)}"`);
    }
  }
  return parts.length ? ' ' + parts.join(' ') : '';
}

/** data-rid is required in export when generated CSS or loops are in play. */
function needsRid(node) {
  return !!(node.loop || node.bind || hasAnyStyle(node));
}

function hasAnyStyle(node) {
  const s = node.styles || {};
  for (const k of Object.keys(s)) {
    if (s[k] && Object.keys(s[k]).length) return true;
  }
  return false;
}

/**
 * Serialize a model node to HTML.
 * mode: 'model' keeps loop/bind structure; 'render' expands loops and bindings.
 * ctx: { cms, item } — current CMS item values for bindings.
 */
export function serializeNode(node, opts = {}) {
  const { mode = 'model', ctx = {}, depth = 0, pretty = true, forExport = false } = opts;
  const pad = pretty ? '  '.repeat(depth) : '';
  const nl = pretty ? '\n' : '';

  if (isText(node)) {
    return pad + escapeHtml(node.text);
  }

  // ---- render mode: expand CMS loop -------------------------------------
  if (mode === 'render' && node.loop) {
    const coll = (ctx.cms?.collections || []).find((c) => c.id === node.loop.collection);
    const items = coll ? coll.items.slice(0, node.loop.limit > 0 ? node.loop.limit : undefined) : [];
    const parts = [];
    items.forEach((item, i) => {
      const childCtx = { ...ctx, item: item.values || {}, loopIndex: i };
      const inner = (node.children || [])
        .map((c) => serializeNode(c, { ...opts, ctx: childCtx, depth: depth + 1 }))
        .join(nl);
      parts.push(`${pad}<div class="bss-loop-item" data-bss-item="${escapeAttr(item.id)}">${nl}${inner}${nl}${pad}</div>`);
    });
    if (!parts.length) {
      parts.push(`${pad}<!-- empty loop: ${escapeAttr(coll?.name || '?')} -->`);
    }
    return parts.join(nl);
  }

  const tag = node.tag || 'div';
  const domId = mode === 'render' && ctx.loopIndex != null ? `${node.id}__${ctx.loopIndex}` : node.id;

  // ---- render mode: resolve bindings -------------------------------------
  let attrs = node.attrs || {};
  let class_ = node.class || '';
  let children = node.children || [];
  let markdown = attrs['data-bss'] === 'md';

  if (mode === 'render' && node.bind && ctx.item) {
    attrs = { ...attrs };
    for (const [k, fieldKey] of Object.entries(node.bind)) {
      const v = ctx.item[fieldKey];
      if (v == null) continue;
      if (k === 'text') {
        children = [{ id: 'x', text: String(v) }];
        if (String(v).trim().startsWith('<')) {
          // value looks like HTML (rich field) — inject raw
          children = [{ id: 'x', raw: String(v) }];
        }
        markdown = false;
      } else {
        attrs[k] = String(v);
      }
    }
  }

  const attrStr = serializeAttrs({ ...node, attrs, class: class_, bind: mode === 'render' ? null : node.bind }, { domId, forExport });

  if (VOID_TAGS.has(tag)) {
    return `${pad}<${tag}${attrStr}>`;
  }

  // markdown component in render mode
  if (mode === 'render' && markdown) {
    const mdText = children.map((c) => (isText(c) ? c.text : '')).join('');
    return `${pad}<${tag}${attrStr}>${mdToHtml(mdText)}</${tag}>`;
  }

  const inlineFlow = children.every((c) => isText(c) || (c.raw != null) || INLINE_TAGS.has(c.tag));

  if (!children.length) {
    return `${pad}<${tag}${attrStr}></${tag}>`;
  }

  const body = children
    .map((c) => {
      if (c.raw != null && mode === 'render') return (pretty ? '  '.repeat(depth + 1) : '') + c.raw;
      return serializeNode(c, { ...opts, ctx, depth: depth + 1 });
    })
    .join(inlineFlow && !pretty ? '' : nl);

  if (inlineFlow) {
    const flat = children
      .map((c) => {
        if (c.raw != null && mode === 'render') return c.raw;
        return serializeNode(c, { ...opts, ctx, depth: 0, pretty: false });
      })
      .join('');
    return `${pad}<${tag}${attrStr}>${flat}</${tag}>`;
  }

  return `${pad}<${tag}${attrStr}>${nl}${body}${nl}${pad}</${tag}>`;
}

/* ------------------------------------------------------------------ generated CSS */

function cssSel(node) {
  return `[data-rid="${node.id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
}

function ruleBody(styleObj) {
  return Object.entries(styleObj)
    .filter(([, v]) => v !== '' && v != null)
    .map(([p, v]) => `${p}: ${v}`)
    .join('; ');
}

/** Generate CSS for element styles of a page root (responsive + hover + hidden). */
export function generateCss(root) {
  const baseRules = [];
  const media = { sm: [], md: [], lg: [], xl: [], xxl: [] };

  walk(root, (node) => {
    if (isText(node)) return;
    const s = node.styles || {};
    const sel = cssSel(node);

    if (node.hidden) {
      baseRules.push(`${sel} { display: none !important; }`);
    }

    const base = { ...(s.base || {}) };
    if (Object.keys(base).length) {
      baseRules.push(`${sel} { ${ruleBody(base)}; }`);
    }
    if (s.hover && Object.keys(s.hover).length) {
      baseRules.push(`${sel}:hover { ${ruleBody(s.hover)}; }`);
    }
    for (const bp of ['sm', 'md', 'lg', 'xl', 'xxl']) {
      if (s[bp] && Object.keys(s[bp]).length) {
        media[bp].push(`${sel} { ${ruleBody(s[bp])}; }`);
      }
    }
  });

  let out = baseRules.join('\n');
  for (const bp of ['sm', 'md', 'lg', 'xl', 'xxl']) {
    if (media[bp].length) {
      const min = BREAKPOINTS.find((b) => b.key === bp).min;
      out += `\n@media (min-width: ${min}px) {\n${media[bp].map((r) => '  ' + r).join('\n')}\n}`;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ helpers */

export function usedIds(project) {
  const set = new Set();
  for (const page of project.pages) collectIds(page.root, set);
  return set;
}

export function nodeLabel(node) {
  if (isText(node)) {
    const t = node.text.trim();
    if (!t) return t_('layers.textPlaceholder');
    return t.length > 24 ? t.slice(0, 24) + '…' : t;
  }
  if (node.label) return node.label;
  const cls = (node.class || '').split(/\s+/).filter(Boolean);
  const hint = cls.find((c) => !c.startsWith('d-') && !c.startsWith('m') && !c.startsWith('p') && c.length > 2);
  const idPart = node.attrs?.id ? `#${node.attrs.id}` : '';
  return `${node.tag}${idPart}${hint ? '.' + hint : ''}`;
}

export function classList(node) {
  return (node.class || '').split(/\s+/).filter(Boolean);
}

export function setClasses(node, list) {
  node.class = list.join(' ').trim();
}

export function addClass(node, cls) {
  const list = classList(node);
  if (!list.includes(cls)) list.push(cls);
  setClasses(node, list);
}

export function removeClass(node, cls) {
  setClasses(node, classList(node).filter((c) => c !== cls));
}
