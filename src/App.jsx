// Reslex Studio — application shell.
import { useEffect, useRef } from 'react';
import {
  useStore, setUi, undo, redo, deleteSelected, duplicateSelected,
  copySelected, cutSelected, pasteClipboard, toast, openDialog,
  loadAutosave, replaceProject, getState, select, autosave, exitComponentEdit,
} from './store.js';
import TopBar, { applyTemplate } from './toolbar/TopBar.jsx';
import Canvas from './canvas/Canvas.jsx';
import ComponentsPanel from './panels/ComponentsPanel.jsx';
import OverviewPanel from './panels/OverviewPanel.jsx';
import DesignPanel from './panels/DesignPanel.jsx';
import OptionsPanel from './panels/OptionsPanel.jsx';
import StylePanel from './panels/StylePanel.jsx';
import EditorPanel from './panels/EditorPanel.jsx';
import BookPanel from './panels/BookPanel.jsx';
import OutlinePanel from './panels/OutlinePanel.jsx';
import { ContextMenu, Toasts, Dialogs, PreviewModal } from './ui/Overlays.jsx';
import { warmAssets } from './render.js';
import { Resizer } from './ui/Resizer.jsx';
import { useT, initLang } from './i18n.js';

export default function App() {
  const st = useStore();
  const t = useT();

  // the interface language is a stored preference, adopted before the first paint
  useEffect(() => { initLang(); }, []);

  // a website has no EPUB panel and no book outline: if the stored tab points at
  // one of them, fall back to the design tab instead of showing a hidden panel
  const isBook = st.project?.format === 'epub';
  useEffect(() => {
    if (isBook || !st.project) return;
    if (st.ui.leftBottomTab === 'book' || st.ui.leftBottomTab === 'outline') {
      setUi({ leftBottomTab: 'design' });
    }
  }, [isBook, st.project, st.ui.leftBottomTab]);

  /* ------------------------------------------------ chrome preferences */
  const uiTheme = st.ui.uiTheme || 'dark';
  const layout = st.ui.layout;
  useEffect(() => {
    document.documentElement.dataset.uiTheme = uiTheme;
  }, [uiTheme]);
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--left-col-w', `${layout.leftWidth}px`);
    root.setProperty('--right-col-w', `${layout.rightWidth}px`);
    root.setProperty('--left-split', String(layout.leftSplit));
    root.setProperty('--editor-h', `${layout.editorHeight}px`);
  }, [layout]);

  /* ------------------------------------------------ asset warm-up */
  // Exports must run synchronously (Safari blocks delayed downloads), so the
  // theme CSS and icon font are packaged as soon as a project exists.
  const projectRef = useRef(null);
  projectRef.current = st.project;
  useEffect(() => {
    if (projectRef.current) warmAssets(projectRef.current);
  }, [st.project?.theme, st.project?.activePageId]);

  /* ------------------------------------------------ first run */
  useEffect(() => {
    const saved = loadAutosave();
    if (saved && saved.pages && saved.pages.length) {
      replaceProject(saved);
      toast('app.restored', 'success');
    } else {
      applyTemplate('landing');
    }
  }, []);

  /* ------------------------------------------------ keyboard */
  useEffect(() => {
    const onKey = (e) => {
      const s = getState();
      if (!s.project) return;
      const tag = (e.target.tagName || '').toLowerCase();
      const inField = ['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable;
      const mod = e.ctrlKey || e.metaKey;

      // dialogs handle their own Escape
      if (s.ui.dialog && e.key === 'Escape') return;

      if (mod && e.key.toLowerCase() === 'f' && !e.shiftKey && !s.ui.dialog && s.ui.editorOpen) {
        e.preventDefault(); setUi({ findOpen: true }); return;
      }
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (inField && e.target.tagName === 'TEXTAREA') return; // textareas undo natively
        e.preventDefault(); undo(); return;
      }
      if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        if (inField && e.target.tagName === 'TEXTAREA') return;
        e.preventDefault(); redo(); return;
      }
      if (inField) return;

      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); import('./export.js').then((m) => m.saveProjectFile()); return; }
      if (mod && e.key.toLowerCase() === 'e') { e.preventDefault(); openDialog('export'); return; }
      if (mod && e.key.toLowerCase() === 'p') { e.preventDefault(); setUi({ previewOpen: true }); return; }
      if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); openDialog('templates'); return; }
      if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); import('./export.js').then((m) => m.openProjectFile()); return; }

      if (mod && e.key.toLowerCase() === 'c' && s.ui.selectedId) { copySelected(); return; }
      if (mod && e.key.toLowerCase() === 'x' && s.ui.selectedId) { e.preventDefault(); cutSelected(); return; }
      if (mod && e.key.toLowerCase() === 'v' && s.ui.clipboard && !s.ui.editingId) { e.preventDefault(); pasteClipboard(); return; }
      if (mod && e.key.toLowerCase() === 'd' && s.ui.selectedId) { e.preventDefault(); duplicateSelected(); return; }

      if ((e.key === 'Delete' || e.key === 'Backspace') && s.ui.selectedId && !s.ui.editingId) {
        e.preventDefault(); deleteSelected(); return;
      }
      if (e.key === 'Escape') {
        if (s.ui.previewOpen) { setUi({ previewOpen: false }); return; }
        if (s.ui.contextMenu) { setUi({ contextMenu: null }); return; }
        if (s.ui.findOpen && !inField) { setUi({ findOpen: false }); return; }
        if (s.ui.editingComponent && !inField) { exitComponentEdit(); return; }
        if (s.ui.selectedId) { select(null); return; }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ------------------------------------------------ autosave on unload */
  useEffect(() => {
    const beforeUnload = () => autosave();
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  if (!st.project) {
    return <div className="boot-splash"><div className="brand-logo">R</div><div>Reslex Studio</div></div>;
  }

  const ui = st.ui;

  return (
    <div className="app">
      <TopBar />

      <div className="main-row">
        {/* LEFT */}
        {ui.leftOpen && (
          <div className="left-col" style={{ width: layout.leftWidth }}>
            <div className="left-tabs">
              <button className={ui.leftTopTab === 'components' ? 'is-active' : ''}
                onClick={() => setUi({ leftTopTab: 'components' })} title={t('app.components')}>
                <i className="bi bi-puzzle"></i><span>{t('app.components')}</span>
              </button>
              <button className={ui.leftTopTab === 'blocks' ? 'is-active' : ''}
                onClick={() => setUi({ leftTopTab: 'blocks' })} title={t('app.blocks')}>
                <i className="bi bi-layout-text-window-reverse"></i><span>{t('app.blocks')}</span>
              </button>
            </div>
            <div className="left-top">
              <ComponentsPanel mode={ui.leftTopTab} />
            </div>
            <Resizer axis="y" target="split" label={t('app.resizeLibrary')} />
            <div className="left-tabs">
              <button className={ui.leftBottomTab === 'overview' ? 'is-active' : ''}
                onClick={() => setUi({ leftBottomTab: 'overview' })} title={t('app.overview')}>
                <i className="bi bi-diagram-3"></i><span>{t('app.overview')}</span>
              </button>
              <button className={ui.leftBottomTab === 'design' ? 'is-active' : ''}
                onClick={() => setUi({ leftBottomTab: 'design' })} title={t('app.design')}>
                <i className="bi bi-folder2"></i><span>{t('app.design')}</span>
              </button>
              {/* Book and Outline belong to book work: in a website project they
                  only confuse (EPUB metadata next to a landing page) */}
              {isBook && (
                <>
                  <button className={ui.leftBottomTab === 'book' ? 'is-active' : ''}
                    onClick={() => setUi({ leftBottomTab: 'book' })} title="EPUB">
                    <i className="bi bi-book"></i><span>{t('app.book')}</span>
                  </button>
                  <button className={ui.leftBottomTab === 'outline' ? 'is-active' : ''}
                    onClick={() => setUi({ leftBottomTab: 'outline' })} title={t('outline.title')}>
                    <i className="bi bi-list-nested"></i><span>{t('app.outline')}</span>
                  </button>
                </>
              )}
            </div>
            <div className="left-bottom">
              {ui.leftBottomTab === 'overview' ? <OverviewPanel />
                : isBook && ui.leftBottomTab === 'book' ? <BookPanel />
                : isBook && ui.leftBottomTab === 'outline' ? <OutlinePanel />
                : <DesignPanel />}
            </div>
          </div>
        )}
        {ui.leftOpen && <Resizer axis="x" target="left" label={t('app.resizeLeft')} />}

        {/* CENTER */}
        <div className="center-col">
          {ui.editingComponent && (() => {
            const master = st.project.componentMasters.find((m) => m.id === ui.editingComponent);
            if (!master) return null;
            return (
              <div className="component-edit-bar">
                <i className="bi bi-boxes"></i>
                <span>{t('app.editComponent')} <b>«{master.name}»</b> {t('app.editComponentHint')}</span>
                <button className="btn-mini" onClick={() => exitComponentEdit()} title={t('app.exitEdit')}>
                  <i className="bi bi-box-arrow-in-right"></i> {t('app.exit')}
                </button>
              </div>
            );
          })()}
          <div className="stage-area">
            <Canvas />
          </div>
          {ui.editorOpen ? (
            <EditorPanel />
          ) : (
            <div className="editor-collapsed">
              <button className="btn-mini" onClick={() => setUi({ editorOpen: true })}>
                <i className="bi bi-code-slash"></i> {t('app.code')}
              </button>
              <span className="editor-hint small text-secondary">
                {t.tn('app.editCount', st.past.length)} {t('app.history')} · {t.tn('app.pageCount', st.project.pages.length)}
              </span>
            </div>
          )}
        </div>

        {/* RIGHT */}
        {ui.rightOpen && <Resizer axis="x" target="right" label={t('app.resizeRight')} />}
        {ui.rightOpen && (
          <div className="right-col" style={{ width: layout.rightWidth }}>
            <div className="right-tabs">
              <button className={ui.rightTab === 'options' ? 'is-active' : ''}
                onClick={() => setUi({ rightTab: 'options' })}>
                <i className="bi bi-sliders"></i><span>{t('app.options')}</span>
              </button>
              <button className={ui.rightTab === 'style' ? 'is-active' : ''}
                onClick={() => setUi({ rightTab: 'style' })}>
                <i className="bi bi-palette"></i><span>{t('app.style')}</span>
              </button>
            </div>
            <div className="right-body">
              {ui.rightTab === 'options' ? <OptionsPanel /> : <StylePanel />}
            </div>
          </div>
        )}
      </div>

      <ContextMenu />
      <Dialogs />
      <PreviewModal />
      <Toasts />
    </div>
  );
}
