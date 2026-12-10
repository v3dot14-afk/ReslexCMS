// Outline panel — three views of the same page tree:
//
//   Outline   the document's heading tree, edited like Typora's outline: a row
//             is the heading *and its section*, so it can be renamed, promoted,
//             demoted, given an anchor and moved (with everything under it) —
//             one click jumps to it, a ⋮ menu does the rest
//   Links     every link and anchor: what it points at, whether the target
//             exists, and what to do about it (follow, open page, copy, fix)
//   Index     the book's subject index: the terms marked in the text, one row
//             per term with its occurrences, sub-entries and "см.", plus the
//             generated back-of-the-book index
//
// Everything is derived from the model tree, so the panel is always in sync with
// the stage — no separate bookkeeping that can drift.
import { useMemo, useState } from 'react';
import {
  useStore, setActivePage, select, toast, updateNode, openDialog, openContextMenu,
  commit, markIndexTerm, unmarkIndexTerm, renameIndexTerm, insertSubjectIndex,
  moveHeading, setHeadingRank, renameHeadingTo, setElementAnchor,
  setIndexSee, setIndexSub, indexOccurrences,
} from '../store.js';
import { isText, findNode } from '../model.js';
import {
  indexOf, termAnchorPlan, buildIndexHtml, unmarkedTerms, indexMarkOf, sortKey,
} from '../indexing.js';
import { anchorForText, takenIds } from '../outline-edit.js';
import { useT, t_ } from '../i18n.js';

const HEADINGS = /^h[1-6]$/i;

function textOf(node) {
  let out = '';
  const walkText = (n) => {
    if (!n) return;
    if (isText(n)) { out += n.text; return; }
    (n.children || []).forEach(walkText);
  };
  walkText(node);
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Heading tree of a page with levels, text, the model ids to select and the
 * size of the section that starts at each heading (so the list shows what a
 * drag would take with it, the way Typora's outline does).
 */
export function outlineOf(root) {
  const items = [];
  const flat = [];
  const visit = (node) => {
    if (!node || isText(node)) return;
    const tag = String(node.tag || '').toLowerCase();
    if (HEADINGS.test(tag)) {
      flat.push({ id: node.id, level: Number(tag.slice(1)), text: textOf(node) || `(${tag} без текста)` });
    }
    (node.children || []).forEach(visit);
  };
  visit(root);
  for (let i = 0; i < flat.length; i++) {
    let end = flat.length;
    for (let j = i + 1; j < flat.length; j++) {
      if (flat[j].level <= flat[i].level) { end = j; break; }
    }
    items.push({ ...flat[i], subsections: end - i - 1, last: i === flat.length - 1 });
  }
  return items;
}

/**
 * The id an author typed in Options. Parsing keeps it as the model id when it is
 * free, otherwise as a plain attribute — the outline must show it either way.
 * Model ids are generated as rx…/t… so they never look like author ids.
 */
export function authoredId(node) {
  const attr = node?.attrs?.id;
  if (attr) return attr;
  const id = node?.id;
  if (!id) return '';
  if (/^rx[a-z0-9]{6,}$/i.test(id)) return '';
  return id;
}

const Sluggish = (v) => String(v || '').replace(/^\.?\//, '').toLowerCase();

/**
 * Anchors and links: where they point, whether the target exists, and how many
 * characters of visible text the link has (a link with no text is invisible).
 */
export function pointersOf(root, pages) {
  const out = [];
  const ids = new Set();
  const walkIds = (node) => {
    if (!node || isText(node)) return;
    const authored = authoredId(node);
    if (authored) ids.add(authored);
    (node.children || []).forEach(walkIds);
  };
  walkIds(root);

  const scan = (node) => {
    if (!node || isText(node)) return;
    const tag = String(node.tag || '').toLowerCase();
    const base = { target: node.id, tag, text: textOf(node).length };
    const own = authoredId(node);
    if (own && tag !== 'a') {
      out.push({ ...base, kind: 'anchor', id: `#${own}`, label: own, status: 'anchor', anchor: own });
    }
    if (tag === 'a') {
      const href = String(node.attrs?.href || '').trim();
      const label = textOf(node) || href || '(без текста)';
      const noText = !textOf(node);
      if (!href) out.push({ ...base, kind: 'empty', id: '', label, status: 'missing', problem: 'no-href' });
      else if (href === '#') out.push({ ...base, kind: 'other', id: href, label, status: 'placeholder' });
      else if (href.startsWith('#')) {
        const exists = ids.has(href.slice(1));
        out.push({ ...base, kind: 'inpage', id: href, label, status: exists ? 'ok' : 'missing', anchor: href.slice(1) });
      } else if (/^(https?:|mailto:|tel:)/i.test(href)) {
        out.push({ ...base, kind: 'external', id: href, label, status: 'ok' });
      } else if (/\.x?html?(#|$)/i.test(href)) {
        const [slugPart, frag] = href.split('#');
        const page = pages.find((p) => Sluggish(p.slug) === Sluggish(slugPart));
        out.push({
          ...base, kind: 'page', id: href, label,
          status: page ? 'ok' : 'missing', slug: slugPart, fragment: frag || '',
          pageName: page?.epub?.tocLabel || page?.name || '',
        });
      } else {
        out.push({ ...base, kind: 'other', id: href, label, status: 'ok' });
      }
      if (noText) out[out.length - 1].problem = 'no-text';
      if (own) out.push({ ...base, kind: 'anchor', id: `#${own}`, label: own, status: 'anchor', anchor: own });
    }
    (node.children || []).forEach(scan);
  };
  scan(root);
  return out;
}

const KIND_ICON = {
  anchor: 'bi-bookmark',
  page: 'bi-box-arrow-up-right',
  inpage: 'bi-hash',
  external: 'bi-globe2',
  empty: 'bi-slash-circle',
  other: 'bi-link-45deg',
  missing: 'bi-exclamation-triangle',
};

const KIND_LABEL_KEYS = {
  page: 'links.kind.page',
  inpage: 'links.kind.inpage',
  anchor: 'links.kind.anchor',
  external: 'links.kind.external',
  placeholder: 'links.kind.placeholder',
  empty: 'links.kind.empty',
  other: 'links.kind.other',
};

const kindLabelOf = (t, p) => t(KIND_LABEL_KEYS[p.status === 'placeholder' ? 'placeholder' : p.kind] || 'links.kind.link');

/* ------------------------------------------------------------------ helpers */

/**
 * A counted label that agrees with its number in both languages:
 *   1 ссылка / 2 ссылки / 5 ссылок · 1 link / 2 links
 * `forms` holds the English pair, the Russian triple is picked by the language.
 */
const RU_WORDS = {
  link: ['ссылка', 'ссылки', 'ссылок'],
  error: ['ошибка', 'ошибки', 'ошибок'],
  placeholder: ['заглушка', 'заглушки', 'заглушек'],
};

const EN_WORDS = {
  link: ['link', 'links'],
  error: ['error', 'errors'],
  placeholder: ['placeholder', 'placeholders'],
};

function kindWord(t, kind, n) {
  const ru = t.lang === 'ru';
  const forms = ru ? RU_WORDS[kind] : EN_WORDS[kind];
  if (!ru) return n === 1 ? forms[0] : forms[1];
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

/** 1 упоминание / 2 упоминания / 5 упоминаний — through the dictionary. */
const countOf = (t, key, n) => t.tn(key, n);

const copy = (text, ok) => {
  navigator.clipboard?.writeText(text).then(
    () => toast(`${ok || t_('ok.copied')}: ${text}`),
    () => toast('toast.clipboardUnavailable', 'error'),
  );
};

/** Selection alone is enough — the canvas scrolls the element into view. */
const jump = (nodeId) => select(nodeId);

function Counter({ value, label, tone, title }) {
  return (
    <span className={`pointer-fact ${tone || ''} is-static`} title={title || label}>
      <b>{value}</b> {label}
    </span>
  );
}

/** A row that opens its own step-by-step menu — the way the panel explains itself. */
function Step({ n, children }) {
  return (
    <div className="outline-step">
      <span className="outline-step-n">{n}</span>
      <span className="outline-step-text">{children}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ panel */

export default function OutlinePanel() {
  const st = useStore();
  const t = useT();
  const project = st.project;
  const page = project?.pages.find((p) => p.id === project.activePageId) || project?.pages[0];
  const [mode, setMode] = useState('outline'); // outline | pointers | index
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('page'); // links: page | book
  const [openRow, setOpenRow] = useState(null); // index term expanded in the list
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(null); // index mark editor { id, term, sub, see, existing }
  const pageRoot = page?.root || null;
  const pages = useMemo(() => project?.pages || [], [project?.pages]);
  // hooks run before the early return, so the panel never breaks the hook order
  // every commit replaces the page tree, so the reference itself is the signal
  const outline = useMemo(() => (pageRoot ? outlineOf(pageRoot) : []), [pageRoot]);
  const pointers = useMemo(() => (pageRoot ? pointersOf(pageRoot, pages) : []), [pageRoot, pages]);
  const report = useMemo(() => {
    if (!pages.length) return { index: [], anchors: [], problems: [] };
    const index = indexOf(pages);
    return { index, anchors: termAnchorPlan(pages), problems: [] };
  }, [pages]);
  const bookPointers = useMemo(() => {
    if (!pages.length) return [];
    return pages.flatMap((pg) => pointersOf(pg.root, pages).map((p) => ({
      ...p, pageId: pg.id, pageName: pg.epub?.tocLabel || pg.name,
    })));
  }, [pages]);
  const selectedId = st.ui.selectedId;
  const selectedNode = useMemo(() => (pageRoot && selectedId ? findIn(pageRoot, selectedId) : null), [pageRoot, selectedId]);
  /** Every author `id` on the page → the element carrying it (jump targets). */
  const anchorsOnPage = useMemo(() => (pageRoot ? anchorMapOf(pageRoot) : new Map()), [pageRoot]);
  /** A link can point at `page.html#anchor`; the anchor may live on another chapter. */
  const findAnchorPage = (anchor) => {
    if (!anchor) return null;
    if (anchorsOnPage.has(anchor)) return page;
    return pages.find((pg) => pg.id !== page.id && anchorMapOf(pg.root).has(anchor)) || null;
  };
  const suggestions = useMemo(() => {
    if (!pages.length) return [];
    const known = new Set(report.index.map((r) => r.key));
    return unmarkedTerms(report.index, pages, 8)
      .filter((s) => !known.has(sortKey(s.term)));
  }, [pages, report.index]);
  if (!project || !page) return null;

  const isBook = project.format === 'epub';
  const q = query.trim().toLowerCase();
  const shownOutline = q ? outline.filter((h) => h.text.toLowerCase().includes(q)) : outline;

  // Only a link that cannot work is a problem. `href="#"` is a design
  // placeholder (a button that does not go anywhere yet) — it is listed, but it
  // must not make the panel look broken.
  const scoped = isBook && scope === 'book' ? bookPointers : pointers;
  const broken = scoped.filter((p) => p.status === 'missing' || p.kind === 'empty');
  const placeholders = scoped.filter((p) => p.status === 'placeholder');
  const byKind = {
    page: scoped.filter((p) => p.kind === 'page'),
    inpage: scoped.filter((p) => p.kind === 'inpage'),
    anchor: scoped.filter((p) => p.kind === 'anchor'),
    external: scoped.filter((p) => p.kind === 'external'),
  };
  const rank = (p) => (broken.includes(p) ? 0 : p.status === 'placeholder' ? 3 : p.kind === 'anchor' ? 2 : 1);
  const pointerList = [...scoped]
    .sort((a, b) => rank(a) - rank(b))
    .filter((p) => !q || p.id.toLowerCase().includes(q) || p.label.toLowerCase().includes(q));

  const selected = selectedId;
  const selectedMark = selectedNode ? indexMarkOf(selectedNode) : null;
  const selectedText = selectedNode ? textOf(selectedNode) : '';
  const indexPage = pages.find((p) => p.attrs?.indexPage || indexMarkOf(p.root?.children?.[0]?.children?.[0])?.term === 'Index'
    || (p.root?.children || []).some((c) => c.attrs?.['data-bss'] === 'index'));

  /**
   * Select an element, switching chapters first when it lives on another page.
   * The stage reveals the element from its own effect (see `select`/`revealSeq`),
   * so a jump works even when the element is already selected or sits in the
   * half of a long chapter that is currently scrolled out of sight.
   */
  const jumpTo = (row) => {
    if (row.pageId && row.pageId !== page.id) {
      setActivePage(row.pageId);
      setTimeout(() => jump(row.target), 90);
      return;
    }
    jump(row.target);
  };

  /**
   * Follow a link the way a reader would: `#anchor` selects the element with
   * that id, `page.html#anchor` opens that page and then selects the anchor.
   * Returns true when the jump happened, false when the target is gone.
   */
  const follow = (p) => {
    if (p.kind === 'inpage') {
      const node = anchorsOnPage.get(p.anchor);
      if (!node) return false;
      jump(node.id);
      return true;
    }
    if (p.kind === 'page') {
      const target = project.pages.find((pg) => Sluggish(pg.slug) === Sluggish(p.slug));
      if (!target) return false;
      if (p.fragment) {
        const holder = anchorMapOf(target.root).get(p.fragment);
        if (holder) {
          const go = () => setTimeout(() => jump(holder.id), 90);
          if (target.id === page.id) go(); else { setActivePage(target.id); go(); }
          return true;
        }
      }
      if (target.id !== page.id) setActivePage(target.id);
      return true;
    }
    return false;
  };

  /* ------------------------------------------------------- outline actions */

  /** The heading the outline row belongs to, and its anchor in the book. */
  const headingRow = (h) => {
    const anchor = authoredId(findIn(pageRoot, h.id)) || '';
    const href = anchor ? `${page.slug}#${anchor}` : '';
    return { anchor, href };
  };

  const headingMenu = (h) => {
    const { anchor, href } = headingRow(h);
    const items = [
      { label: t('outline.goTo'), icon: 'bi-cursor', onClick: () => jump(h.id) },
      {
        label: `${t('ok.rename')}…`,
        icon: 'bi-pencil',
        onClick: () => openDialog('prompt', {
          title: `h${h.level}`,
          message: t('outline.renameTitle'),
          value: h.text,
          confirmLabel: t('ok.rename'),
          onConfirm: (value) => {
            if (value && value.trim() && value.trim() !== h.text) {
              renameHeadingTo(h.id, value.trim());
              toast(t('outline.renamed', { text: value.trim() }), 'success');
            }
          },
        }),
      },
      { label: t('outline.promote'), icon: 'bi-arrow-left', onClick: () => { if (!setHeadingRank(h.id, -1)) toast('outline.noHigher', 'info'); } },
      { label: t('outline.demote'), icon: 'bi-arrow-right', onClick: () => { if (!setHeadingRank(h.id, 1)) toast('outline.noLower', 'info'); } },
      { label: t('outline.moveUp'), icon: 'bi-arrow-up', onClick: () => { if (!moveHeading(h.id, '', -1)) toast('outline.alreadyFirst', 'info'); } },
      { label: t('outline.moveDown'), icon: 'bi-arrow-down', onClick: () => { if (!moveHeading(h.id, '', 1)) toast('outline.alreadyLast', 'info'); } },
    ];
    if (anchor) {
      items.push({ label: `${t('outline.copyLink')} ${href}`, icon: 'bi-link-45deg', onClick: () => copy(href, t('outline.linkCopied')) });
      items.push({ label: `${t('outline.copyAnchor')} #${anchor}`, icon: 'bi-bookmark', onClick: () => copy(`#${anchor}`, t('outline.anchorCopied')) });
    } else {
      const taken = takenIds(pages, h.id);
      let slug = anchorForText(h.text);
      let n = 2;
      while (taken.has(slug)) { slug = `${anchorForText(h.text)}-${n}`; n += 1; }
      items.push({
        label: `${t('outline.makeAnchor')}${slug}`,
        icon: 'bi-bookmark-plus',
        onClick: () => setElementAnchor(h.id, slug, `${t('outline.anchorCopied')} #${slug} — ${page.slug}#${slug}`),
      });
    }
    items.push({
      label: t('outline.copyPage'),
      icon: 'bi-clipboard',
      onClick: () => copy(page.slug, t('outline.pageAddress')),
    });
    return items;
  };

  const openHeadingMenu = (h, event) => {
    const r = event.currentTarget.getBoundingClientRect();
    openContextMenu(r.left - 200, r.bottom + 2, headingMenu(h));
  };

  /** What you can do with one link, in plain words. */
  const linkActions = (p) => {
    const items = [{ label: t('links.selectOnStage'), icon: 'bi-cursor', onClick: () => jumpTo(p) }];
    if ((p.kind === 'inpage' || p.kind === 'page') && p.status !== 'missing') {
      const anchorPage = p.kind === 'page' ? findAnchorPage(p.fragment) : null;
      items.push({
        label: p.kind === 'inpage'
          ? `${t('links.goToAnchor')} #${p.anchor}`
          : (p.fragment ? `${t('links.openPage')} «${anchorPage?.name || p.pageName || p.slug}» → #${p.fragment}` : `${t('links.openPage')} «${p.pageName || p.slug}»`),
        icon: 'bi-arrow-right-circle',
        onClick: () => {
          if (!follow(p)) toast('links.targetMissing', 'error');
        },
      });
    }
    if (p.kind === 'page' || p.kind === 'inpage' || p.kind === 'external') {
      items.push({ label: t('links.copyAddress'), icon: 'bi-clipboard', onClick: () => copy(p.id, t('ok.copied')) });
    }
    if (p.kind === 'inpage' && p.status === 'ok') {
      items.push({ label: `${t('outline.copyAnchor')} #${p.anchor}`, icon: 'bi-bookmark', onClick: () => copy(`#${p.anchor}`, t('ok.copied')) });
    }
    if (p.kind === 'inpage' && p.status === 'missing') {
      items.push({
        label: `${t('links.makeAnchor')} «${p.anchor}»`,
        icon: 'bi-wrench-adjustable',
        onClick: () => setElementAnchor(p.target, p.anchor, `${t('outline.anchorCopied')} «${p.anchor}» — ${t('links.anchorSet')}`),
      });
    }
    if (p.kind === 'page' && p.status === 'missing') {
      items.push({
        label: t('links.howToAddPage'),
        icon: 'bi-info-circle',
        onClick: () => toast(t('links.howToAddPageHint', { slug: p.slug }), 'info', 4000),
      });
    }
    if (p.status === 'placeholder') {
      items.push({
        label: t('links.replaceHash'),
        icon: 'bi-hash',
        onClick: () => setHref(p.target, '#top', t('links.hashReplaced')),
      });
    }
    if (p.kind === 'empty' || p.problem === 'no-href') {
      items.push({
        label: t('links.makePlain'),
        icon: 'bi-trash',
        danger: true,
        onClick: () => removeLink(p.target),
      });
    }
    return items;
  };

  /* --------------------------------------------------------- index actions */

  const openMarkEditor = (nodeId, preset = {}) => {
    const node = nodeId ? findIn(pageRoot, nodeId) : null;
    const mark = node ? indexMarkOf(node) : null;
    const text = node ? textOf(node) : '';
    setDraft({
      id: nodeId || '',
      term: preset.term || mark?.term || text.slice(0, 40) || '',
      sub: preset.sub ?? mark?.sub ?? '',
      see: preset.see ?? mark?.see ?? '',
      existing: !!(mark || preset.term),
    });
    setMode('index');
  };

  const saveMark = () => {
    if (!draft?.id) { toast('index.selectFirst', 'error'); return; }
    if (!draft.term.trim()) { toast('index.termField', 'error'); return; }
    const ok = markIndexTerm(draft.id, draft.term, {
      sub: draft.sub, see: draft.see, replaceText: draft.fromSuggestion,
    });
    if (ok) toast(t('index.termAdded', { term: draft.term.trim() }), 'success');
    setDraft(null);
  };

  const buildIndex = () => {
    if (!report.index.length) { toast('index.noTerms', 'error'); return; }
    const html = buildIndexHtml(report.index, report.anchors, { title: t('store.indexPage'), columns: 2 });
    setBusy(true);
    const ok = insertSubjectIndex(html, report.anchors, { pageId: indexPage?.id, name: t('store.indexPage') });
    setBusy(false);
    if (ok) setMode('index');
  };

  /** Open one occurrence of a term: its chapter, then the exact word. */
  const openOccurrence = (occ) => {
    if (occ.pageId !== page.id) {
      setActivePage(occ.pageId);
      setTimeout(() => jump(occ.markId), 90);
    } else {
      jump(occ.markId);
    }
  };

  /** Rename / см. / подзапись for a whole term, in plain dialogs. */
  const editTerm = (rec, kind) => {
    const config = {
      rename: {
        title: `${t('index.renameTerm')} «${rec.term}»`,
        message: t('index.renameTitle'),
        value: rec.term,
        confirmLabel: t('ok.rename'),
        apply: (value) => renameIndexTerm(rec.term, value),
      },
      see: {
        title: `«${rec.term}» — ${t('index.seeTitle')}`,
        message: t('index.seeHint'),
        value: rec.see || '',
        confirmLabel: t('ok.save'),
        apply: (value) => setIndexSee(rec.term, value),
      },
      sub: {
        title: `${t('index.subTitle')} — «${rec.term}»`,
        message: t('index.subHint'),
        value: rec.entries.find((e) => e.sub)?.sub || '',
        confirmLabel: t('ok.save'),
        apply: (value) => setIndexSub(rec.term, value),
      },
    }[kind];
    openDialog('prompt', {
      title: config.title,
      message: config.message,
      value: config.value,
      confirmLabel: config.confirmLabel,
      onConfirm: (value) => {
        const clean = String(value ?? '').trim();
        if (kind !== 'see' && kind !== 'sub' && (!clean || clean === rec.term)) return;
        if (config.apply(clean)) toast(t('index.updated', { term: rec.term }), 'success');
      },
    });
  };

  const termMenu = (rec) => ([
    { label: `${t('index.renameTerm')}…`, icon: 'bi-pencil', onClick: () => editTerm(rec, 'rename') },
    { label: `${t('index.seeMenu')} ${rec.see ? `(${rec.see})` : ''}`, icon: 'bi-arrow-right-circle', onClick: () => editTerm(rec, 'see') },
    { label: `${t('index.subMenu')}…`, icon: 'bi-list-nested', onClick: () => editTerm(rec, 'sub') },
    ...(rec.see ? [{ label: t('index.removeSee'), icon: 'bi-x-circle', onClick: () => setIndexSee(rec.term, '') }] : []),
    {
      label: t('index.unmarkAll'),
      icon: 'bi-trash',
      danger: true,
      onClick: () => {
        const occ = indexOccurrences(rec.term);
        occ.forEach((o) => unmarkIndexTerm(o.markId));
        toast(t('index.marksRemoved', { term: rec.term, n: occ.length }), 'success');
      },
    },
  ]);

  const rows = report.index.filter((r) => !q || r.term.toLowerCase().includes(q));

  return (
    <div className="panel outline-panel">
      <div className="outline-head">
        <div className="seg-switch outline-switch">
          <button className={mode === 'outline' ? 'is-active' : ''} onClick={() => setMode('outline')} title={t('outline.title')}>
            <i className="bi bi-list-nested"></i> {t('outline.tab')}
          </button>
          <button className={mode === 'pointers' ? 'is-active' : ''} onClick={() => setMode('pointers')} title={t('outline.linksTitle')}>
            <i className="bi bi-link-45deg"></i> {t('outline.links')}
          </button>
          {isBook && (
            <button className={mode === 'index' ? 'is-active' : ''} onClick={() => setMode('index')} title={t('outline.indexTitle')}>
              <i className="bi bi-list-columns"></i> {t('outline.index')}
            </button>
          )}
        </div>
        <input
          className="form-control form-control-sm outline-search"
          placeholder={mode === 'index' ? t('outline.term') : mode === 'outline' ? t('outline.searchHeadings') : t('outline.filter')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="panel-scroll">
        {/* ---------------------------------------------------------- outline */}
        {mode === 'outline' && (
          <>
            {!shownOutline.length && (
              <div className="panel-empty small">
                <i className="bi bi-type-h1"></i>
                <div>{t('outline.noHeadings')}</div>
                <div className="panel-empty-hint">{t('outline.noHeadingsHint')}</div>
              </div>
            )}
            <div className="outline-list">
              {shownOutline.map((h) => (
                <div key={h.id} className={`outline-item ${st.ui.selectedIds?.includes(h.id) ? 'is-selected' : ''}`}>
                  <button
                    className={`outline-row lvl-${h.level}`}
                    style={{ paddingLeft: 8 + (h.level - 1) * 12 }}
                    onClick={() => jump(h.id)}
                    title={`h${h.level} — ${h.text}\n${t('outline.goTo')}`}
                  >
                    <span className={`outline-tag h${h.level}`}>h{h.level}</span>
                    <span className="outline-text">{h.text}</span>
                    {!!h.subsections && <span className="outline-sub-count" title={t('outline.subsections')}>{h.subsections}</span>}
                  </button>
                  <button
                    className="btn-mini outline-more"
                    title={t('outline.rowHint')}
                    onClick={(e) => openHeadingMenu(h, e)}
                  ><i className="bi bi-three-dots"></i></button>
                </div>
              ))}
            </div>
            {!!shownOutline.length && (
              <div className="outline-hint">
                <i className="bi bi-lightbulb"></i>
                <span>{t('outline.rowHint')}</span>
              </div>
            )}
            {isBook && (
              <div className="outline-book">
                <div className="outline-section-title">{t('outline.bookToc')}</div>
                {project.pages.map((p, i) => (
                  <div key={p.id} className={`outline-item ${p.id === page.id ? 'is-current' : ''}`}>
                    <button
                      className="outline-row book-chapter"
                      onClick={() => setActivePage(p.id)}
                      title={`${p.slug} — ${t('outline.openChapter')}`}
                    >
                      <span className="outline-num">{String(i + 1).padStart(2, '0')}</span>
                      <span className="outline-text">{p.epub?.tocLabel || p.name}</span>
                      {p.epub?.inToc === false && <i className="bi bi-eye-slash" title={t('book.inToc')}></i>}
                    </button>
                    <button
                      className="btn-mini outline-more"
                      title={t('outline.chapterMenu')}
                      onClick={() => openDialog('prompt', {
                        title: t('outline.chapterTitle'),
                        message: t('outline.chapterTitleHint'),
                        value: p.epub?.tocLabel || p.name,
                        confirmLabel: t('ok.save'),
                        onConfirm: (value) => {
                          const clean = String(value || '').trim();
                          if (clean) {
                            renameChapter(p.id, clean);
                            toast(t('outline.renamed', { text: clean }), 'success');
                          }
                        },
                      })}
                    ><i className="bi bi-three-dots"></i></button>
                  </div>
                ))}
                <div className="outline-hint">
                  <i className="bi bi-book"></i>
                  <span>{t('outline.chapterOrder')}</span>
                </div>
              </div>
            )}
          </>
        )}

        {/* --------------------------------------------------------- pointers */}
        {mode === 'pointers' && (
          <>
            {isBook && (
              <div className="pointer-scope">
                <button className={scope === 'page' ? 'is-active' : ''} onClick={() => setScope('page')}>
                  <i className="bi bi-file-earmark-text"></i> {t('links.thisChapter')}
                </button>
                <button className={scope === 'book' ? 'is-active' : ''} onClick={() => setScope('book')}>
                  <i className="bi bi-book"></i> {t('links.wholeBook')}
                </button>
              </div>
            )}
            <div className="outline-facts">
              <Counter value={byKind.page.length} label={kindWord(t, 'link', byKind.page.length)} title={t('links.pageLinks')} />
              <Counter value={byKind.anchor.length} label="id" title={t('links.ids')} />
              {broken.length > 0 && <Counter value={broken.length} label={kindWord(t, 'error', broken.length)} tone="is-bad" />}
              <span className="pointer-fact-spacer" />
              {placeholders.length > 0 && (
                <Counter value={placeholders.length} label={kindWord(t, 'placeholder', placeholders.length)} title={t('links.placeholders')} />
              )}
            </div>
            {broken.length > 0 && (
              <div className="pointer-help">
                <i className="bi bi-lightbulb"></i>
                <span>{t('links.brokenHelp')}</span>
              </div>
            )}
            {!pointerList.length && (
              <div className="panel-empty small">
                <i className="bi bi-link-45deg"></i>
                <div>{q ? t('links.nothingFound') : (scope === 'book' ? t('links.noLinksBook') : t('links.noLinksPage'))}</div>
                {!q && <div className="panel-empty-hint">{t('links.noLinksHint')}</div>}
              </div>
            )}
            <div className="outline-list">
              {pointerList.map((p, i) => (
                <div
                  key={`${p.target}-${p.id}-${i}`}
                  className={`pointer-row ${p.status === 'missing' || p.kind === 'empty' ? 'is-bad' : ''
                  } ${p.status === 'placeholder' ? 'is-dim' : ''} ${p.target === selected ? 'is-selected' : ''}`}
                >
                  <button className="pointer-main" onClick={() => jumpTo(p)} title={t('links.selectOnStage')}>
                    <i className={`bi ${KIND_ICON[p.status === 'missing' ? 'missing' : p.kind] || 'bi-link-45deg'}`}></i>
                    <span className="pointer-body">
                      <span className="pointer-label">{p.label}</span>
                      <span className="pointer-meta">
                        <span className="pointer-kind">{kindLabelOf(t, p)}</span>
                        {scope === 'book' && p.pageName && <span className="pointer-page">{p.pageName}</span>}
                        <code className="pointer-id">
                          {p.kind === 'empty' ? t('links.noAddress') : p.status === 'placeholder' ? 'href="#"' : p.id}
                        </code>
                        {p.problem === 'no-text' && <em className="pointer-warn">{t('links.withoutText')}</em>}
                      </span>
                    </span>
                  </button>
                  {/* one menu instead of a row of icons whose meaning you had to guess */}
                  {(p.kind === 'page' || p.kind === 'inpage') && p.status === 'ok' && (
                    <button
                      className="btn-mini pointer-go"
                      title={p.kind === 'inpage' ? `${t('links.goToAnchor')} #${p.anchor}` : `${t('links.openPage')} «${p.pageName || p.slug}»${p.fragment ? ` → #${p.fragment}` : ''}`}
                      onClick={() => { if (!follow(p)) toast('links.targetMissing', 'error'); }}
                    ><i className="bi bi-arrow-right"></i></button>
                  )}
                  <button
                    className="btn-mini pointer-go"
                    title={t('links.actions')}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      openContextMenu(r.left - 190, r.bottom + 2, linkActions(p));
                    }}
                  ><i className="bi bi-three-dots"></i></button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ------------------------------------------------------------ index */}
        {mode === 'index' && (
          <>
            {draft ? (
              <div className="index-editor">
                <div className="index-editor-title">
                  <i className="bi bi-bookmark-plus"></i> {draft.existing ? t('index.termEditor') : t('index.newTerm')}
                </div>
                <label className="index-field">
                  <span>{t('index.termField')}</span>
                  <input
                    className="form-control form-control-sm"
                    value={draft.term}
                    autoFocus
                    placeholder={t('index.termExample')}
                    onChange={(e) => setDraft({ ...draft, term: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveMark(); if (e.key === 'Escape') setDraft(null); }}
                  />
                </label>
                <label className="index-field">
                  <span>{t('index.subField')} <em>{t('index.subOptional')}</em></span>
                  <input
                    className="form-control form-control-sm"
                    value={draft.sub}
                    placeholder={t('index.subExample')}
                    onChange={(e) => setDraft({ ...draft, sub: e.target.value })}
                  />
                </label>
                <label className="index-field">
                  <span>{t('index.seeField')} <em>{t('index.seeOptional')}</em></span>
                  <input
                    className="form-control form-control-sm"
                    value={draft.see}
                    placeholder={t('index.seeExample')}
                    onChange={(e) => setDraft({ ...draft, see: e.target.value })}
                  />
                </label>
                {draft.id
                  ? <div className="index-target"><i className="bi bi-quote"></i> {selectedText.slice(0, 80) || t('index.elementSelected')}</div>
                  : <div className="index-target is-bad">{t('index.selectFirst')}</div>}
                <div className="index-actions">
                  <button className="btn-primary btn-sm" onClick={saveMark}>{draft.existing ? t('index.saveBtn') : t('index.addBtn')}</button>
                  <button className="btn-ghost btn-sm" onClick={() => setDraft(null)}>{t('ok.cancel')}</button>
                  {draft.existing && draft.id && (
                    <button
                      className="btn-ghost btn-sm is-danger"
                      onClick={() => {
                        unmarkIndexTerm(draft.id);
                        setDraft(null);
                        toast('index.markRemoved');
                      }}
                    ><i className="bi bi-trash"></i> {t('index.removeBtn')}</button>
                  )}
                </div>
              </div>
            ) : (
              <div className="index-bar">
                <button
                  className="btn-primary btn-sm index-add"
                  onClick={() => (selectedNode
                    ? openMarkEditor(selected)
                    : toast('index.selectThenTerm', 'info'))}
                  title={t('index.markSelected')}
                ><i className="bi bi-bookmark-plus"></i> {t('index.add')}</button>
                <button
                  className="btn-ghost btn-sm"
                  onClick={buildIndex}
                  disabled={!report.index.length || busy}
                  title={t('index.buildTitle')}
                ><i className="bi bi-journal-check"></i> {indexPage ? t('index.rebuild') : t('index.build')}</button>
              </div>
            )}

            {!draft && (
              <>
                <div className="outline-facts">
                  <Counter value={report.index.length} label={t('index.terms')} />
                  <Counter value={report.anchors.length} label={t('index.linksInText')} />
                  {indexPage && <span className="pointer-fact is-static"><i className="bi bi-journal-check"></i> {t('index.pageExists')}</span>}
                </div>
                {!report.index.length && (
                  <div className="panel-empty small">
                    <i className="bi bi-list-columns"></i>
                    <div>{t('index.noTerms')}</div>
                    <div className="panel-empty-hint">
                      <Step n="1">{t('index.step1')}</Step>
                      <Step n="2">{t('index.step2')}</Step>
                      <Step n="3">{t('index.step3')}</Step>
                    </div>
                  </div>
                )}
                <div className="outline-list">
                  {rows.map((r) => {
                    const open = openRow === r.key;
                    const problems = termProblems(r, report.index);
                    return (
                      <div key={r.key} className={`index-item ${open ? 'is-open' : ''}`}>
                        <div className="index-row">
                          <button
                            className="index-row-main"
                            onClick={() => setOpenRow(open ? null : r.key)}
                            title={t('index.showOccurrences')}
                          >
                            <span className="index-term">
                              <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'} index-caret`}></i>
                              {r.term}
                            </span>
                            <span className="index-meta">
                              {countOf(t, 'index.mention', r.entries.length)}
                              {r.see ? ` · ${t('index.seeField')} ${r.see}` : ''}
                              {r.entries.some((e) => e.sub) ? ` · ${t('index.withSubs')}` : ''}
                              {problems.length ? ' · ⚠' : ''}
                            </span>
                          </button>
                          <button
                            className="btn-mini pointer-go"
                            title={`${t('index.goToFirst')}${problems.length ? `\n${problems.join('\n')}` : ''}`}
                            onClick={() => { const first = r.entries[0]; if (first) openOccurrence({ pageId: first.pageId, markId: first.markId }); }}
                          ><i className="bi bi-arrow-right"></i></button>
                          <button
                            className="btn-mini pointer-go"
                            title={t('index.termActions')}
                            onClick={(e) => {
                              const rc = e.currentTarget.getBoundingClientRect();
                              openContextMenu(rc.left - 210, rc.bottom + 2, termMenu(r));
                            }}
                          ><i className="bi bi-three-dots"></i></button>
                        </div>
                        {!!problems.length && (
                          <div className="index-problems">
                            {problems.map((p) => <span key={p}><i className="bi bi-exclamation-triangle"></i> {p}</span>)}
                          </div>
                        )}
                        {open && (
                          <div className="index-occ">
                            {r.entries.map((e) => (
                              <button
                                key={e.markId}
                                className="index-occ-row"
                                onClick={() => openOccurrence(e)}
                                title={t('index.openInText')}
                              >
                                <i className="bi bi-geo-alt"></i>
                                <span className="index-occ-page">{e.pageName}</span>
                                {e.sub && <span className="index-occ-sub">{e.sub}</span>}
                                <span className="index-occ-text">{e.label}</span>
                              </button>
                            ))}
                            <button className="index-occ-add" onClick={() => openMarkEditor(selected, { term: r.term })}>
                              <i className="bi bi-plus-lg"></i> {t('index.markSelected')}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {!!suggestions.length && (
                  <div className="index-suggest">
                    <div className="outline-section-title">{t('index.frequent')}</div>
                    <div className="index-suggest-hint">{t('index.frequentHint')}</div>
                    {suggestions.map((s) => (
                      <button
                        key={s.term}
                        className="index-chip"
                        title={`${s.count} ${t('index.occurrences')}${selectedNode ? '' : ` · ${t('index.selectFirst')}`}`}
                        onClick={() => {
                          if (!selectedNode) { toast('index.selectFirst', 'info'); return; }
                          setDraft({ id: selected, term: s.term, sub: '', see: '', existing: false, fromSuggestion: true });
                        }}
                      >
                        {s.term}<b>{s.count}</b>
                      </button>
                    ))}
                  </div>
                )}
                <div className="index-foot">
                  <button
                    className="btn-ghost btn-sm"
                    onClick={() => copy(report.index.map((r) => r.term).join(', '), t('index.copyTerms'))}
                    disabled={!report.index.length}
                    title={t('index.copyTermsTitle')}
                  ><i className="bi bi-clipboard"></i> {t('index.copyTerms')}</button>
                  <button
                    className="btn-ghost btn-sm"
                    onClick={buildIndex}
                    disabled={!report.index.length || busy}
                    title={t('index.buildTitle')}
                  ><i className="bi bi-journal-check"></i> {indexPage ? t('index.rebuildIndex') : t('index.buildIndex')}</button>
                </div>
                {selectedMark && !draft && (
                  <div className="index-current">
                    <i className="bi bi-bookmark-check"></i>
                    {t('index.selectedIs')} «{selectedMark.term}»
                    <button className="btn-mini" onClick={() => openMarkEditor(selected)} title={t('index.edit')}><i className="bi bi-pencil"></i></button>
                    <button
                      className="btn-mini"
                      title={t('index.removeBtn')}
                      onClick={() => { unmarkIndexTerm(selected); toast('index.markRemoved'); }}
                    ><i className="bi bi-x-lg"></i></button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Problems worth fixing for one term, in plain Russian. */
function termProblems(rec, index) {
  const known = new Set(index.map((r) => r.key));
  const out = [];
  if (rec.see && !known.has(String(rec.see).toLocaleLowerCase())) out.push(`${t_('index.seeField')} ${rec.see} — ${t_('index.problemSeeMissing')}`);
  if (rec.see && rec.entries.some((e) => e.sub)) out.push(t_('index.problemSeeAndSub'));
  if (rec.entries.filter((e) => !e.sub).length > 12) out.push(`${rec.entries.length} — ${t_('index.problemMany')}`);
  return out;
}

/** Point a link somewhere (undoable). */
function setHref(nodeId, href, message) {
  if (!nodeId) return;
  updateNode(nodeId, (n) => {
    n.attrs = n.attrs || {};
    n.attrs.href = href;
  }, { label: t_('links.changeLink') });
  if (message) toast(message, 'success');
}

/** Turn a link into plain text (undoable) — keeps its children. */
function removeLink(nodeId) {
  if (!nodeId) return;
  updateNode(nodeId, (n) => {
    n.tag = 'span';
    if (n.attrs) delete n.attrs.href;
  }, { label: t_('links.unlink') });
  toast('links.unlinked', 'success');
}

/** Set the EPUB toc label of a chapter (what the book's table of contents shows). */
function renameChapter(pageId, label) {
  return commit(t_('outline.chapterTitle'), (d) => {
    const p = d.pages.find((x) => x.id === pageId);
    if (!p) return false;
    p.epub = { ...(p.epub || {}), tocLabel: label };
    return true;
  });
}

/**
 * `id` → element, for every author id on a page. Model ids (rx…/t…) are not
 * authors' anchors, so they are skipped — same rule the link list uses.
 */
function anchorMapOf(root) {
  const map = new Map();
  const walkAnchors = (node) => {
    if (!node || isText(node)) return;
    const own = authoredId(node);
    if (own && !map.has(own)) map.set(own, node);
    (node.children || []).forEach(walkAnchors);
  };
  if (root) walkAnchors(root);
  return map;
}

function findIn(root, id) {
  return findNode(root, id);
}
