// Design panel — pages, stylesheets, scripts, images and CMS collections.
import { useRef } from 'react';
import {
  useStore, commit, setActivePage, toast, openDialog, setUi,
} from '../store.js';
import { makePage } from '../store.js';
import { removeImage, addImageFile, registerImage, insertImageNode } from './media.js';
import { fileContextMenu, pageContextMenu } from '../ui/context.js';
import { useT, t_ } from '../i18n.js';

export default function DesignPanel() {
  const st = useStore();
  const t = useT();
  const project = st.project;
  const fileInput = useRef(null);

  if (!project) return null;
  const images = project.images || [];

  const addPage = () => {
    let n = project.pages.length + 1;
    let name = `${t_('design.page')} ${n}`;
    while (project.pages.some((p) => p.name === name)) { n += 1; name = `${t_('design.page')} ${n}`; }
    const page = makePage(name);
    commit(t('design.addPage'), (draft) => {
      draft.pages.push(page);
      draft.activePageId = page.id;
      return true;
    });
    setActivePage(page.id);
    openDialog('renamePage', { pageId: page.id });
  };

  const addStylesheet = () => {
    let n = (project.cssFiles || []).length + 1;
    let name = `custom-${n}.css`;
    while ((project.cssFiles || []).some((f) => f.name === name)) { n += 1; name = `custom-${n}.css`; }
    const file = { id: `css-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, type: 'local', content: '', pages: 'all' };
    commit(t('design.addStylesheet'), (d) => {
      d.cssFiles = d.cssFiles || [];
      d.cssFiles.push(file);
      return true;
    });
    setUi({ editorOpen: true, editorTab: 'css', editorFile: file.id });
    toast(t('design.created', { name }));
  };

  const onUpload = async (files) => {
    for (const file of files) {
      try {
        const img = await addImageFile(file);
        registerImage(img);
        toast(t('design.imageAdded', { name: img.name }));
      } catch {
        toast(t('design.imageFailed', { name: file.name }), 'error');
      }
    }
  };

  const activeFile = st.ui.editorFile;

  return (
    <div className="panel panel-design">
      <div className="panel-scroll">
        {/* PAGES */}
        <details className="lib-group" open>
          <summary><i className="bi bi-chevron-right"></i>{t('design.pages')}<span className="lib-count">{project.pages.length}</span></summary>
          <div className="design-list">
            {project.pages.map((p) => (
              <div
                key={p.id}
                className={`design-row ${p.id === project.activePageId ? 'is-active' : ''}`}
                onClick={() => setActivePage(p.id)}
                onDoubleClick={() => openDialog('renamePage', { pageId: p.id })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const items = pageContextMenu(p.id);
                  import('../store.js').then((s) => s.openContextMenu(e.clientX, e.clientY, items));
                }}
                title={p.slug}
              >
                <i className="bi bi-file-earmark-text"></i>
                <span>{p.name}</span>
                <span className="design-row-sub">{p.slug}</span>
              </div>
            ))}
            <button className="design-add" onClick={addPage}><i className="bi bi-plus-lg"></i> {t('design.newPage')}</button>
          </div>
        </details>

        {/* STYLES */}
        <details className="lib-group" open>
          <summary><i className="bi bi-chevron-right"></i>{t('design.styles')}<span className="lib-count">{2 + (project.cssFiles || []).length}</span></summary>
          <div className="design-list">
            <div
              className={`design-row ${activeFile === 'generated' ? 'is-active' : ''}`}
              onClick={() => setUi({ editorOpen: true, editorTab: 'css', editorFile: 'generated' })}
              onContextMenu={(e) => { e.preventDefault(); openCtx(e, fileContextMenu('generated')); }}
              title={t('design.generatedHint')}
            >
              <i className="bi bi-palette"></i><span>styles.css</span>
              <span className="design-badge">{t('design.auto')}</span>
            </div>
            {(project.cssFiles || []).map((f) => (
              <div
                key={f.id}
                className={`design-row ${activeFile === f.id ? 'is-active' : ''}`}
                onClick={() => f.type === 'local'
                  ? setUi({ editorOpen: true, editorTab: 'css', editorFile: f.id })
                  : openDialog('cssFileSettings', { fileId: f.id })}
                onDoubleClick={() => openDialog('cssFileSettings', { fileId: f.id })}
                onContextMenu={(e) => { e.preventDefault(); openCtx(e, fileContextMenu(f.id)); }}
                title={f.type === 'external' ? `${t('design.external')}: ${f.href}` : (f.pages === 'all' ? t('design.allPages') : t('design.pageCount', { n: f.pages.length }))}
              >
                <i className={`bi ${f.type === 'external' ? 'bi-globe' : 'bi-braces'}`}></i>
                <span>{f.name}</span>
                {f.type === 'local' && (f.content || '').trim()
                  ? <span className="design-badge">{(f.content.match(/{/g) || []).length}</span>
                  : null}
                {f.type === 'external' && <span className="design-badge">url</span>}
                {Array.isArray(f.pages) && <span className="design-badge">{f.pages.length}p</span>}
              </div>
            ))}
            <div
              className={`design-row ${activeFile === 'behavior' ? 'is-active' : ''}`}
              onClick={() => setUi({ editorOpen: true, editorTab: 'css', editorFile: 'behavior' })}
              onContextMenu={(e) => { e.preventDefault(); openCtx(e, fileContextMenu('behavior')); }}
              title={t('design.behaviorHint')}
            >
              <i className="bi bi-gear"></i><span>components.css</span>
              <span className="design-badge">lib</span>
            </div>
            <button className="design-add" onClick={addStylesheet}>
              <i className="bi bi-plus-lg"></i> {t('design.newStylesheet')}
            </button>
          </div>
        </details>

        {/* SCRIPTS */}
        <details className="lib-group" open>
          <summary><i className="bi bi-chevron-right"></i>{t('design.scripts')}<span className="lib-count">2</span></summary>
          <div className="design-list">
            <div
              className={`design-row ${activeFile === 'js' ? 'is-active' : ''}`}
              onClick={() => setUi({ editorOpen: true, editorTab: 'js', editorFile: 'js' })}
              onContextMenu={(e) => { e.preventDefault(); openCtx(e, fileContextMenu('js')); }}
            >
              <i className="bi bi-filetype-js"></i><span>script.js</span>
              {(project.customJs || '').trim() && <span className="design-badge">on</span>}
            </div>
            <div
              className={`design-row ${activeFile === 'behavior-js' ? 'is-active' : ''}`}
              onClick={() => setUi({ editorOpen: true, editorTab: 'js', editorFile: 'behavior-js' })}
            >
              <i className="bi bi-boxes"></i><span>components.js</span>
              <span className="design-badge">lib</span>
            </div>
          </div>
        </details>

        {/* IMAGES */}
        <details className="lib-group" open>
          <summary><i className="bi bi-chevron-right"></i>{t('design.images')}<span className="lib-count">{images.length}</span></summary>
          <div className="design-images">
            <div className="design-img-grid">
              {images.map((img) => (
                <div key={img.id} className="design-img" title={img.name}>
                  <img src={img.src} alt={img.name} draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-reslex-builder', JSON.stringify({ type: 'image', src: img.src, name: img.name }));
                    }}
                    onDoubleClick={() => insertImageNode(img, null)}
                  />
                  <button className="design-img-del" onClick={() => removeImage(img.id)}><i className="bi bi-trash"></i></button>
                </div>
              ))}
              {images.length === 0 && <div className="panel-empty small" style={{ gridColumn: '1 / -1' }}>{t('design.noImages')}</div>}
            </div>
            <div className="design-actions">
              <button className="btn-mini" onClick={() => fileInput.current?.click()}>
                <i className="bi bi-upload"></i> {t('design.upload')}
              </button>
              <button className="btn-mini" onClick={() => openDialog('addImage')}>
                <i className="bi bi-link-45deg"></i> URL
              </button>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => { onUpload(Array.from(e.target.files || [])); e.target.value = ''; }}
            />
          </div>
        </details>

        {/* CMS */}
        <details className="lib-group" open>
          <summary><i className="bi bi-chevron-right"></i>CMS<span className="lib-count">{project.cms?.collections?.length || 0}</span></summary>
          <div className="design-list">
            {(project.cms?.collections || []).map((c) => (
              <div key={c.id} className="design-row" onClick={() => openDialog('cms', { collectionId: c.id })}
                title={`${c.fields.length} ${t('design.fields')} · ${c.items.length} ${t('design.items')}`}>
                <i className="bi bi-database"></i>
                <span>{c.name}</span>
                <span className="design-row-sub">{c.items.length} {t('design.items')}</span>
              </div>
            ))}
            <button className="design-add" onClick={() => openDialog('cms', {})}><i className="bi bi-plus-lg"></i> {t('design.newCollection')}</button>
          </div>
        </details>

        <div className="design-meta">
          <div><i className="bi bi-palette me-1"></i>{t('design.theme')}: {project.theme}</div>
          {project.font && <div><i className="bi bi-fonts me-1"></i>{project.font}</div>}
        </div>
      </div>
    </div>
  );
}

function openCtx(e, items) {
  import('../store.js').then((s) => s.openContextMenu(e.clientX, e.clientY, items));
}
