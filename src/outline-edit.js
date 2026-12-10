// Outline & index editing — the tree surgery that is kept away from React so it
// can be tested on its own (scripts/outline-check.mjs).
//
// Modelled on how Typora treats a document outline and an index word:
//
//   * the outline IS the document — reordering a heading moves that section with
//     everything under it, not a detached bookmark that can drift;
//   * a heading can be promoted/demoted, renamed in place, written as a link
//     (`page.html#anchor`, ready to paste), and jumped to from the list;
//   * an index term is a word in the text: mark it, rename it everywhere, give it
//     "см."(see) and sub-entries, remove it — and every occurrence can be opened
//     from the entry itself.
//
// Nothing here touches React state; mutations happen inside a draft tree handed
// over by the store, so one action is still one undo step.
import { walk, isText } from './model.js';

/** Author ids look like `features`, generated ones like `rx1a2b3c` / `t9x8y7`. */
export function isAuthoredId(id) {
  return !!id && !/^rx[a-z0-9]{6,}$/i.test(id) && !/^t[a-z0-9]{6,}$/i.test(id);
}

const headingLevel = (node) => {
  if (!node || isText(node) || !node.tag) return 0;
  return Number(String(node.tag).match(/^h([1-6])$/i)?.[1] || 0) || 0;
};

/** Every element in document order (the page root itself excluded). */
function docOrder(root) {
  const out = [];
  const visit = (n) => {
    if (!n || isText(n)) return;
    out.push(n);
    (n.children || []).forEach(visit);
  };
  (root?.children || []).forEach(visit);
  return out;
}

/**
 * A section is its heading plus everything after it in document order, up to
 * the next heading of the same or a higher rank — the rule Typora's outline
 * follows, and the rule a reader expects when a heading is dragged.
 */
export function sectionNodes(root, headingId) {
  const order = docOrder(root);
  const start = order.findIndex((n) => n.id === headingId);
  if (start < 0) return [];
  const level = headingLevel(order[start]);
  if (!level) return [];
  let end = order.length;
  for (let i = start + 1; i < order.length; i++) {
    const l = headingLevel(order[i]);
    if (l && l <= level) { end = i; break; }
  }
  return order.slice(start, end);
}

/** Every parent in the tree that owns a `children` array — the insertion points. */
function parentsIn(root) {
  const list = [root];
  walk(root, (n) => { if (n && !isText(n) && Array.isArray(n.children)) list.push(n); });
  return list;
}

/**
 * Move the whole section of `headingId` so that it starts right before
 * `beforeId` (or at the end of the page when `beforeId` is empty).
 * Run it on a draft tree; returns true when something moved.
 */
export function moveSection(root, headingId, beforeId) {
  if (!root || !headingId) return false;
  const nodes = sectionNodes(root, headingId);
  if (!nodes.length) return false;
  const moving = new Set(nodes.map((n) => n.id));
  if (beforeId && moving.has(beforeId)) return false; // dropping into itself
  if (nodes[0].id !== headingId) return false;

  // detach, remembering the order the section had
  for (const parent of parentsIn(root)) {
    if (!Array.isArray(parent.children)) continue;
    parent.children = parent.children.filter((c) => !moving.has(c.id));
  }

  const detached = nodes;
  const insertInto = (parent, index) => {
    parent.children = parent.children || [];
    parent.children.splice(index, 0, ...detached);
    return true;
  };
  if (beforeId) {
    for (const parent of parentsIn(root)) {
      const idx = (parent.children || []).findIndex((c) => c.id === beforeId);
      if (idx >= 0) return insertInto(parent, idx);
    }
  }
  return insertInto(root, (root.children || []).length);
}

/** The direct child of the page root that contains `id`, plus its index. */
function topLevelOf(root, id) {
  const kids = root?.children || [];
  for (let i = 0; i < kids.length; i++) {
    let found = false;
    walk(kids[i], (n) => { if (n && n.id === id) found = true; });
    if (found) return { node: kids[i], index: i };
  }
  return null;
}

/**
 * Move a heading one place up or down among the headings of the same or a
 * higher rank — the same unit the outline shows. Nested headings move with
 * their parent, never out of it.
 */
export function moveSectionBy(root, headingId, delta) {
  const heads = docOrder(root).filter((n) => headingLevel(n));
  const i = heads.findIndex((h) => h.id === headingId);
  if (i < 0) return false;
  const rank = headingLevel(heads[i]);
  if (delta < 0) {
    for (let j = i - 1; j >= 0; j--) {
      if (headingLevel(heads[j]) > rank) continue;
      const anchor = topLevelOf(root, heads[j].id);
      return moveSection(root, headingId, anchor ? anchor.node.id : heads[j].id);
    }
    return false;
  }
  for (let j = i + 1; j < heads.length; j++) {
    if (headingLevel(heads[j]) > rank) continue;
    // land *after* the whole section of the next heading, not after its title
    const section = new Set(sectionNodes(root, heads[j].id).map((n) => n.id));
    const kids = root.children || [];
    let last = -1;
    kids.forEach((c, idx) => {
      let inside = section.has(c.id);
      walk(c, (n) => { if (n && section.has(n.id)) inside = true; });
      if (inside) last = idx;
    });
    if (last < 0) return false;
    const next = kids[last + 1];
    return moveSection(root, headingId, next ? next.id : '');
  }
  return false;
}

/** Demote (delta +1) or promote (delta −1) a heading, clamped to h1–h6. */
export function setHeadingLevel(node, delta) {
  if (!node || isText(node)) return false;
  const m = String(node.tag || '').match(/^h([1-6])$/i);
  if (!m) return false;
  const level = Math.min(6, Math.max(1, Number(m[1]) + delta));
  const next = `h${level}`;
  if (next.toLowerCase() === String(node.tag).toLowerCase()) return false;
  node.tag = next;
  return true;
}

/** Visible text of a node. */
export function textOfNode(node) {
  let out = '';
  walk(node, (n) => { if (n && isText(n)) out += n.text; });
  return out.replace(/\s+/g, ' ').trim();
}

/** `Harbour at dawn` → `harbour-at-dawn`; used for one-click anchors. */
export function anchorForText(text) {
  const slug = String(text || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug || 'section';
}

/** Author ids already used elsewhere in the book (so a new anchor is unique). */
export function takenIds(pages, exceptId) {
  const set = new Set();
  for (const page of pages || []) {
    // the page root is the wrapper, never an anchor target
    walk(page.root, (n) => {
      if (n && n.id === page.root?.id) return;
      if (!n || isText(n) || n.id === exceptId) return;
      const own = n.attrs?.id;
      if (own) set.add(own);
      else if (isAuthoredId(n.id)) set.add(n.id);
    });
  }
  return set;
}

/**
 * Rename a heading in place: only its text changes, so its classes, styles and
 * anchor survive.
 */
export function renameHeading(node, text) {
  if (!node || isText(node)) return false;
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  const first = (node.children || [])[0];
  if (first && isText(first)) {
    first.text = clean;
    node.children = [first];
  } else {
    node.children = [{ id: `tmp-${node.id}`, text: clean }];
  }
  return true;
}

/**
 * The index as the editor shows it: one row per term with the problems that
 * are worth fixing, in plain words.
 */
export function termHealth(index) {
  const known = new Set(index.map((r) => r.key));
  return index.map((rec) => {
    const problems = [];
    if (rec.see && !known.has(String(rec.see).toLowerCase())) {
      problems.push({ kind: 'see-missing', text: `«см. ${rec.see}» — такого термина нет` });
    }
    if (rec.see && rec.entries.some((e) => e.sub)) {
      problems.push({ kind: 'see-and-sub', text: 'у термина и подзаписи, и «см.»' });
    }
    if (rec.entries.filter((e) => !e.sub).length > 12) {
      problems.push({ kind: 'many', text: `${rec.entries.length} упоминаний — добавьте подзаписи` });
    }
    return { ...rec, problems };
  });
}
