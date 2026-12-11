// Top toolbar: menus, history, viewport, zoom, theme, preview & export.
import { useState, useRef, useEffect } from 'react';
import {
  useStore, setUi, undo, redo, jumpToHistory, toast, openDialog,
  replaceProject, autosave, commit,
} from '../store.js';
import { THEMES, VIEWPORTS } from '../data/styleData.js';
import FontPicker from '../ui/FontPicker.jsx';
import { saveProjectFile, openProjectFile, copyExportHtml, openInBrowser, exportEpub } from '../export.js';
import { createBookFromSite } from '../panels/BookPanel.jsx';
import { deleteSelected, duplicateSelected, copySelected, cutSelected, pasteClipboard } from '../store.js';
import { templateByKey } from '../data/templates.js';
import { pruneMissingLinks } from '../data/templates/helpers.js';
import { uid, parseHtml, collectIds, walk } from '../model.js';
import { makePage, defaultCssFile, setUiTheme } from '../store.js';
import {
  useT, LANGS, setLang, t_,
} from '../i18n.js';

/* ------------------------------------------------------------------ menu widget */

function Menu({ label, items, icon }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div className="menu-root" ref={ref}>
      <button className={`menu-label ${open ? 'is-open' : ''}`} onClick={() => setOpen(!open)}>
        {icon && <i className={`bi ${icon}`}></i>}{label}
      </button>
      {open && (
        <div className="menu-drop">
          {(() => {
            // a separator with nothing between it and the menu edge is just a
            // stray line (File menu in a book, View menu in a website)
            const rows = items.filter((it, i, arr) =>
              !(it.sep && (i === 0 || i === arr.length - 1 || arr[i - 1]?.sep)));
            return rows.map((it, i) =>
            it.sep ? <div key={i} className="menu-sep"></div> : (
              <button
                key={i}
                className={`menu-item ${it.danger ? 'is-danger' : ''} ${it.disabled ? 'is-disabled' : ''}`}
                disabled={it.disabled}
                onClick={() => { setOpen(false); it.onClick && it.onClick(); }}
              >
                {it.icon && <i className={`bi ${it.icon}`}></i>}
                <span>{it.label}</span>
                {it.shortcut && <span className="menu-shortcut">{it.shortcut}</span>}
                {it.checked !== undefined && <i className={`bi ${it.checked ? 'bi-check2' : ''}`}></i>}
              </button>
            ));
          })()}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ theme picker */

function ThemeMenu() {
  const st = useStore();
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const current = THEMES.find((t) => t.key === st.project?.theme) || THEMES[0];

  return (
    <div className="menu-root" ref={ref}>
      <button className="tool-btn" title={t('top.themeSwitch')} onClick={() => setOpen(!open)}>
        <span className="theme-dots">
          {current.swatch.map((c, i) => <i key={i} style={{ background: c }}></i>)}
        </span>
        <span className="tool-btn-text">{current.name}</span>
        <i className="bi bi-chevron-down"></i>
      </button>
      {open && (
        <div className="menu-drop theme-drop">
          <div className="theme-grid">
            {THEMES.map((t) => (
              <button
                key={t.key}
                className={`theme-item ${st.project?.theme === t.key ? 'is-active' : ''}`}
                onClick={() => {
                  setOpen(false);
                  commit('Change theme', (d) => { d.theme = t.key; }, { label: 'theme' });
                }}
              >
                <span className="theme-dots">{t.swatch.map((c, i) => <i key={i} style={{ background: c }}></i>)}</span>
                <span>{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ font menu */

function FontMenu() {
  const st = useStore();
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const setFont = (value) => commit('Change font', (d) => { d.font = value; });

  return (
    <div className="menu-root" ref={ref}>
      <button className={`tool-btn ${st.project?.font ? 'is-on' : ''}`} title={t('top.fontAll')} onClick={() => setOpen(!open)}>
        <i className="bi bi-fonts"></i>
        <span className="tool-btn-text">{st.project?.font || t('top.font')}</span>
      </button>
      {open && (
        <FontPicker
          title={st.ui.selectedId ? t('top.fontSelection') : t('top.fontAll')}
          value={st.project?.font || ''}
          onChange={(stack) => setFont(stack)}
          onClose={() => setOpen(false)}
        />
      )}
      {open && st.project?.font && (
        <div className="font-menu-foot">
          <button className="btn-mini w-100" onClick={() => { setOpen(false); setFont(''); }}>
            <i className="bi bi-x-circle"></i> {t('top.fontRemove')}
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ history control */

function HistoryControl() {
  const st = useStore();
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const past = st.past;
  const future = st.future;
  // history list: future (redo) on top, then current, then past entries newest first
  const list = [
    ...future.slice(0, 10).map((f, i) => ({ label: f.label, idx: null, redoTo: i })),
    { label: t('top.current'), current: true },
    ...[...past].reverse().slice(0, 30).map((e, i) => ({ label: e.label, idx: past.length - 1 - i })),
  ];

  return (
    <div className="menu-root history-root" ref={ref}>
      <div className="history-split">
        <button className="hist-btn" disabled={!past.length} onClick={undo} title={t('top.undo')}>
          <i className="bi bi-arrow-counterclockwise"></i>
        </button>
        <button className={`hist-btn hist-list-btn ${open ? 'is-open' : ''}`} onClick={() => setOpen(!open)} title={t('top.history')}>
          <i className="bi bi-chevron-down"></i>
        </button>
        <button className="hist-btn" disabled={!future.length} onClick={redo} title={t('top.redo')}>
          <i className="bi bi-arrow-clockwise"></i>
        </button>
      </div>
      {open && (
        <div className="menu-drop history-drop">
          <div className="history-title">{t('top.history')}</div>
          <div className="history-scroll">
            {list.map((h, i) => (
              <button
                key={i}
                className={`history-item ${h.current ? 'is-current' : ''}`}
                onClick={() => {
                  if (h.current) { setOpen(false); return; }
                  if (h.redoTo != null) { let n = h.redoTo + 1; while (n-- > 0) redo(); setOpen(false); return; }
                  jumpToHistory(h.idx);
                }}
              >
                <i className={`bi ${h.current ? 'bi-circle-fill' : h.redoTo != null ? 'bi-arrow-clockwise' : 'bi-arrow-counterclockwise'}`}></i>
                {h.label}
              </button>
            ))}
            {!past.length && !future.length && <div className="history-empty">{t('top.noEdits')}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ new design */

export function applyTemplate(template, pageSlugs) {
  const t = typeof template === 'string' ? templateByKey(template) : template;
  // page selection from the Create dialog — Home is always kept
  let pages = t.pages;
  if (Array.isArray(pageSlugs) && pageSlugs.length) {
    const wanted = new Set(pageSlugs);
    const home = t.pages.find((p) => p.slug === 'index.html') || t.pages[0];
    wanted.add(home.slug);
    pages = t.pages.filter((p) => wanted.has(p.slug));
  }
  const slugs = pages.map((p) => p.slug);
  const isBook = t.format === 'epub';
  const project = {
    version: 1,
    format: isBook ? 'epub' : 'site',
    name: isBook
      ? t_(`tpl.${t.key}.name`)
      : (t.key === 'blank' ? t_('top.untitled') : t_('top.designName', { name: t_(`tpl.${t.key}.name`) })),
    theme: t.theme || 'flatly',
    font: t.font || '',
    pages: [],
    activePageId: null,
    cms: { collections: [] },
    cssFiles: [defaultCssFile()],
    componentMasters: [],
    customJs: '',
    settings: { websiteUrl: '', minify: false },
    createdAt: Date.now(),
    images: [],
  };

  for (const p of pages) {
    const used = collectIds({ id: 'x', children: [] });
    const html = slugs.length === t.pages.length ? p.html : pruneMissingLinks(p.html, slugs);
    const { nodes } = parseHtml(html, used);
    const page = makePage(p.name, p.slug);
    page.title = p.title || p.name;
    page.root.children = nodes;
    if (isBook) {
      // EPUB 3 wants .xhtml documents — the editor keeps the same slug for links
      page.slug = String(page.slug || 'page.html').replace(/\.html?$/i, '.xhtml');
      // EPUB spine entry: TOC label, fixed-layout flag, linear flag
      page.epub = {
        tocLabel: p.tocLabel || p.name,
        fixedLayout: p.fixedLayout ?? (t.layout === 'fixed'),
        linear: p.linear !== false,
        inToc: p.inToc !== false,
      };
    }
    project.pages.push(page);
  }

  if (isBook) {
    project.book = {
      title: t.bookTitle || t.name,
      author: t.author || '',
      publisher: t.publisher || '',
      language: t.language || 'en',
      description: t.description || '',
      subject: t.subject || '',
      rights: '',
      date: new Date().toISOString().slice(0, 10),
      layout: t.layout || 'reflowable',
      pageWidth: t.pageWidth || 1200,
      pageHeight: t.pageHeight || 1600,
      lineHeight: 1.6,
      direction: 'ltr',
      cover: '',
    };
    project.settings = { websiteUrl: '', minify: false };
    // book-specific typography ships as a normal stylesheet, so it stays editable
    if (t.extraCss) {
      project.cssFiles = [{ ...defaultCssFile('book.css'), content: t.extraCss.trim() }];
    }
  }
  project.activePageId = project.pages[0].id;

  if (t.cms?.collection) {
    const c = t.cms.collection;
    const col = {
      id: uid('col'),
      name: c.name,
      slug: c.slug,
      fields: JSON.parse(JSON.stringify(c.fields)),
      items: c.items.map((it) => ({ id: uid('it'), values: JSON.parse(JSON.stringify(it)) })),
    };
    project.cms.collections.push(col);
    // resolve %%COLLECTION%% placeholders in loop nodes
    walkAll(project, (n) => {
      if (n.loop && n.loop.collection === '%%COLLECTION%%') n.loop.collection = col.id;
      if (n.attrs) {
        for (const [k, v] of Object.entries(n.attrs)) {
          if (typeof v === 'string' && v.includes('%%COLLECTION%%')) n.attrs[k] = v.replace(/%%COLLECTION%%/g, col.id);
        }
      }
    });
    // pages with bindings but no loop read from the first item by default
    for (const p of project.pages) {
      let hasBind = false;
      let hasLoop = false;
      walk(p.root, (n) => {
        if (n.bind) hasBind = true;
        if (n.loop) hasLoop = true;
      });
      if (hasBind && !hasLoop) {
        p.cmsContext = { collection: col.id, item: col.items[0]?.id || null };
      }
    }
  }

  replaceProject(project);
  toast(t_('top.created', { name: project.name }));
}

function walkAll(project, fn) {
  for (const p of project.pages) walk(p.root, fn);
}

/* ------------------------------------------------------------------ language */

function LangMenu() {
  const t = useT();
  const st = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const active = LANGS.find((l) => l.key === (st.ui.lang || 'en')) || LANGS[0];

  return (
    <div className="menu-root" ref={ref}>
      <button
        className="tool-btn lang-btn"
        title={t('app.language')}
        aria-label={t('app.language')}
        onClick={() => setOpen(!open)}
      >
        <i className="bi bi-translate"></i>
        <span className="tool-btn-text">{active.short}</span>
      </button>
      {open && (
        <div className="menu-drop lang-drop">
          <div className="lang-title">{t('app.language')}</div>
          {LANGS.map((l) => (
            <button
              key={l.key}
              className={`menu-item lang-item ${l.key === active.key ? 'is-active' : ''}`}
              onClick={() => { setLang(l.key); setOpen(false); }}
            >
              <span className="lang-short">{l.short}</span>
              <span>{l.label}</span>
              {l.key === active.key && <i className="bi bi-check2"></i>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ main bar */

export default function TopBar() {
  const st = useStore();
  const t = useT();
  const project = st.project;
  if (!project) return null;

  const rename = () => openDialog('prompt', {
    title: t('top.renameTitle'),
    label: t('top.renameLabel'),
    value: project.name,
    onOk: (v) => { if (v.trim()) commit(t('top.renameTitle'), (d) => { d.name = v.trim(); }); },
  });

  const fileItems = [
    // one word for both: the dialog below picks the template, and the template
    // decides whether it becomes a website or a book
    { label: t('top.new'), icon: 'bi-file-earmark-plus', shortcut: 'Ctrl+N', onClick: () => openDialog('templates') },
    { label: t('top.open'), icon: 'bi-folder2-open', shortcut: 'Ctrl+O', onClick: openProjectFile },

    { sep: true },
    { label: t('top.saveAs'), icon: 'bi-save', shortcut: 'Ctrl+S', onClick: saveProjectFile },
    { label: t('top.autosave'), icon: 'bi-cloud-check', onClick: () => { autosave(); toast('top.saved'); } },
    { sep: true },
    // a book has exactly one export, so the menu just does it; a website has
    // options worth choosing, so it opens its dialog
    ...(project.format === 'epub'
      ? [{ label: t('top.exportEpub'), icon: 'bi-download', shortcut: 'Ctrl+E', onClick: exportEpub }]
      : [{ label: t('top.exportHtml'), icon: 'bi-download', shortcut: 'Ctrl+E', onClick: () => openDialog('export') }]),
    { label: t('top.copyHtml'), icon: 'bi-clipboard', onClick: copyExportHtml },
    ...(project.format === 'epub'
      ? []
      : [
        { label: t('top.openBrowser'), icon: 'bi-box-arrow-up-right', onClick: openInBrowser },
        { sep: true },
        // a website has no Book tab, so this is the one place the conversion lives
        { label: t('book.convert'), icon: 'bi-book', onClick: createBookFromSite },
      ]),
  ];

  const editItems = [
    { label: t('top.undo'), icon: 'bi-arrow-counterclockwise', shortcut: 'Ctrl+Z', onClick: undo, disabled: !st.past.length },
    { label: t('top.redo'), icon: 'bi-arrow-clockwise', shortcut: 'Ctrl+Shift+Z', onClick: redo, disabled: !st.future.length },
    { sep: true },
    { label: t('top.cut'), icon: 'bi-scissors', shortcut: 'Ctrl+X', onClick: cutSelected, disabled: !st.ui.selectedId },
    { label: t('top.copy'), icon: 'bi-clipboard', shortcut: 'Ctrl+C', onClick: copySelected, disabled: !st.ui.selectedId },
    { label: t('top.paste'), icon: 'bi-clipboard-check', shortcut: 'Ctrl+V', onClick: () => pasteClipboard(), disabled: !st.ui.clipboard },
    { label: t('top.duplicate'), icon: 'bi-copy', shortcut: 'Ctrl+D', onClick: duplicateSelected, disabled: !st.ui.selectedId },
    { sep: true },
    { label: t('top.delete'), icon: 'bi-trash', shortcut: 'Del', onClick: deleteSelected, disabled: !st.ui.selectedId },
  ];

  const isBook = project.format === 'epub';
  const viewItems = [
    { label: t('top.panelComponents'), icon: 'bi-panel-left', checked: st.ui.leftOpen && st.ui.leftTopTab === 'components', onClick: () => setUi({ leftOpen: true, leftTopTab: 'components' }) },
    { label: t('top.panelBlocks'), icon: 'bi-layout-text-window', checked: st.ui.leftOpen && st.ui.leftTopTab === 'blocks', onClick: () => setUi({ leftOpen: true, leftTopTab: 'blocks' }) },
    { label: t('top.panelOverview'), icon: 'bi-diagram-3', checked: st.ui.leftOpen && st.ui.leftBottomTab === 'overview', onClick: () => setUi({ leftOpen: true, leftBottomTab: 'overview' }) },
    { label: t('top.panelDesign'), icon: 'bi-folder2', checked: st.ui.leftOpen && st.ui.leftBottomTab === 'design', onClick: () => setUi({ leftOpen: true, leftBottomTab: 'design' }) },
    ...(isBook
      ? [
        { label: t('top.panelBook'), icon: 'bi-book', checked: st.ui.leftOpen && st.ui.leftBottomTab === 'book', onClick: () => setUi({ leftOpen: true, leftBottomTab: 'book' }) },
        { label: t('top.panelOutline'), icon: 'bi-list-nested', checked: st.ui.leftOpen && st.ui.leftBottomTab === 'outline', onClick: () => setUi({ leftOpen: true, leftBottomTab: 'outline' }) },
      ]
      : []),
    { sep: true },
    { label: t('top.panelOptions'), icon: 'bi-sliders', checked: st.ui.rightOpen && st.ui.rightTab === 'options', onClick: () => setUi({ rightOpen: true, rightTab: 'options' }) },
    { label: t('top.panelStyle'), icon: 'bi-palette', checked: st.ui.rightOpen && st.ui.rightTab === 'style', onClick: () => setUi({ rightOpen: true, rightTab: 'style' }) },
    { sep: true },
    { label: t('top.codeEditor'), icon: 'bi-code-slash', checked: st.ui.editorOpen, onClick: () => setUi({ editorOpen: !st.ui.editorOpen }) },
    { sep: true },
    { label: t('top.zoomIn'), icon: 'bi-zoom-in', onClick: () => setUi({ zoom: Math.min(2, +(st.ui.zoom + 0.1).toFixed(2)) }) },
    { label: t('top.zoomOut'), icon: 'bi-zoom-out', onClick: () => setUi({ zoom: Math.max(0.3, +(st.ui.zoom - 0.1).toFixed(2)) }) },
    { label: t('top.zoomReset'), icon: 'bi-exclamation-diamond', onClick: () => setUi({ zoom: 1 }) },
    { sep: true },
    { label: t('top.lightTheme'), icon: 'bi-sun', checked: st.ui.uiTheme === 'light', onClick: () => setUiTheme('light') },
    { label: t('top.darkTheme'), icon: 'bi-moon-stars', checked: st.ui.uiTheme !== 'light', onClick: () => setUiTheme('dark') },
  ];

  const helpItems = [
    { label: t('top.shortcuts'), icon: 'bi-keyboard', onClick: () => openDialog('shortcuts') },
    { label: t('top.releaseNotes'), icon: 'bi-journal-text', onClick: () => openDialog('releaseNotes') },
    { label: t('top.about'), icon: 'bi-info-circle', onClick: () => openDialog('about') },
    { sep: true },
    ...LANGS.map((l) => ({
      label: l.label,
      icon: l.key === 'ru' ? 'bi-translate' : 'bi-translate',
      checked: (st.ui.lang || 'en') === l.key,
      onClick: () => setLang(l.key),
    })),
  ];

  const zoomPct = Math.round(st.ui.zoom * 100);
  // a fixed-layout book page is fitted to the stage on its own, so the number in
  // the toolbar is the user's zoom on top of that fit — say so instead of lying
  const bookFit = st.project?.format === 'epub' ? st.ui.stageFit : null;

  return (
    <div className="topbar">
      <div className="topbar-left">
        <div className="brand" title={t('top.brandTitle')}>
          <span className="brand-logo">R</span>
          <span className="brand-name">Reslex <b>Studio</b></span>
        </div>
        <Menu label={t('top.file')} items={fileItems} />
        <Menu label={t('top.edit')} items={editItems} />
        <Menu label={t('top.view')} items={viewItems} />
        <Menu label={t('top.help')} items={helpItems} />
        <button
          className="btn-mini theme-toggle"
          title={st.ui.uiTheme === 'light' ? t('top.toDark') : t('top.toLight')}
          onClick={() => setUiTheme(st.ui.uiTheme === 'light' ? 'dark' : 'light')}
        >
          <i className={`bi ${st.ui.uiTheme === 'light' ? 'bi-moon-stars' : 'bi-sun'}`}></i>
        </button>
        <button className="design-name" onClick={rename} title={t('top.renameTitle')}>
          {project.name}
          {st.ui.dirty
            ? <span className="dirty-dot" title={t('top.unsaved')}></span>
            : <i className="bi bi-check2 done-dot" title={t('top.savedState')}></i>}
        </button>
      </div>

      <div className="topbar-center">
        <HistoryControl />

        <div className="vp-switch" title={t('top.viewport')}>
          {VIEWPORTS.map((v) => (
            <button
              key={v.name}
              className={st.ui.viewport.name === v.name ? 'is-active' : ''}
              onClick={() => setUi({ viewport: { name: v.name, width: v.width } })}
              title={t(v.name)}
            >
              <i className={`bi ${v.icon}`}></i>
            </button>
          ))}
          <input
            className="vp-custom"
            type="number"
            min={280}
            max={3840}
            placeholder="px"
            title={t('top.customWidth')}
            value={st.ui.viewport.width || ''}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              setUi({ viewport: { name: v ? 'vp.Custom' : 'vp.Responsive', width: v || null } });
            }}
          />
        </div>

        <div className="zoom-switch">
          <button onClick={() => setUi({ zoom: Math.max(0.3, +(st.ui.zoom - 0.1).toFixed(2)) })}><i className="bi bi-dash"></i></button>
          <button className="zoom-value" onClick={() => setUi({ zoom: 1 })}
            title={bookFit ? t('top.zoomFit', { fit: Math.round(bookFit * 100) }) : t('top.zoomReset')}>
            {bookFit ? `${Math.round(zoomPct * bookFit)}%` : `${zoomPct}%`}
          </button>
          <button onClick={() => setUi({ zoom: Math.min(2, +(st.ui.zoom + 0.1).toFixed(2)) })}><i className="bi bi-plus"></i></button>
        </div>
      </div>

      <div className="topbar-right">
        {!isBook && <ThemeMenu />}
        <FontMenu />
        {!isBook && (
          <button className="tool-btn" title={t('top.cms')} onClick={() => openDialog('cms', {})}>
            <i className="bi bi-database"></i>
            <span className="tool-btn-text">CMS</span>
            {(project.cms?.collections?.length || 0) > 0 && <span className="tool-badge">{project.cms.collections.length}</span>}
          </button>
        )}
        <button className="tool-btn" title={t('top.preview')} onClick={() => setUi({ previewOpen: true })}>
          <i className="bi bi-play-fill"></i>
          <span className="tool-btn-text">{t('ok.preview')}</span>
        </button>
        <LangMenu />
        <button className="btn-primary-top" title={t(isBook ? 'top.exportEpub' : 'top.export')}
          onClick={() => (isBook ? exportEpub() : openDialog('export'))}>
          <i className="bi bi-download"></i> {t('ok.export')}
        </button>
      </div>
    </div>
  );
}
