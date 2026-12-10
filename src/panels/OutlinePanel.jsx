// Outline panel — the document outline (heading tree) and the pointers
// (anchors, cross-page links and in-page links) of the active page.
// For books it doubles as the table of contents that goes into the EPUB.
import { useMemo, useState } from 'react';
import {
  useStore, setActivePage, select, toast,
} from '../store.js';
import { isText } from '../model.js';

const HEADINGS = /^h[1-6]$/i;

function textOf(node) {
  let out = '';
  const walk = (n) => {
    if (!n) return;
    if (isText(n)) { out += n.text; return; }
    (n.children || []).forEach(walk);
  };
  walk(node);
  return out.replace(/\s+/g, ' ').trim();
}

/** Heading tree of a page with levels, text and the model ids to select. */
export function outlineOf(root) {
  const items = [];
  const walk = (node, depth) => {
    if (!node || isText(node)) return;
    const tag = String(node.tag || '').toLowerCase();
    if (HEADINGS.test(tag)) {
      items.push({
        id: node.id,
        level: Number(tag.slice(1)),
        text: textOf(node) || `(${tag} без текста)`,
        depth,
      });
      return; // a heading's own children are not headings for the outline
    }
    (node.children || []).forEach((c) => walk(c, depth + 1));
  };
  (root?.children || []).forEach((c) => walk(c, 1));
  return items;
}

/** Anchors and links: where they point, and whether the target exists. */
export function pointersOf(root, pages) {
  const out = [];
  const slugs = new Set(pages.map((p) => Sluggish(p.slug)));
  const ids = new Set();
  const walk = (node) => {
    if (!node || isText(node)) return;
    // an authored id may be the model id or a plain attribute, depending on parse
    if (node.id && !String(node.id).startsWith('t')) ids.add(node.id);
    if (node.attrs?.id) ids.add(node.attrs.id);
    (node.children || []).forEach(walk);
  };
  walk(root);

  const scan = (node) => {
    if (!node || isText(node)) return;
    const tag = String(node.tag || '').toLowerCase();
    const id = authoredId(node);
    if (id) {
      out.push({ kind: 'anchor', id: `#${id}`, target: node.id, label: id, status: 'anchor' });
    }
    if (tag === 'a') {
      const href = String(node.attrs?.href || '').trim();
      const label = textOf(node) || href;
      if (!href) {
        out.push({ kind: 'empty', id: href, target: node.id, label, status: 'missing' });
      } else if (href === '#') {
        // a placeholder link (buttons, "choose" actions) — not broken
        out.push({ kind: 'other', id: href, target: node.id, label, status: 'ok' });
      } else if (href.startsWith('#')) {
        const exists = ids.has(href.slice(1));
        out.push({ kind: 'inpage', id: href, target: node.id, label, status: exists ? 'ok' : 'missing' });
      } else if (/^(https?:|mailto:|tel:)/i.test(href)) {
        out.push({ kind: 'external', id: href, target: node.id, label, status: 'ok' });
      } else if (/\.x?html?(#|$)/i.test(href)) {
        const [slugPart] = href.split('#');
        const exists = slugs.has(Sluggish(slugPart));
        out.push({ kind: 'page', id: href, target: node.id, label, status: exists ? 'ok' : 'missing', slug: slugPart });
      } else {
        out.push({ kind: 'other', id: href, target: node.id, label, status: 'ok' });
      }
    }
    (node.children || []).forEach(scan);
  };
  scan(root);
  return out;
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

function Sluggish(v) {
  return String(v || '').replace(/^\.?\//, '').toLowerCase();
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

export default function OutlinePanel() {
  const st = useStore();
  const project = st.project;
  const page = project?.pages.find((p) => p.id === project.activePageId) || project?.pages[0];
  const [mode, setMode] = useState('outline'); // outline | pointers
  const [query, setQuery] = useState('');
  const pageRoot = page?.root || null;
  const pages = useMemo(() => project?.pages || [], [project?.pages]);
  // hooks run before the early return, so the panel never breaks the hook order
  // every commit replaces the page tree, so the reference itself is the signal
  const outline = useMemo(() => (pageRoot ? outlineOf(pageRoot) : []), [pageRoot]);
  const pointers = useMemo(() => (pageRoot ? pointersOf(pageRoot, pages) : []), [pageRoot, pages]);
  if (!project || !page) return null;

  const isBook = project.format === 'epub';
  const q = query.trim().toLowerCase();
  const shownOutline = q ? outline.filter((h) => h.text.toLowerCase().includes(q)) : outline;
  const shownPointers = q ? pointers.filter((p) => p.id.toLowerCase().includes(q) || p.label.toLowerCase().includes(q)) : pointers;
  const broken = pointers.filter((p) => p.status === 'missing' || p.kind === 'empty');

  // selection alone is enough — the canvas scrolls the element into view
  const jump = (nodeId) => select(nodeId);

  return (
    <div className="panel outline-panel">
      <div className="outline-head">
        <div className="seg-switch outline-switch">
          <button className={mode === 'outline' ? 'is-active' : ''} onClick={() => setMode('outline')} title="Заголовки страницы">
            <i className="bi bi-list-nested"></i> Outline
          </button>
          <button className={mode === 'pointers' ? 'is-active' : ''} onClick={() => setMode('pointers')} title="Якоря и ссылки">
            <i className="bi bi-link-45deg"></i> Pointers
          </button>
        </div>
        <input
          className="form-control form-control-sm outline-search"
          placeholder="Фильтр…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="panel-scroll">
        {mode === 'outline' && (
          <>
            {!shownOutline.length && (
              <div className="panel-empty small">
                <i className="bi bi-type-h1"></i>
                <div>На этой странице нет заголовков h1–h6</div>
              </div>
            )}
            <div className="outline-list">
              {shownOutline.map((h) => (
                <button
                  key={h.id}
                  className={`outline-row lvl-${h.level} ${st.ui.selectedIds?.includes(h.id) ? 'is-selected' : ''}`}
                  style={{ paddingLeft: 8 + (h.level - 1) * 12 }}
                  onClick={() => jump(h.id)}
                  title={`h${h.level} — ${h.text}`}
                >
                  <span className={`outline-tag h${h.level}`}>h{h.level}</span>
                  <span className="outline-text">{h.text}</span>
                </button>
              ))}
            </div>
            {isBook && (
              <div className="outline-book">
                <div className="outline-section-title">Оглавление книги (EPUB toc)</div>
                {project.pages.map((p, i) => (
                  <button
                    key={p.id}
                    className={`outline-row book-chapter ${p.id === page.id ? 'is-current' : ''}`}
                    onClick={() => setActivePage(p.id)}
                    title={p.slug}
                  >
                    <span className="outline-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="outline-text">{p.epub?.tocLabel || p.name}</span>
                    {p.epub?.inToc === false && <i className="bi bi-eye-slash" title="Не входит в оглавление"></i>}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {mode === 'pointers' && (
          <>
            <div className="outline-facts">
              <span><b>{pointers.filter((p) => p.kind === 'anchor').length}</b> anchors</span>
              <span><b>{pointers.filter((p) => p.kind === 'page').length}</b> page links</span>
              <span><b>{pointers.filter((p) => p.kind === 'inpage').length}</b> in-page</span>
              {broken.length > 0 && (
                <span className="is-bad"><b>{broken.length}</b> broken</span>
              )}
            </div>
            {!shownPointers.length && (
              <div className="panel-empty small">
                <i className="bi bi-link-45deg"></i>
                <div>Нет якорей и ссылок на этой странице</div>
              </div>
            )}
            <div className="outline-list">
              {shownPointers.map((p, i) => (
                <div key={`${p.target}-${p.id}-${i}`} className={`pointer-row ${p.status === 'missing' ? 'is-bad' : ''}`}>
                  <button className="pointer-main" onClick={() => jump(p.target)} title="Выбрать элемент на сцене">
                    <i className={`bi ${KIND_ICON[p.status === 'missing' ? 'missing' : p.kind]}`}></i>
                    <span className="pointer-label">{p.label}</span>
                    <code className="pointer-id">{p.id || '(пусто)'}</code>
                  </button>
                  {p.kind === 'page' && p.status === 'ok' && (
                    <button
                      className="btn-mini pointer-go"
                      title="Открыть эту страницу"
                      onClick={() => {
                        const target = project.pages.find((pg) => Sluggish(pg.slug) === Sluggish(p.slug));
                        if (target) setActivePage(target.id);
                        else toast(`No page named ${p.slug}`, 'info');
                      }}
                    ><i className="bi bi-arrow-right"></i></button>
                  )}
                  {p.kind === 'anchor' && (
                    <button
                      className="btn-mini pointer-go"
                      title="Скопировать #якорь"
                      onClick={() => {
                        const url = `#${p.label}`;
                        navigator.clipboard?.writeText(url).then(
                          () => toast(`Copied ${url}`),
                          () => toast('Clipboard unavailable', 'error'),
                        );
                      }}
                    ><i className="bi bi-clipboard"></i></button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
