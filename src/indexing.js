// Subject index (book back matter): the terms an author marked in the text,
// grouped by term with the chapters and sub-entries where they appear.
//
// Marking is deliberately plain: the author writes a span with a data attribute,
// so the markup stays valid XHTML for EPUB and the term still reads normally:
//
//   <span data-index="Harbour">harbour</span>
//   <span data-index="Tide" data-index-see="Water">tide</span>   ← "see water"
//   <span data-index="Salt house" data-index-sub="roof">vestibule</span>
//
// Nothing is auto-generated into the page: a generated index page can only be
// built after the whole book exists, so it is produced at export time (see
// buildIndexNode) and inserted as a real, editable section.
import { isText } from './model.js';

/** One markup convention, used by the panel, the generator and the tests. */
export const INDEX_ATTR = 'data-index';
export const INDEX_SUB_ATTR = 'data-index-sub';
export const INDEX_SEE_ATTR = 'data-index-see';
export const INDEX_ANCHOR_PREFIX = 'ix-';

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const lower = (s) => norm(s).toLocaleLowerCase();

/** Sort key that ignores case and accents: "Été" sits with "Ete". */
export function sortKey(term) {
  return lower(term).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function textOf(node) {
  let out = '';
  const walk = (n) => {
    if (!n) return;
    if (isText(n)) { out += n.text; return; }
    (n.children || []).forEach(walk);
  };
  walk(node);
  return norm(out);
}

/** Stable, readable anchor for a term: "Salt house" → "ix-salt-house". */
export function termAnchor(term) {
  const slug = sortKey(term).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${INDEX_ANCHOR_PREFIX}${slug || 'term'}`;
}

/** Is this node an index mark? Returns its payload or null. */
export function indexMarkOf(node) {
  if (!node || isText(node)) return null;
  const attrs = node.attrs || {};
  const term = norm(attrs[INDEX_ATTR]);
  if (!term) return null;
  return {
    term,
    sub: norm(attrs[INDEX_SUB_ATTR]),
    see: norm(attrs[INDEX_SEE_ATTR]),
    label: textOf(node) || term,
    id: node.id,
  };
}

/** Every mark in one page tree, in reading order. */
export function marksInPage(root) {
  const out = [];
  const walk = (n) => {
    if (!n || isText(n)) return;
    const m = indexMarkOf(n);
    if (m) out.push(m);
    (n.children || []).forEach(walk);
  };
  walk(root);
  return out;
}

/**
 * The index itself.
 * pages: [{ id, name, slug, root, epub }]
 * returns [{ term, key, anchor, see, entries: [{ slug, pageId, pageName, sub, label, markId }] }]
 *
 * A term points at the exact place it was marked, not at the chapter start:
 * the mark gets an anchor id (see ensureTermAnchors) and the index links to it.
 */
export function indexOf(pages = []) {
  const byTerm = new Map();
  for (const page of pages) {
    const marks = marksInPage(page?.root);
    for (const m of marks) {
      const key = sortKey(m.term);
      if (!key) continue;
      if (!byTerm.has(key)) {
        byTerm.set(key, {
          term: m.term, key, anchor: termAnchor(m.term),
          see: '', entries: [], seen: new Set(),
        });
      }
      const rec = byTerm.get(key);
      if (m.see && !rec.see) rec.see = m.see;
      // a term marked twice on the same page with the same sub-entry is one entry
      const sig = `${page.slug}|${lower(m.sub)}`;
      if (rec.seen.has(sig)) continue;
      rec.seen.add(sig);
      rec.entries.push({
        slug: page.slug, pageId: page.id, pageName: page.epub?.tocLabel || page.name,
        sub: m.sub, label: m.label, markId: m.id,
      });
    }
  }
  const list = [...byTerm.values()].map(({ seen: _seen, ...rest }) => rest);
  list.sort((a, b) => sortKey(a.term).localeCompare(sortKey(b.term), 'en'));
  for (const rec of list) {
    // page order = book order, so the index reads like the book
    const order = new Map(pages.map((p, i) => [p.slug, i]));
    rec.entries.sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0)
      || sortKey(a.sub).localeCompare(sortKey(b.sub), 'en'));
  }
  return list;
}

/** Terms that appear in the text but are not marked yet — panel suggestions. */
export function unmarkedTerms(index, pages, limit = 0) {
  const known = new Set(index.map((r) => r.key));
  const words = new Map();
  for (const page of pages) {
    const walk = (n) => {
      if (!n || isText(n)) return;
      if (!indexMarkOf(n)) {
        for (const chunk of (n.children || [])) {
          if (isText(chunk)) {
            for (const raw of String(chunk.text).match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{3,}/g) || []) {
              const w = norm(raw);
              const k = sortKey(w);
              if (known.has(k)) continue;
              if (!words.has(k)) words.set(k, { term: w, count: 0 });
              words.get(k).count += 1;
            }
          }
          walk(chunk);
        }
      } else {
        (n.children || []).forEach(walk);
      }
    };
    walk(page?.root);
  }
  const list = [...words.values()].filter((w) => w.count > 1)
    .sort((a, b) => b.count - a.count || sortKey(a.term).localeCompare(sortKey(b.term), 'en'));
  return limit ? list.slice(0, limit) : list;
}

/* ------------------------------------------------------------------ anchors */

/**
 * Compute the anchors the index needs, without touching the project:
 * [{ pageId, markId, anchor }] — the first mark of a term gets `ix-term`,
 * later ones `ix-term-2`, `ix-term-3`…
 */
export function termAnchorPlan(pages = []) {
  const counts = new Map();
  const plan = [];
  for (const page of pages) {
    for (const m of marksInPage(page?.root)) {
      const base = termAnchor(m.term);
      const n = (counts.get(base) || 0) + 1;
      counts.set(base, n);
      plan.push({
        pageId: page.id,
        markId: m.id,
        anchor: n === 1 ? base : `${base}-${n}`,
        term: m.term,
      });
    }
  }
  return plan;
}

/* ------------------------------------------------------------------ generator */

const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** href for one index entry: chapter page + mark anchor. */
function entryHref(entry, anchors) {
  const plan = anchors.find((a) => a.pageId === entry.pageId && a.markId === entry.markId);
  return plan ? `${entry.slug}#${plan.anchor}` : entry.slug;
}

/**
 * Build the index section as plain HTML (parseHtml turns it into editable nodes).
 * Layout: two CSS columns, term in bold, entries comma-separated, sub-entries
 * on their own line — the way a printed index looks and the way EPUB expects it.
 */
export function buildIndexHtml(index, anchors = [], { title = 'Index', columns = 2 } = {}) {
  if (!index.length) return '';
  const items = index.map((rec) => {
    if (!rec.entries.length) {
      return `  <li><span class="index-term">${escapeHtml(rec.term)}</span>${rec.see
        ? ` <span class="index-see">see <i>${escapeHtml(rec.see)}</i></span>` : ''}</li>`;
    }
    const flat = rec.entries.filter((e) => !e.sub)
      .map((e) => `<a href="${escapeHtml(entryHref(e, anchors))}">${escapeHtml(e.pageName)}</a>`);
    const subs = rec.entries.filter((e) => e.sub)
      .map((e) => `<span class="index-sub-item">${escapeHtml(e.sub)}, `
        + `<a href="${escapeHtml(entryHref(e, anchors))}">${escapeHtml(e.pageName)}</a></span>`);
    const subLine = subs.length
      ? `\n    <ul class="index-subs">${subs.map((s) => `<li>${s}</li>`).join('')}</ul>` : '';
    const seeLine = rec.see ? ` <span class="index-see">see <i>${escapeHtml(rec.see)}</i></span>` : '';
    return `  <li><span class="index-term">${escapeHtml(rec.term)}</span>${seeLine}`
      + `${flat.length ? ` ${flat.join(', ')}` : ''}${subLine}</li>`;
  }).join('\n');
  return `<section class="epub-index" data-bss="index">
  <h2 class="h5 mb-3">${escapeHtml(title)}</h2>
  <ul class="list-unstyled index-list${columns === 2 ? ' columns-2' : ''}">
${items}
  </ul>
</section>`;
}

/** Rows the panel shows: term + where it appears + problems worth fixing. */
export function indexReport(pages = []) {
  const index = indexOf(pages);
  const anchors = termAnchorPlan(pages);
  const problems = [];
  for (const page of pages) {
    for (const m of marksInPage(page?.root)) {
      if (!m.term) continue;
      // a mark is either a cross-reference or a sub-entry, never both
      if (m.see && m.sub) {
        problems.push({ pageId: page.id, markId: m.id, kind: 'see-and-sub', term: m.term });
      }
    }
  }
  const missingSee = index.filter((r) => r.see && !index.some((x) => sortKey(x.term) === sortKey(r.see)))
    .map((r) => ({ kind: 'see-target', term: r.term, see: r.see }));
  return { index, anchors, problems: [...problems, ...missingSee] };
}
