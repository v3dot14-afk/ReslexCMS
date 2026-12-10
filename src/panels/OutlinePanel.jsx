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

const KIND_LABEL = {
  page: 'страница',
  inpage: 'якорь',
  anchor: 'метка id',
  external: 'внешняя',
  placeholder: 'заглушка',
  empty: 'пустая',
  other: 'прочее',
};

const kindLabelOf = (p) => KIND_LABEL[p.status === 'placeholder' ? 'placeholder' : p.kind] || 'ссылка';

/* ------------------------------------------------------------------ helpers */

/** Just the word: 1 упоминание / 2 упоминания / 5 упоминаний. */
function pluralWord(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  return mod10 === 1 && mod100 !== 11 ? one
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
}

const plural = (n, one, few, many) => `${n} ${pluralWord(n, one, few, many)}`;

const copy = (text, ok = 'Copied') => {
  navigator.clipboard?.writeText(text).then(
    () => toast(`${ok}: ${text}`),
    () => toast('Clipboard unavailable', 'error'),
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
      { label: 'Перейти к заголовку', icon: 'bi-cursor', onClick: () => jump(h.id) },
      {
        label: 'Переименовать…',
        icon: 'bi-pencil',
        onClick: () => openDialog('prompt', {
          title: `Заголовок h${h.level}`,
          message: 'Меняется только текст заголовка — стиль, классы и якорь остаются.',
          value: h.text,
          confirmLabel: 'Переименовать',
          onConfirm: (value) => {
            if (value && value.trim() && value.trim() !== h.text) {
              renameHeadingTo(h.id, value.trim());
              toast(`Заголовок: «${value.trim()}»`, 'success');
            }
          },
        }),
      },
      { label: 'Повысить уровень (h−(1))', icon: 'bi-arrow-left', onClick: () => { if (!setHeadingRank(h.id, -1)) toast('Выше h1 нельзя', 'info'); } },
      { label: 'Понизить уровень (h+(1))', icon: 'bi-arrow-right', onClick: () => { if (!setHeadingRank(h.id, 1)) toast('Ниже h6 нельзя', 'info'); } },
      { label: 'Поднять раздел выше', icon: 'bi-arrow-up', onClick: () => { if (!moveHeading(h.id, '', -1)) toast('Раздел уже первый', 'info'); } },
      { label: 'Опустить раздел ниже', icon: 'bi-arrow-down', onClick: () => { if (!moveHeading(h.id, '', 1)) toast('Раздел уже последний', 'info'); } },
    ];
    if (anchor) {
      items.push({ label: `Скопировать ссылку ${href}`, icon: 'bi-link-45deg', onClick: () => copy(href, 'Ссылка') });
      items.push({ label: `Скопировать #${anchor}`, icon: 'bi-bookmark', onClick: () => copy(`#${anchor}`, 'Якорь') });
    } else {
      const taken = takenIds(pages, h.id);
      let slug = anchorForText(h.text);
      let n = 2;
      while (taken.has(slug)) { slug = `${anchorForText(h.text)}-${n}`; n += 1; }
      items.push({
        label: `Сделать якорем #${slug}`,
        icon: 'bi-bookmark-plus',
        onClick: () => setElementAnchor(h.id, slug, `Якорь #${slug} — ссылка ${page.slug}#${slug} работает`),
      });
    }
    items.push({
      label: 'Скопировать ссылку на эту страницу',
      icon: 'bi-clipboard',
      onClick: () => copy(page.slug, 'Адрес страницы'),
    });
    return items;
  };

  const openHeadingMenu = (h, event) => {
    const r = event.currentTarget.getBoundingClientRect();
    openContextMenu(r.left - 200, r.bottom + 2, headingMenu(h));
  };

  /** What you can do with one link, in plain words. */
  const linkActions = (p) => {
    const items = [{ label: 'Выбрать элемент на сцене', icon: 'bi-cursor', onClick: () => jumpTo(p) }];
    if ((p.kind === 'inpage' || p.kind === 'page') && p.status !== 'missing') {
      const anchorPage = p.kind === 'page' ? findAnchorPage(p.fragment) : null;
      items.push({
        label: p.kind === 'inpage' ? `Перейти к якорю #${p.anchor}` : (p.fragment ? `Открыть «${anchorPage?.name || p.pageName || p.slug}» → #${p.fragment}` : `Открыть «${p.pageName || p.slug}»`),
        icon: 'bi-arrow-right-circle',
        onClick: () => {
          if (!follow(p)) toast('Цель ссылки не найдена', 'error');
        },
      });
    }
    if (p.kind === 'page' || p.kind === 'inpage' || p.kind === 'external') {
      items.push({ label: 'Скопировать адрес', icon: 'bi-clipboard', onClick: () => copy(p.id, 'Copied') });
    }
    if (p.kind === 'inpage' && p.status === 'ok') {
      items.push({ label: `Скопировать #${p.anchor}`, icon: 'bi-bookmark', onClick: () => copy(`#${p.anchor}`, 'Copied') });
    }
    if (p.kind === 'inpage' && p.status === 'missing') {
      items.push({
        label: `Сделать якорь «${p.anchor}» на этом элементе`,
        icon: 'bi-wrench-adjustable',
        onClick: () => setElementAnchor(p.target, p.anchor, `id «${p.anchor}» задан — ссылка заработала`),
      });
    }
    if (p.kind === 'page' && p.status === 'missing') {
      items.push({
        label: 'Как добавить страницу',
        icon: 'bi-info-circle',
        onClick: () => toast(`Страницы добавляются в панели Design; ссылка ведёт на ${p.slug}`, 'info', 4000),
      });
    }
    if (p.status === 'placeholder') {
      items.push({
        label: 'Заменить «#» на #top',
        icon: 'bi-hash',
        onClick: () => setHref(p.target, '#top', 'Ссылка ведёт на #top'),
      });
    }
    if (p.kind === 'empty' || p.problem === 'no-href') {
      items.push({
        label: 'Сделать обычным текстом',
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
    if (!draft?.id) { toast('Выберите слово на странице', 'error'); return; }
    if (!draft.term.trim()) { toast('Введите термин', 'error'); return; }
    const ok = markIndexTerm(draft.id, draft.term, {
      sub: draft.sub, see: draft.see, replaceText: draft.fromSuggestion,
    });
    if (ok) toast(`«${draft.term.trim()}» добавлен в указатель`, 'success');
    setDraft(null);
  };

  const buildIndex = () => {
    if (!report.index.length) { toast('Сначала пометьте термины в тексте', 'error'); return; }
    const html = buildIndexHtml(report.index, report.anchors, { title: 'Index', columns: 2 });
    setBusy(true);
    const ok = insertSubjectIndex(html, report.anchors, { pageId: indexPage?.id, name: 'Index' });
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
        title: `Переименовать «${rec.term}»`,
        message: 'Новое название появится во всех пометках книги, и «см.» у других терминов тоже обновится.',
        value: rec.term,
        confirmLabel: 'Переименовать',
        apply: (value) => renameIndexTerm(rec.term, value),
      },
      see: {
        title: `«${rec.term}» — см. какой термин?`,
        message: 'Пустое поле убирает перекрёстную ссылку.',
        value: rec.see || '',
        confirmLabel: 'Сохранить',
        apply: (value) => setIndexSee(rec.term, value),
      },
      sub: {
        title: `Подзапись для «${rec.term}»`,
        message: 'Подзапись ставится всем упоминаниям термина: «roof» под «Salt house».',
        value: rec.entries.find((e) => e.sub)?.sub || '',
        confirmLabel: 'Сохранить',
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
        if (config.apply(clean)) toast(`«${rec.term}» обновлён`, 'success');
      },
    });
  };

  const termMenu = (rec) => ([
    { label: 'Переименовать термин…', icon: 'bi-pencil', onClick: () => editTerm(rec, 'rename') },
    { label: `См. … ${rec.see ? `(сейчас: ${rec.see})` : ''}`, icon: 'bi-arrow-right-circle', onClick: () => editTerm(rec, 'see') },
    { label: 'Подзапись для всех упоминаний…', icon: 'bi-list-nested', onClick: () => editTerm(rec, 'sub') },
    ...(rec.see ? [{ label: 'Убрать «см.»', icon: 'bi-x-circle', onClick: () => setIndexSee(rec.term, '') }] : []),
    {
      label: 'Снять пометки со всех упоминаний',
      icon: 'bi-trash',
      danger: true,
      onClick: () => {
        const occ = indexOccurrences(rec.term);
        occ.forEach((o) => unmarkIndexTerm(o.markId));
        toast(`Пометки «${rec.term}» сняты (${occ.length})`, 'success');
      },
    },
  ]);

  const rows = report.index.filter((r) => !q || r.term.toLowerCase().includes(q));

  return (
    <div className="panel outline-panel">
      <div className="outline-head">
        <div className="seg-switch outline-switch">
          <button className={mode === 'outline' ? 'is-active' : ''} onClick={() => setMode('outline')} title="Заголовки страницы — как в Typora: строка = заголовок и его раздел">
            <i className="bi bi-list-nested"></i> Outline
          </button>
          <button className={mode === 'pointers' ? 'is-active' : ''} onClick={() => setMode('pointers')} title="Якоря и ссылки">
            <i className="bi bi-link-45deg"></i> Links
          </button>
          {isBook && (
            <button className={mode === 'index' ? 'is-active' : ''} onClick={() => setMode('index')} title="Предметный указатель книги">
              <i className="bi bi-list-columns"></i> Index
            </button>
          )}
        </div>
        <input
          className="form-control form-control-sm outline-search"
          placeholder={mode === 'index' ? 'Термин…' : mode === 'outline' ? 'Заголовок…' : 'Фильтр…'}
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
                <div>На этой странице нет заголовков h1–h6</div>
                <div className="panel-empty-hint">
                  Заголовок создаётся обычным текстовым блоком с тегом h1–h6 в панели Options.
                  Как только он появится, он попадёт сюда — и в оглавление книги.
                </div>
              </div>
            )}
            <div className="outline-list">
              {shownOutline.map((h) => (
                <div key={h.id} className={`outline-item ${st.ui.selectedIds?.includes(h.id) ? 'is-selected' : ''}`}>
                  <button
                    className={`outline-row lvl-${h.level}`}
                    style={{ paddingLeft: 8 + (h.level - 1) * 12 }}
                    onClick={() => jump(h.id)}
                    title={`h${h.level} — ${h.text}\nЩелчок: перейти к заголовку`}
                  >
                    <span className={`outline-tag h${h.level}`}>h{h.level}</span>
                    <span className="outline-text">{h.text}</span>
                    {!!h.subsections && <span className="outline-sub-count" title="подразделов внутри">{h.subsections}</span>}
                  </button>
                  <button
                    className="btn-mini outline-more"
                    title="Переименовать, уровень, переместить, якорь"
                    onClick={(e) => openHeadingMenu(h, e)}
                  ><i className="bi bi-three-dots"></i></button>
                </div>
              ))}
            </div>
            {!!shownOutline.length && (
              <div className="outline-hint">
                <i className="bi bi-lightbulb"></i>
                <span>
                  Строка — это заголовок <b>вместе со своим разделом</b>: «Опустить раздел ниже»
                  переносит все абзацы под ним. <b>⋯</b> — переименовать, сменить уровень,
                  поставить якорь и скопировать ссылку.
                </span>
              </div>
            )}
            {isBook && (
              <div className="outline-book">
                <div className="outline-section-title">Оглавление книги (EPUB toc)</div>
                {project.pages.map((p, i) => (
                  <div key={p.id} className={`outline-item ${p.id === page.id ? 'is-current' : ''}`}>
                    <button
                      className="outline-row book-chapter"
                      onClick={() => setActivePage(p.id)}
                      title={`${p.slug} — открыть главу`}
                    >
                      <span className="outline-num">{String(i + 1).padStart(2, '0')}</span>
                      <span className="outline-text">{p.epub?.tocLabel || p.name}</span>
                      {p.epub?.inToc === false && <i className="bi bi-eye-slash" title="Не входит в оглавление"></i>}
                    </button>
                    <button
                      className="btn-mini outline-more"
                      title="Название в оглавлении, вход в toc"
                      onClick={() => openDialog('prompt', {
                        title: `Название главы «${p.name}» в оглавлении`,
                        message: 'Так глава называется в EPUB toc и в этом списке. Пусто — берётся имя страницы.',
                        value: p.epub?.tocLabel || p.name,
                        confirmLabel: 'Сохранить',
                        onConfirm: (value) => {
                          const clean = String(value || '').trim();
                          if (clean) {
                            renameChapter(p.id, clean);
                            toast(`Глава: «${clean}»`, 'success');
                          }
                        },
                      })}
                    ><i className="bi bi-three-dots"></i></button>
                  </div>
                ))}
                <div className="outline-hint">
                  <i className="bi bi-book"></i>
                  <span>Порядок глав и вход в оглавление меняются в панели <b>Book</b>; здесь — быстрый переход и название.</span>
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
                  <i className="bi bi-file-earmark-text"></i> Эта глава
                </button>
                <button className={scope === 'book' ? 'is-active' : ''} onClick={() => setScope('book')}>
                  <i className="bi bi-book"></i> Вся книга
                </button>
              </div>
            )}
            <div className="outline-facts">
              <Counter value={byKind.page.length} label={pluralWord(byKind.page.length, 'ссылка', 'ссылки', 'ссылок')} title="Ссылки на другие страницы" />
              <Counter value={byKind.anchor.length} label="id" title="Элементы с id — на них можно ссылаться" />
              {broken.length > 0 && <Counter value={broken.length} label={pluralWord(broken.length, 'ошибка', 'ошибки', 'ошибок')} tone="is-bad" />}
              <span className="pointer-fact-spacer" />
              {placeholders.length > 0 && (
                <Counter value={placeholders.length} label={pluralWord(placeholders.length, 'заглушка', 'заглушки', 'заглушек')} title="href=&quot;#&quot; — кнопки-заглушки из шаблона, это нормально" />
              )}
            </div>
            {broken.length > 0 && (
              <div className="pointer-help">
                <i className="bi bi-lightbulb"></i>
                <span>
                  Красные ссылки не работают. У страницы — проверьте имя файла; у якоря —
                  сделайте его кнопкой <b>⋯ → «Сделать якорь»</b>, тогда ссылка оживёт.
                </span>
              </div>
            )}
            {!pointerList.length && (
              <div className="panel-empty small">
                <i className="bi bi-link-45deg"></i>
                <div>{q ? 'Ничего не найдено' : (scope === 'book' ? 'В книге нет ссылок' : 'Нет якорей и ссылок на этой странице')}</div>
                {!q && (
                  <div className="panel-empty-hint">
                    Ссылки создаются в панели Options: у ссылки — адрес (например
                    <code>#contact</code> или <code>about.html#top</code>), у любого
                    блока — поле <code>id</code>, чтобы на него можно было сослаться.
                  </div>
                )}
              </div>
            )}
            <div className="outline-list">
              {pointerList.map((p, i) => (
                <div
                  key={`${p.target}-${p.id}-${i}`}
                  className={`pointer-row ${p.status === 'missing' || p.kind === 'empty' ? 'is-bad' : ''
                  } ${p.status === 'placeholder' ? 'is-dim' : ''} ${p.target === selected ? 'is-selected' : ''}`}
                >
                  <button className="pointer-main" onClick={() => jumpTo(p)} title="Выбрать элемент на сцене">
                    <i className={`bi ${KIND_ICON[p.status === 'missing' ? 'missing' : p.kind] || 'bi-link-45deg'}`}></i>
                    <span className="pointer-body">
                      <span className="pointer-label">{p.label}</span>
                      <span className="pointer-meta">
                        <span className="pointer-kind">{kindLabelOf(p)}</span>
                        {scope === 'book' && p.pageName && <span className="pointer-page">{p.pageName}</span>}
                        <code className="pointer-id">
                          {p.kind === 'empty' ? 'нет адреса' : p.status === 'placeholder' ? 'href="#"' : p.id}
                        </code>
                        {p.problem === 'no-text' && <em className="pointer-warn">без текста</em>}
                      </span>
                    </span>
                  </button>
                  {/* one menu instead of a row of icons whose meaning you had to guess */}
                  {(p.kind === 'page' || p.kind === 'inpage') && p.status === 'ok' && (
                    <button
                      className="btn-mini pointer-go"
                      title={p.kind === 'inpage' ? `Перейти к #${p.anchor}` : `Открыть «${p.pageName || p.slug}»${p.fragment ? ` → #${p.fragment}` : ''}`}
                      onClick={() => { if (!follow(p)) toast('Цель ссылки не найдена', 'error'); }}
                    ><i className="bi bi-arrow-right"></i></button>
                  )}
                  <button
                    className="btn-mini pointer-go"
                    title="Действия со ссылкой"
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
                  <i className="bi bi-bookmark-plus"></i> {draft.existing ? 'Термин указателя' : 'Новый термин'}
                </div>
                <label className="index-field">
                  <span>Термин в указателе</span>
                  <input
                    className="form-control form-control-sm"
                    value={draft.term}
                    autoFocus
                    placeholder="например: Lighthouse"
                    onChange={(e) => setDraft({ ...draft, term: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveMark(); if (e.key === 'Escape') setDraft(null); }}
                  />
                </label>
                <label className="index-field">
                  <span>Подзапись <em>(необязательно)</em></span>
                  <input
                    className="form-control form-control-sm"
                    value={draft.sub}
                    placeholder="например: roof"
                    onChange={(e) => setDraft({ ...draft, sub: e.target.value })}
                  />
                </label>
                <label className="index-field">
                  <span>См. также <em>(необязательно)</em></span>
                  <input
                    className="form-control form-control-sm"
                    value={draft.see}
                    placeholder="другой термин"
                    onChange={(e) => setDraft({ ...draft, see: e.target.value })}
                  />
                </label>
                {draft.id
                  ? <div className="index-target"><i className="bi bi-quote"></i> {selectedText.slice(0, 80) || '(элемент выбран)'}</div>
                  : <div className="index-target is-bad">Сначала выделите слово на странице</div>}
                <div className="index-actions">
                  <button className="btn-primary btn-sm" onClick={saveMark}>{draft.existing ? 'Сохранить' : 'Добавить'}</button>
                  <button className="btn-ghost btn-sm" onClick={() => setDraft(null)}>Отмена</button>
                  {draft.existing && draft.id && (
                    <button
                      className="btn-ghost btn-sm is-danger"
                      onClick={() => {
                        unmarkIndexTerm(draft.id);
                        setDraft(null);
                        toast('Пометка снята');
                      }}
                    ><i className="bi bi-trash"></i> Снять</button>
                  )}
                </div>
              </div>
            ) : (
              <div className="index-bar">
                <button
                  className="btn-primary btn-sm index-add"
                  onClick={() => (selectedNode
                    ? openMarkEditor(selected)
                    : toast('Выберите слово на странице, затем отметьте его как термин', 'info'))}
                  title="Пометить выбранный элемент как термин указателя"
                ><i className="bi bi-bookmark-plus"></i> В указатель</button>
                <button
                  className="btn-ghost btn-sm"
                  onClick={buildIndex}
                  disabled={!report.index.length || busy}
                  title="Собрать страницу указателя со ссылками на все пометки"
                ><i className="bi bi-journal-check"></i> Собрать{indexPage ? ' заново' : ''}</button>
              </div>
            )}

            {!draft && (
              <>
                <div className="outline-facts">
                  <Counter value={report.index.length} label="терминов" />
                  <Counter value={report.anchors.length} label="ссылок в тексте" />
                  {indexPage && <span className="pointer-fact is-static"><i className="bi bi-journal-check"></i> страница есть</span>}
                </div>
                {!report.index.length && (
                  <div className="panel-empty small">
                    <i className="bi bi-list-columns"></i>
                    <div>Терминов пока нет</div>
                    <div className="panel-empty-hint">
                      <Step n="1">Щёлкните слово на странице (или выделите слова внутри абзаца).</Step>
                      <Step n="2">Нажмите <b>«В указатель»</b> и при желании добавьте подзапись или «см.».</Step>
                      <Step n="3">Кнопка <b>«Собрать»</b> поставит в конец книги страницу Index со ссылками
                        на все пометки — в EPUB она станет обычной главой с рабочими переходами.</Step>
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
                            title="Показать все упоминания этого термина"
                          >
                            <span className="index-term">
                              <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'} index-caret`}></i>
                              {r.term}
                            </span>
                            <span className="index-meta">
                              {plural(r.entries.length, 'упоминание', 'упоминания', 'упоминаний')}
                              {r.see ? ` · см. ${r.see}` : ''}
                              {r.entries.some((e) => e.sub) ? ' · с подзаписями' : ''}
                              {problems.length ? ' · ⚠' : ''}
                            </span>
                          </button>
                          <button
                            className="btn-mini pointer-go"
                            title={`Перейти к первому упоминанию${problems.length ? `\n${problems.join('\n')}` : ''}`}
                            onClick={() => { const first = r.entries[0]; if (first) openOccurrence({ pageId: first.pageId, markId: first.markId }); }}
                          ><i className="bi bi-arrow-right"></i></button>
                          <button
                            className="btn-mini pointer-go"
                            title="Действия с термином"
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
                                title="Открыть это место в тексте"
                              >
                                <i className="bi bi-geo-alt"></i>
                                <span className="index-occ-page">{e.pageName}</span>
                                {e.sub && <span className="index-occ-sub">{e.sub}</span>}
                                <span className="index-occ-text">{e.label}</span>
                              </button>
                            ))}
                            <button className="index-occ-add" onClick={() => openMarkEditor(selected, { term: r.term })}>
                              <i className="bi bi-plus-lg"></i> Пометить выделенное этим термином
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {!!suggestions.length && (
                  <div className="index-suggest">
                    <div className="outline-section-title">Часто встречается — пометить?</div>
                    <div className="index-suggest-hint">
                      Это не термины, а слова. Выделите слово в тексте, затем щёлкните подсказку —
                      слово станет термином в тексте.
                    </div>
                    {suggestions.map((s) => (
                      <button
                        key={s.term}
                        className="index-chip"
                        title={`${s.count} раз(а) в книге${selectedNode ? '' : ' · сначала выделите слово на странице'}`}
                        onClick={() => {
                          if (!selectedNode) { toast('Сначала выделите слово на странице', 'info'); return; }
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
                    onClick={() => copy(report.index.map((r) => r.term).join(', '), 'Термины')}
                    disabled={!report.index.length}
                    title="Скопировать список терминов — например, чтобы сверить с рукописью"
                  ><i className="bi bi-clipboard"></i> Список терминов</button>
                  <button
                    className="btn-ghost btn-sm"
                    onClick={buildIndex}
                    disabled={!report.index.length || busy}
                    title="Собрать страницу указателя со ссылками на все пометки"
                  ><i className="bi bi-journal-check"></i> {indexPage ? 'Пересобрать указатель' : 'Собрать указатель'}</button>
                </div>
                {selectedMark && !draft && (
                  <div className="index-current">
                    <i className="bi bi-bookmark-check"></i>
                    Выбран «{selectedMark.term}»
                    <button className="btn-mini" onClick={() => openMarkEditor(selected)} title="Изменить"><i className="bi bi-pencil"></i></button>
                    <button
                      className="btn-mini"
                      title="Снять пометку"
                      onClick={() => { unmarkIndexTerm(selected); toast('Пометка снята'); }}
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
  if (rec.see && !known.has(String(rec.see).toLocaleLowerCase())) out.push(`«см. ${rec.see}» — такого термина нет`);
  if (rec.see && rec.entries.some((e) => e.sub)) out.push('у термина и подзаписи, и «см.»');
  if (rec.entries.filter((e) => !e.sub).length > 12) out.push(`${rec.entries.length} упоминаний — добавьте подзаписи`);
  return out;
}

/** Point a link somewhere (undoable). */
function setHref(nodeId, href, message) {
  if (!nodeId) return;
  updateNode(nodeId, (n) => {
    n.attrs = n.attrs || {};
    n.attrs.href = href;
  }, { label: 'Change link' });
  if (message) toast(message, 'success');
}

/** Turn a link into plain text (undoable) — keeps its children. */
function removeLink(nodeId) {
  if (!nodeId) return;
  updateNode(nodeId, (n) => {
    n.tag = 'span';
    if (n.attrs) delete n.attrs.href;
  }, { label: 'Unlink' });
  toast('Ссылка стала обычным текстом', 'success');
}

/** Set the EPUB toc label of a chapter (what the book's table of contents shows). */
function renameChapter(pageId, label) {
  return commit('Chapter toc label', (d) => {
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
