// Floating UI: context menus, dialogs, toasts and the preview modal.
import { useState, useEffect, useRef, useMemo } from 'react';
import {
  useStore, closeContextMenu, closeDialog, setUi, toast, commit,
  openDialog, updateNode, treeRoot, setActivePage,
} from '../store.js';
import { findNode, serializeNode, uid } from '../model.js';
import { TEMPLATES } from '../data/templates.js';
import { applyTemplate } from '../toolbar/TopBar.jsx';
import { buildDocument } from '../render.js';
import { exportDesign, saveProjectFile, openAllPages, exportEpub } from '../export.js';
import { FIELD_TYPES, makeCollection, makeItem, mdToHtml } from '../cms.js';
import { addImageByUrl } from '../panels/media.js';
import { VIEWPORTS, THEMES } from '../data/styleData.js';
import { THEME_CSS } from '../data/themeCss.js';
import { thumbnailDocument } from './templateThumb.js';

/* ------------------------------------------------------------------ context menu */

export function ContextMenu() {
  const st = useStore();
  const menu = st.ui.contextMenu;
  const ref = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => closeContextMenu();
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', close);
    };
  }, [menu]);

  if (!menu) return null;

  // keep on screen
  let x = menu.x;
  let y = menu.y;
  requestAnimationFrame(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) el.style.left = `${Math.max(8, window.innerWidth - r.width - 8)}px`;
    if (r.bottom > window.innerHeight - 8) el.style.top = `${Math.max(8, window.innerHeight - r.height - 8)}px`;
  });

  return (
    <div className="ctx-menu" ref={ref} style={{ left: x, top: y }} onMouseDown={(e) => e.stopPropagation()}>
      {menu.items.map((it, i) =>
        it.sep ? <div key={i} className="ctx-sep"></div> : (
          <button
            key={i}
            className={`ctx-item ${it.danger ? 'is-danger' : ''} ${it.disabled ? 'is-disabled' : ''}`}
            disabled={it.disabled}
            onClick={() => { closeContextMenu(); it.onClick && it.onClick(); }}
          >
            {it.icon && <i className={`bi ${it.icon}`}></i>}
            <span>{it.label}</span>
            {it.shortcut && <span className="ctx-shortcut">{it.shortcut}</span>}
          </button>
        )
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ toasts */

export function Toasts() {
  const st = useStore();
  return (
    <div className="toasts">
      {st.ui.toasts.map((t) => (
        <div key={t.id} className={`toast-item toast-${t.type}`}>
          <i className={`bi ${t.type === 'error' ? 'bi-exclamation-circle' : t.type === 'success' ? 'bi-check-circle' : 'bi-info-circle'}`}></i>
          {t.message}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ modal shell */

function Modal({ title, children, onClose, width, footer }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-box" style={width ? { width } : undefined} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span>{title}</span>
          <button className="modal-x" onClick={onClose}><i className="bi bi-x-lg"></i></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ dialogs */

export function Dialogs() {
  const st = useStore();
  const d = st.ui.dialog;
  if (!d) return null;
  const close = closeDialog;
  const props = d.props || {};

  switch (d.type) {
    case 'templates': return <TemplatesDialog onClose={close} />;
    case 'export': return <ExportDialog onClose={close} />;
    case 'prompt': return <PromptDialog {...props} onClose={close} />;
    case 'confirm': return <ConfirmDialog {...props} onClose={close} />;
    case 'renamePage': return <RenamePageDialog pageId={props.pageId} onClose={close} />;
    case 'renameLabel': return <RenameLabelDialog id={props.id} onClose={close} />;
    case 'pageSettings': return <PageSettingsDialog pageId={props.pageId} onClose={close} />;
    case 'addToLibrary': return <AddToLibraryDialog id={props.id} onClose={close} />;
    case 'shortcuts': return <ShortcutsDialog onClose={close} />;
    case 'releaseNotes': return <ReleaseNotesDialog onClose={close} />;
    case 'about': return <AboutDialog onClose={close} />;
    case 'cms': return <CmsDialog collectionId={props.collectionId} onClose={close} />;
    case 'addImage': return <AddImageDialog onClose={close} />;
    case 'pickImage': return <PickImageDialog targetId={props.targetId} onClose={close} />;
    case 'settings': return <SettingsDialog onClose={close} />;
    case 'cssFileSettings': return <CssFileSettingsDialog fileId={props.fileId} onClose={close} />;
    default: return null;
  }
}

function CssFileSettingsDialog({ fileId, onClose }) {
  const st = useStore();
  const file = (st.project?.cssFiles || []).find((f) => f.id === fileId);
  const [name, setName] = useState(file?.name || '');
  const [type, setType] = useState(file?.type || 'local');
  const [href, setHref] = useState(file?.href || '');
  const [allPages, setAllPages] = useState(!Array.isArray(file?.pages));
  const [pages, setPages] = useState(Array.isArray(file?.pages) ? [...file.pages] : []);
  if (!file) return null;

  const togglePage = (id) => setPages((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const ok = () => {
    commit('Stylesheet settings', (d) => {
      const f = (d.cssFiles || []).find((x) => x.id === fileId);
      if (!f) return false;
      if (name.trim()) f.name = name.trim();
      f.type = type;
      if (type === 'external') { f.href = href.trim(); f.content = f.content || ''; }
      else delete f.href;
      f.pages = allPages ? 'all' : (pages.length ? pages : 'all');
      return true;
    });
    onClose();
  };

  return (
    <Modal title="Stylesheet settings" onClose={onClose} width={460}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={ok}>Save</button></>}>
      <label className="form-label">File name</label>
      <input className="form-control mb-3" value={name} onChange={(e) => setName(e.target.value)} />
      <label className="form-label">Type</label>
      <div className="mb-3 d-flex gap-3">
        <label className="check-row"><input type="radio" checked={type === 'local'} onChange={() => setType('local')} /><span>Local file</span></label>
        <label className="check-row"><input type="radio" checked={type === 'external'} onChange={() => setType('external')} /><span>External URL</span></label>
      </div>
      {type === 'external' && (
        <>
          <label className="form-label">Stylesheet URL</label>
          <input className="form-control mb-3" placeholder="https://cdn.example.com/lib.css" value={href}
            onChange={(e) => setHref(e.target.value)} />
        </>
      )}
      <label className="form-label">Applies to</label>
      <div className="mb-2 d-flex gap-3">
        <label className="check-row"><input type="radio" checked={allPages} onChange={() => setAllPages(true)} /><span>All pages</span></label>
        <label className="check-row"><input type="radio" checked={!allPages} onChange={() => setAllPages(false)} /><span>Selected pages</span></label>
      </div>
      {!allPages && (
        <div className="design-list" style={{ maxHeight: 160, overflow: 'auto' }}>
          {st.project.pages.map((p) => (
            <label key={p.id} className="check-row">
              <input type="checkbox" checked={pages.includes(p.id)} onChange={() => togglePage(p.id)} />
              <span>{p.name} <span className="small text-secondary">{p.slug}</span></span>
            </label>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** A real, scaled-down render of the design's home page. */
function TemplateThumb({ tpl, page }) {
  const srcDoc = useMemo(
    () => thumbnailDocument(tpl, page, THEME_CSS[tpl.theme] || THEME_CSS.bootstrap || ''),
    [tpl, page]
  );
  return (
    <div className="tpl-thumb">
      <iframe
        title={`${tpl.name} preview`}
        className="tpl-thumb-frame"
        srcDoc={srcDoc}
        sandbox=""
        loading="lazy"
        tabIndex={-1}
        aria-hidden="true"
      />
      <div className="tpl-thumb-swatches">
        {(THEMES.find((t) => t.key === tpl.theme)?.swatch || []).slice(0, 3).map((c, i) => (
          <span key={`${c}-${i}`} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}

function TemplatesDialog({ onClose }) {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(null);   // template being configured
  const [chosen, setChosen] = useState(null);   // Set of slugs
  const cats = ['All', ...Array.from(new Set(TEMPLATES.map((t) => t.category)))];
  const list = TEMPLATES.filter((t) =>
    (cat === 'All' || t.category === cat) &&
    (t.name.toLowerCase().includes(q.toLowerCase()) || t.description.toLowerCase().includes(q.toLowerCase()))
  );

  const choose = (t) => {
    setPicked(t);
    setChosen(new Set(t.pages.map((p) => p.slug)));
  };

  const homeSlug = picked ? (picked.pages.find((p) => p.slug === 'index.html') || picked.pages[0]).slug : 'index.html';
  const togglePage = (slug) => {
    if (slug === homeSlug) return;
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug); else next.add(slug);
      return next;
    });
  };
  const allOn = picked ? picked.pages.every((p) => chosen.has(p.slug)) : false;
  const count = picked ? picked.pages.filter((p) => chosen.has(p.slug)).length : 0;

  const create = () => {
    const slugs = picked.pages.filter((p) => chosen.has(p.slug)).map((p) => p.slug);
    onClose();
    applyTemplate(picked, slugs);
  };

  if (picked) {
    return (
      <Modal title={`${picked.name} — pages`} onClose={onClose} width={720}>
        <div className="pages-pick">
          <div className="pages-pick-preview">
            <TemplateThumb tpl={picked} page={picked.pages[0]} />
            <div className="pages-pick-meta">
              <div className="pages-pick-cat">{picked.category}</div>
              <div className="pages-pick-desc">{picked.description}</div>
              <div className="pages-pick-facts">
                <span><i className="bi bi-file-earmark-text"></i> {picked.pages.length} pages</span>
                <span><i className="bi bi-palette"></i> {THEMES.find((t) => t.key === picked.theme)?.name || picked.theme}</span>
                {picked.font ? <span><i className="bi bi-fonts"></i> {picked.font}</span> : null}
              </div>
            </div>
          </div>
          <div className="pages-pick-side">
            <div className="pages-pick-toolbar">
              <span className="pages-pick-count">{count} of {picked.pages.length} pages</span>
              <button className="btn-mini" onClick={() => setChosen(new Set(picked.pages.map((p) => p.slug)))}>{allOn ? 'All selected' : 'Select all'}</button>
              <button className="btn-mini" onClick={() => setChosen(new Set([homeSlug]))}>Home only</button>
            </div>
            <div className="pages-pick-list">
              {picked.pages.map((p, i) => {
                const isHome = p.slug === homeSlug;
                const on = chosen.has(p.slug);
                return (
                  <label key={p.slug} className={`pages-pick-row ${on ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={on} disabled={isHome} onChange={() => togglePage(p.slug)} />
                    <span className="pages-pick-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="pages-pick-main">
                      <span className="pages-pick-name">
                        {p.name}
                        {isHome && <span className="pages-pick-badge">Home · always</span>}
                      </span>
                      <span className="pages-pick-slug">{p.slug}</span>
                    </span>
                    <i className={`bi ${on ? 'bi-check2-circle' : 'bi-circle'} pages-pick-check`}></i>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
        <div className="pages-pick-actions">
          <button className="btn-mini" onClick={() => setPicked(null)}><i className="bi bi-arrow-left"></i> Back</button>
          <button className="btn btn-primary btn-sm" onClick={create} disabled={!count}>
            <i className="bi bi-file-earmark-plus"></i> Create site ({count} page{count === 1 ? '' : 's'})
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="New Design" onClose={onClose} width={860}>
      <div className="tpl-toolbar">
        <div className="tpl-cats">
          {cats.map((c) => (
            <button key={c} className={cat === c ? 'is-active' : ''} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <input className="form-control form-control-sm" placeholder="Filter templates…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="tpl-grid">
        {list.map((t) => (
          <button key={t.key} className="tpl-card" onClick={() => choose(t)}>
            <TemplateThumb tpl={t} page={t.pages[0]} />
            <div className="tpl-name">{t.name}</div>
            <div className="tpl-desc">{t.description}</div>
            <div className="tpl-pages">{t.pages.length} pages</div>
          </button>
        ))}
        {!list.length && <div className="panel-empty">No templates match</div>}
      </div>
    </Modal>
  );
}

function ExportDialog({ onClose }) {
  const [cdn, setCdn] = useState(false);
  const [minify, setMinify] = useState(false);
  const [pageOnly, setPageOnly] = useState(false);
  const [seo, setSeo] = useState(true);
  const [sitemap, setSitemap] = useState(false);
  const [assets, setAssets] = useState('single');   // single | split
  const [withImages, setWithImages] = useState(true);
  const st = useStore();
  const isBook = st.project.format === 'epub';
  const siteUrl = (st.project.settings?.websiteUrl || '').replace(/\/+$/, '');
  const setSiteUrl = (v) => commit('Settings', (d) => {
    d.settings = d.settings || {};
    d.settings.websiteUrl = v;
  }, { coalesce: 'site-url' });
  return (
    <Modal
      title="Export website"
      onClose={onClose}
      width={520}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => {
            onClose();
            exportDesign({ cdn, minify, seo, sitemap, assets, images: withImages, onlyPageId: pageOnly ? st.project.activePageId : null });
          }}>
            <i className="bi bi-download"></i> {pageOnly ? 'Export HTML' : `Export ${st.project.pages.length} pages (.zip)`}
          </button>
        </>
      }
    >
      <p className="small text-secondary mb-3">
        {pageOnly
          ? 'The active page is written as one self-contained HTML file with your theme, styles and scripts.'
          : `${st.project.pages.length} pages are written into one .zip — index.html, about.html, … — each with your theme, styles and scripts inlined.`}
      </p>
      <div className="export-choice">
        <div className="form-label small text-secondary">Archive layout</div>
        <label className={`export-opt ${assets === 'single' ? 'is-on' : ''}`}>
          <input type="radio" name="assets" checked={assets === 'single'} onChange={() => setAssets('single')} />
          <span><b>One self-contained file per page</b>
            <div className="small text-secondary">CSS, icons and images are inlined — works from any folder</div></span>
        </label>
        <label className={`export-opt ${assets === 'split' ? 'is-on' : ''}`}>
          <input type="radio" name="assets" checked={assets === 'split'} onChange={() => setAssets('split')} />
          <span><b>Separate HTML, CSS, JS and images</b>
            <div className="small text-secondary">pages/ · assets/css/ · assets/js/ · assets/images/ — clean for editing or versioning</div></span>
        </label>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={withImages} onChange={(e) => setWithImages(e.target.checked)} />
        <span><b>Include images from the media library</b><div className="small text-secondary">copied into assets/images/ (or inlined)</div></span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={cdn} onChange={(e) => setCdn(e.target.checked)} />
        <span><b>Use CDN for libraries</b><div className="small text-secondary">Bootstrap &amp; icons load from jsDelivr instead of being inlined</div></span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={minify} onChange={(e) => setMinify(e.target.checked)} />
        <span><b>Minify HTML</b><div className="small text-secondary">Remove extra whitespace from the output</div></span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={pageOnly} onChange={(e) => setPageOnly(e.target.checked)} />
        <span><b>Active page only</b><div className="small text-secondary">Otherwise every page is exported, packed into a .zip</div></span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={seo} onChange={(e) => setSeo(e.target.checked)} />
        <span><b>SEO meta tags</b><div className="small text-secondary">Open Graph &amp; Twitter card tags in the page head</div></span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={sitemap} onChange={(e) => setSitemap(e.target.checked)} />
        <span><b>Generate sitemap.xml</b><div className="small text-secondary">Downloads a sitemap for every page alongside the HTML</div></span>
      </label>
      {sitemap && (
        <div className="mb-2">
          <label className="form-label small text-secondary">Website URL (for sitemap &amp; og:url)</label>
          <input className="form-control form-control-sm" placeholder="https://mysite.com"
            value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} />
        </div>
      )}
      <div className="export-alt">
        {isBook && (
          <button className="btn-ghost w-100 mb-2" onClick={() => { onClose(); exportEpub(); }}>
            <i className="bi bi-book"></i> Export book (.epub)
          </button>
        )}
        <button className="btn-ghost w-100 mb-2" onClick={() => { onClose(); openAllPages(); }}>
          <i className="bi bi-window-stack"></i> Open every page in new tabs
        </button>
        <button className="btn-ghost w-100" onClick={() => { onClose(); saveProjectFile(); }}>
          <i className="bi bi-save"></i> Save project file (.rbsx) instead
        </button>
      </div>
    </Modal>
  );
}

/**
 * One-field prompt. Two calling conventions are in use across the app:
 *   { label, onOk }                       — internal dialogs
 *   { message, confirmLabel, onConfirm }  — the panel side (Outline, Index)
 * Both work, so a prompt always has a caption, a value and a named button.
 */
function PromptDialog({ title, label, message, value = '', placeholder, confirmLabel, onOk, onConfirm, onClose }) {
  const [val, setVal] = useState(value ?? '');
  const ok = () => {
    onClose();
    if (onOk) onOk(val);
    if (onConfirm) onConfirm(val);
  };
  const caption = label || message || '';
  return (
    <Modal title={title} onClose={onClose} width={440}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Отмена</button>
        <button className="btn-primary" onClick={ok}>{confirmLabel || 'OK'}</button>
      </>}>
      {caption && <label className="form-label">{caption}</label>}
      <input
        className="form-control"
        autoFocus
        value={val}
        placeholder={placeholder || ''}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') ok();
          if (e.key === 'Escape') onClose();
        }}
      />
    </Modal>
  );
}

function ConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose} width={440}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-danger" onClick={() => { onClose(); onConfirm && onConfirm(); }}>{confirmLabel}</button></>}>
      <p className="mb-0">{message}</p>
    </Modal>
  );
}

function RenamePageDialog({ pageId, onClose }) {
  const st = useStore();
  const page = st.project.pages.find((p) => p.id === pageId);
  const [name, setName] = useState(page?.name || '');
  if (!page) return null;
  const ok = () => {
    commit('Rename page', (d) => {
      const p = d.pages.find((x) => x.id === pageId);
      if (p && name.trim()) p.name = name.trim();
      return true;
    });
    onClose();
  };
  return (
    <Modal title="Rename page" onClose={onClose} width={420}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={ok}>Rename</button></>}>
      <label className="form-label">Page name</label>
      <input className="form-control" autoFocus value={name} onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && ok()} />
    </Modal>
  );
}

function RenameLabelDialog({ id, onClose }) {
  const root = treeRoot();
  const node = root ? findNode(root, id) : null;
  const [name, setName] = useState(node?.label || '');
  if (!node) return null;
  const ok = () => {
    updateNode(id, (n) => { n.label = name.trim(); }, { label: 'Rename label' });
    onClose();
  };
  return (
    <Modal title="Rename label" onClose={onClose} width={420}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={ok}>Rename</button></>}>
      <p className="small text-secondary">Labels show up in the Overview panel instead of the auto-generated tag name.</p>
      <input className="form-control" autoFocus value={name} placeholder="e.g. Hero section" onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && ok()} />
    </Modal>
  );
}

function PageSettingsDialog({ pageId, onClose }) {
  const st = useStore();
  const page = st.project.pages.find((p) => p.id === pageId);
  const collections = st.project.cms?.collections || [];
  const [form, setForm] = useState({
    title: page?.title || '',
    description: page?.description || '',
    slug: page?.slug || '',
    coll: page?.cmsContext?.collection || '',
    item: page?.cmsContext?.item || '',
  });
  if (!page) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const ok = () => {
    commit('Page settings', (d) => {
      const p = d.pages.find((x) => x.id === pageId);
      if (!p) return false;
      p.title = form.title;
      p.description = form.description;
      const slug = form.slug.trim().replace(/[^\w.\-]/g, '-');
      if (slug && !d.pages.some((x) => x.id !== pageId && x.slug === slug)) p.slug = slug.endsWith('.html') ? slug : `${slug}.html`;
      if (form.coll && form.item) p.cmsContext = { collection: form.coll, item: form.item };
      else delete p.cmsContext;
      return true;
    });
    onClose();
  };
  const items = collections.find((c) => c.id === form.coll)?.items || [];
  return (
    <Modal title="Page settings" onClose={onClose} width={520}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={ok}>Save</button></>}>
      <label className="form-label">File name (slug)</label>
      <input className="form-control mb-3" value={form.slug} onChange={set('slug')} placeholder="about.html" />
      <label className="form-label">Browser title</label>
      <input className="form-control mb-3" value={form.title} onChange={set('title')} placeholder="About — My Site" />
      <label className="form-label">Meta description</label>
      <textarea className="form-control mb-3" rows={3} value={form.description} onChange={set('description')} />
      {collections.length > 0 && (
        <>
          <label className="form-label">CMS content source (for bound elements outside loops)</label>
          <div className="d-flex gap-2">
            <select className="form-select" value={form.coll} onChange={(e) => setForm((f) => ({ ...f, coll: e.target.value, item: '' }))}>
              <option value="">— none —</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="form-select" value={form.item} onChange={set('item')} disabled={!form.coll}>
              <option value="">— item —</option>
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  {String(it.values[collections.find((c) => c.id === form.coll)?.fields[0]?.key] || it.id).slice(0, 40)}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
    </Modal>
  );
}

function AddToLibraryDialog({ id, onClose }) {
  const [name, setName] = useState('');
  const ok = () => {
    const root = treeRoot();
    const node = root ? findNode(root, id) : null;
    if (!node || !name.trim()) { onClose(); return; }
    const html = serializeNode(node, { mode: 'model', pretty: true });
    import('../store.js').then((s) => s.updateLibrary((lib) => {
      lib.custom.push({ id: uid('c'), name: name.trim(), html });
    }));
    toast(`“${name.trim()}” added to library`, 'success');
    onClose();
  };
  return (
    <Modal title="Add to Library" onClose={onClose} width={440}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={ok}>Add</button></>}>
      <p className="small text-secondary">Save this element as a reusable User component. It will appear in the Components panel under “User”.</p>
      <label className="form-label">Component name</label>
      <input className="form-control" autoFocus value={name} placeholder="My header" onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && ok()} />
    </Modal>
  );
}

function ShortcutsDialog({ onClose }) {
  const rows = [
    ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / Redo'],
    ['Ctrl+C / Ctrl+X / Ctrl+V', 'Copy / Cut / Paste'],
    ['Ctrl+D', 'Duplicate selection'],
    ['Delete', 'Delete selection'],
    ['Ctrl+S', 'Save project file'],
    ['Ctrl+E', 'Export HTML'],
    ['Ctrl+P', 'Preview'],
    ['Ctrl+N', 'New design'],
    ['Escape', 'Deselect / cancel inline edit'],
    ['Double-click text', 'Edit text inline'],
    ['Enter (while editing)', 'Commit text edit'],
    ['Ctrl+Enter (in code)', 'Apply code changes'],
    ['Alt+click a link', 'Open the linked page'],
    ['Ctrl+Click / Shift+Click', 'Multi-select elements'],
  ];
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose} width={480}>
      <table className="shortcut-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}

function AboutDialog({ onClose }) {
  return (
    <Modal title="About" onClose={onClose} width={440}>
      <div className="about-box">
        <div className="brand-logo about-logo">R</div>
        <h4 className="mb-1">Reslex Studio</h4>
        <div className="text-secondary small mb-3">Visual builder for Bootstrap 5 websites — an analog of Bootstrap Studio, runs locally in your browser.</div>
        <ul className="small text-secondary ps-3 mb-0">
          <li>Drag &amp; drop stage with live Bootstrap rendering</li>
          <li>Component &amp; block library, layers, pages, themes</li>
          <li>Visual style editor with responsive breakpoints</li>
          <li>Built-in CMS with loops and content binding</li>
          <li>HTML / CSS / JS editors and one-click export</li>
          <li>55 multi-page designs, smart guides, works offline</li>
        </ul>
      </div>
    </Modal>
  );
}

function ReleaseNotesDialog({ onClose }) {
  const notes = [
    ['1.0.0', 'Desktop release — runs locally from a folder, no account, works offline', [
      'Smart guides while dragging elements and blocks',
      '55 multi-page designs with a page picker and working menus',
      'Alt+click a menu link to switch pages in the editor; preview follows links',
    ]],
    ['0.9.0', 'Starter catalog and content tooling', [
      '55 designs across 12 categories, 28 themes, 57 Google Fonts',
      'CMS collections with loops and field binding',
      'Linked components, CSS files per page, find & replace, multi-select',
    ]],
  ];
  return (
    <Modal title="Release notes" onClose={onClose} width={520}>
      {notes.map(([version, title, items]) => (
        <div key={version} className="release-block">
          <div className="release-head">
            <span className="release-version">v{version}</span>
            <span className="release-title">{title}</span>
          </div>
          <ul className="small text-secondary ps-3 mb-4">
            {items.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      ))}
      <div className="small text-secondary">
        Runs from a local folder — see README.txt in the release for launch and backup notes.
      </div>
    </Modal>
  );
}

function SettingsDialog({ onClose }) {
  const st = useStore();
  return (
    <Modal title="Settings" onClose={onClose} width={460}
      footer={<button className="btn-primary" onClick={onClose}>Done</button>}>
      <label className="form-label">Website URL (used for meta tags on export)</label>
      <input className="form-control mb-3" defaultValue={st.project.settings?.websiteUrl || ''}
        onBlur={(e) => commit('Settings', (d) => { d.settings = d.settings || {}; d.settings.websiteUrl = e.target.value; })} />
      <div className="small text-secondary">Projects autosave to your browser storage every few seconds.</div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ image dialogs */

function AddImageDialog({ onClose }) {
  const [url, setUrl] = useState('');
  const fileRef = useRef(null);
  const submit = () => {
    if (url.trim()) addImageByUrl(url.trim());
    onClose();
  };
  return (
    <Modal title="Add image" onClose={onClose} width={460}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit}>Add</button></>}>
      <label className="form-label">Image URL</label>
      <input className="form-control mb-3" autoFocus value={url} placeholder="https://…/photo.jpg"
        onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      <button className="btn-ghost w-100" onClick={() => fileRef.current?.click()}>
        <i className="bi bi-upload"></i> or upload from your computer
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        if (f) {
          const { addImageFile, registerImage } = await import('../panels/media.js');
          try {
            const img = await addImageFile(f);
            registerImage(img);
            toast(`Added ${img.name}`);
          } catch { toast('Upload failed', 'error'); }
        }
        onClose();
      }} />
    </Modal>
  );
}

function PickImageDialog({ targetId, onClose }) {
  const st = useStore();
  const images = st.project.images || [];
  const [url, setUrl] = useState('');
  const pick = (src) => {
    updateNode(targetId, (n) => { n.attrs.src = src; }, { label: 'Set image' });
    onClose();
  };
  return (
    <Modal title="Choose image" onClose={onClose} width={560}>
      {images.length > 0 && (
        <div className="pick-grid mb-3">
          {images.map((img) => (
            <button key={img.id} className="pick-item" onClick={() => pick(img.src)} title={img.name}>
              <img src={img.src} alt={img.name} />
            </button>
          ))}
        </div>
      )}
      <div className="input-group">
        <input className="form-control" placeholder="Paste image URL…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn btn-primary" disabled={!url.trim()} onClick={() => pick(url.trim())}>Use</button>
      </div>
      <div className="small text-secondary mt-2">Tip: drop image files onto the stage to add and insert them.</div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ CMS dialog */

function CmsDialog({ collectionId, onClose }) {
  const st = useStore();
  const collections = st.project.cms?.collections || [];
  const [activeId, setActiveId] = useState(collectionId || collections[0]?.id || null);
  const active = collections.find((c) => c.id === activeId) || null;

  const addCollection = () => {
    const col = makeCollection(`Collection ${collections.length + 1}`);
    commit('Add collection', (d) => {
      d.cms = d.cms || { collections: [] };
      d.cms.collections.push(col);
      return true;
    });
    setActiveId(col.id);
  };

  const removeCollection = (id) => {
    openDialog('confirm', {
      title: 'Delete collection',
      message: 'Items and bindings to this collection will stop working. Continue?',
      confirmLabel: 'Delete',
      onConfirm: () => {
        commit('Delete collection', (d) => {
          d.cms.collections = d.cms.collections.filter((c) => c.id !== id);
          return true;
        });
        setActiveId(null);
      },
    });
  };

  return (
    <Modal title="CMS — Collections" onClose={onClose} width={760}
      footer={<button className="btn-primary" onClick={onClose}>Done</button>}>
      <div className="cms-layout">
        <div className="cms-side">
          {collections.map((c) => (
            <div key={c.id} className={`cms-coll ${activeId === c.id ? 'is-active' : ''}`} onClick={() => setActiveId(c.id)}>
              <i className="bi bi-database"></i>
              <span>{c.name}</span>
              <small>{c.items.length}</small>
            </div>
          ))}
          <button className="design-add" onClick={addCollection}><i className="bi bi-plus-lg"></i> Collection</button>
        </div>
        <div className="cms-main">
          {!active && (
            <div className="panel-empty">
              <i className="bi bi-database"></i>
              <div>Create a collection to manage structured content</div>
              <button className="btn-primary mt-2" onClick={addCollection}>New collection</button>
            </div>
          )}
          {active && <CollectionEditor coll={active} onRemove={() => removeCollection(active.id)} />}
        </div>
      </div>
    </Modal>
  );
}

function CollectionEditor({ coll, onRemove }) {
  const [itemName, setItemName] = useState('');
  const upd = (recipe, label) => commit(label, (d) => {
    const c = d.cms.collections.find((x) => x.id === coll.id);
    if (!c) return false;
    recipe(c);
    return true;
  });

  const addField = () => {
    const n = coll.fields.length + 1;
    upd((c) => c.fields.push({ key: `field${n}`, name: `Field ${n}`, type: 'text' }), 'Add field');
  };

  const addItem = () => {
    const item = makeItem(coll, itemName ? { [coll.fields[0]?.key || 'name']: itemName } : {});
    setItemName('');
    upd((c) => c.items.push(item), 'Add item');
  };

  return (
    <div className="cms-editor">
      <div className="cms-head">
        <input
          className="form-control form-control-sm cms-name"
          value={coll.name}
          onChange={(e) => upd((c) => { c.name = e.target.value; }, 'Rename collection')}
        />
        <button className="btn-mini btn-danger-ghost" onClick={onRemove}><i className="bi bi-trash"></i> Delete</button>
      </div>

      <div className="cms-block">
        <div className="cms-block-title">
          Fields
          <button className="btn-mini" onClick={addField}><i className="bi bi-plus-lg"></i> Field</button>
        </div>
        <div className="cms-fields">
          {coll.fields.map((f, i) => (
            <div key={i} className="cms-field">
              <input className="form-control form-control-sm" value={f.name}
                onChange={(e) => upd((c) => { c.fields[i].name = e.target.value; }, 'Edit field')} />
              <input className="form-control form-control-sm" value={f.key} title="Field key (used for binding)"
                onChange={(e) => {
                  const k = e.target.value.replace(/[^\w]/g, '');
                  upd((c) => {
                    const old = c.fields[i].key;
                    c.fields[i].key = k;
                    c.items.forEach((it) => { if (it.values[old] !== undefined) { it.values[k] = it.values[old]; delete it.values[old]; } });
                  }, 'Edit field key');
                }} />
              <select className="form-select form-select-sm" value={f.type}
                onChange={(e) => upd((c) => { c.fields[i].type = e.target.value; }, 'Edit field type')}>
                {FIELD_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
              <button className="attr-del" onClick={() => upd((c) => { c.fields.splice(i, 1); }, 'Remove field')}><i className="bi bi-x"></i></button>
            </div>
          ))}
          {!coll.fields.length && <div className="small text-secondary">No fields yet.</div>}
        </div>
      </div>

      <div className="cms-block">
        <div className="cms-block-title">
          Items <span className="text-secondary">({coll.items.length})</span>
        </div>
        <div className="cms-add-item">
          <input className="form-control form-control-sm" placeholder={`New ${coll.fields[0]?.name || 'item'}…`}
            value={itemName} onChange={(e) => setItemName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addItem()} />
          <button className="btn-mini" onClick={addItem}><i className="bi bi-plus-lg"></i> Add</button>
        </div>
        <div className="cms-items">
          {coll.items.map((item) => (
            <details key={item.id} className="cms-item">
              <summary>
                <i className="bi bi-chevron-right"></i>
                {String(item.values[coll.fields[0]?.key] || item.id).slice(0, 60)}
                <button className="attr-del" onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  upd((c) => { c.items = c.items.filter((x) => x.id !== item.id); }, 'Delete item');
                }}><i className="bi bi-trash"></i></button>
              </summary>
              <div className="cms-item-body">
                {coll.fields.map((f) => (
                  <div key={f.key} className="cms-item-field">
                    <label>{f.name}</label>
                    {f.type === 'markdown' || f.type === 'richtext' ? (
                      <textarea className="form-control form-control-sm" rows={f.type === 'markdown' ? 6 : 3}
                        value={item.values[f.key] || ''}
                        onChange={(e) => upd((c) => {
                          const it = c.items.find((x) => x.id === item.id);
                          it.values[f.key] = e.target.value;
                        }, 'Edit item', `item-${item.id}-${f.key}`)} />
                    ) : f.type === 'image' || f.type === 'url' ? (
                      <div className="input-group input-group-sm">
                        <input className="form-control" value={item.values[f.key] || ''}
                          onChange={(e) => upd((c) => {
                            const it = c.items.find((x) => x.id === item.id);
                            it.values[f.key] = e.target.value;
                          }, 'Edit item', `item-${item.id}-${f.key}`)} />
                        {f.type === 'image' && String(item.values[f.key] || '').length > 0 && (
                          <img className="cms-thumb" src={item.values[f.key]} alt="" />
                        )}
                      </div>
                    ) : (
                      <input className="form-control form-control-sm" type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text'}
                        value={item.values[f.key] || ''}
                        onChange={(e) => upd((c) => {
                          const it = c.items.find((x) => x.id === item.id);
                          it.values[f.key] = e.target.value;
                        }, 'Edit item', `item-${item.id}-${f.key}`)} />
                    )}
                    {f.type === 'markdown' && item.values[f.key] && (
                      <div className="cms-md-preview" dangerouslySetInnerHTML={{ __html: mdToHtml(item.values[f.key]) }} />
                    )}
                  </div>
                ))}
              </div>
            </details>
          ))}
          {!coll.items.length && <div className="small text-secondary">No items yet — add the first one above.</div>}
        </div>
      </div>

      <div className="cms-help small text-secondary">
        <i className="bi bi-info-circle"></i> Drag a <b>CMS Loop</b> from Components → CMS onto the stage, pick this collection,
        then bind child elements to fields in Options → CMS Binding.
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ preview */

export function PreviewModal() {
  const st = useStore();
  const [mode, setMode] = useState('stage');  // 'stage' = as in the editor, or a device width
  const [html, setHtml] = useState(null);
  const [fit, setFit] = useState(1);          // scale when the frame is wider than the screen
  const iframeRef = useRef(null);
  const stageRef = useRef(null);

  const page = st.project
    ? st.project.pages.find((p) => p.id === st.project.activePageId) || st.project.pages[0]
    : null;
  const docVersion = st.docVersion;
  const open = st.ui.previewOpen;
  const stageWidth = st.ui.stageWidth || 0;

  // build a self-contained document (inline CSS — no network needed)
  useEffect(() => {
    if (!open || !st.project || !page) return;
    let alive = true;
    setHtml(null);
    (async () => {
      const { inlineAssets } = await import('../render.js');
      const inline = await inlineAssets(st.project);
      if (!alive) return;
      setHtml(buildDocument(page, st.project, { inline }));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, docVersion, page?.id]);

  // the preview should reproduce what the editor shows: same viewport by default
  const width = mode === 'stage' ? null : mode;
  const targetWidth = width || stageWidth || 0;

  // shrink the page (never stretch) so a wide viewport still fits on screen
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const box = stageRef.current;
      if (!box || !targetWidth) { setFit(1); return; }
      const avail = box.clientWidth - 32;
      setFit(Math.min(1, avail / targetWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, [open, targetWidth]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setUi({ previewOpen: false });
      // same shortcuts as the editor: Ctrl/Cmd +/-/0
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setMode(Math.min(1920, Math.round((targetWidth || 1200) / 50) * 50 + 50));
      }
      if (e.key === '-') {
        e.preventDefault();
        setMode(Math.max(320, Math.round((targetWidth || 1200) / 50) * 50 - 50));
      }
      if (e.key === '0') { e.preventDefault(); setMode('stage'); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, targetWidth]);

  // follow links between pages inside the preview
  useEffect(() => {
    if (!open) return;
    const onMessage = (e) => {
      const data = e.data;
      if (!data || data.type !== 'bss:navigate' || typeof data.slug !== 'string') return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      const target = st.project?.pages.find((p) => p.slug === data.slug);
      if (target) setActivePage(target.id);
      else toast(`No page named ${data.slug} in this design`, 'info');
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, st.project?.pages]);

  if (!open || !st.project || !page) return null;

  const activeName = VIEWPORTS.find((v) => v.width === width)?.name || (mode === 'stage' ? 'Editor stage' : 'Custom');
  const widthLabel = targetWidth ? `${targetWidth}px` : 'Full width';

  return (
    <div className="preview-backdrop">
      <div className="preview-bar">
        <div className="preview-title"><i className="bi bi-play-fill"></i> Preview — {page.name}</div>
        <div className="vp-switch" title="Viewport width">
          <button
            className={mode === 'stage' ? 'is-active' : ''}
            onClick={() => setMode('stage')}
            title={`Same width as the editor (${stageWidth || 1200}px)`}
          ><i className="bi bi-columns-gap"></i></button>
          {VIEWPORTS.filter((v) => v.width).map((v) => (
            <button
              key={v.name}
              className={mode === v.width ? 'is-active' : ''}
              onClick={() => setMode(v.width)}
              title={`${v.name} — ${v.width}px`}
            ><i className={`bi ${v.icon}`}></i></button>
          ))}
        </div>
        <div className="preview-zoom">
          <span className="preview-size">{widthLabel} · {activeName}</span>
          {fit < 1 ? <span className="preview-fit">{Math.round(fit * 100)}%</span> : null}
        </div>
        <div className="preview-actions">
          <button className="btn-mini" onClick={() => {
            const blob = new Blob([html], { type: 'text/html' });
            window.open(URL.createObjectURL(blob), '_blank', 'noopener');
          }}><i className="bi bi-box-arrow-up-right"></i> New tab</button>
          <button className="btn-mini" onClick={() => setUi({ previewOpen: false })}><i className="bi bi-x-lg"></i> Close</button>
        </div>
      </div>
      <div className="preview-stage" ref={stageRef}>
        {html ? (
          <div
            className="preview-shell"
            style={targetWidth ? { width: `${Math.round(targetWidth * fit)}px`, height: `${Math.round(100 / fit)}%` } : undefined}
          >
            <iframe
              ref={iframeRef}
              title="Preview"
              className="preview-iframe"
              style={targetWidth ? {
                width: `${targetWidth}px`,
                height: `${Math.round(100 / fit)}%`,
                transform: `scale(${fit})`,
                transformOrigin: 'top left',
              } : undefined}
              srcDoc={html}
              sandbox="allow-scripts allow-forms allow-modals allow-popups"
            />
          </div>
        ) : (
          <div className="preview-loading"><div className="spinner-border text-primary"></div> Building preview…</div>
        )}
      </div>
    </div>
  );
}
