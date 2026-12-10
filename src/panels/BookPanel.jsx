// Book (EPUB) panel: metadata, page geometry, spine order, TOC and the opener.
import { useRef } from 'react';
import {
  useStore, commit, setActivePage, toast, openDialog,
} from '../store.js';
import { readEpub, splitChapter } from '../epub/read.js';
import { parseHtml, uid } from '../model.js';
import { makePage } from '../store.js';
import { imageName } from '../epub/package.js';
import { useT } from '../i18n.js';

const LAYOUTS = [
  { key: 'reflowable', label: 'book.reflowable', hint: 'book.reflowableHint' },
  { key: 'fixed', label: 'book.fixed', hint: 'book.fixedHint' },
];

export default function BookPanel() {
  const st = useStore();
  const t = useT();
  const project = st.project;
  const fileInput = useRef(null);
  if (!project) return null;
  const book = project.book || {};
  const isBook = project.format === 'epub';
  // an imported book may keep the packaged file name instead of the image id
  const coverImage = (project.images || []).find((img) => img.id === book.cover
    || imageName(img) === book.cover);
  const matchingCover = coverImage?.id || '';

  const setBook = (patch, label = t('book.settings')) => commit(label, (d) => {
    d.book = { ...(d.book || {}), ...patch };
    return true;
  }, { coalesce: 'book-meta' });

  // a page may keep its own layout (a fixed cover in a reflowable novel) —
  // say how many do, so the book-wide switch never looks broken
  const bookFixed = (book.layout || 'reflowable') === 'fixed';
  const layoutOverrides = (project.pages || []).filter(
    (p) => typeof p.epub?.fixedLayout === 'boolean' && p.epub.fixedLayout !== bookFixed
  ).length;

  const setPage = (pageId, patch) => commit(t('book.chapterSettings'), (d) => {
    const p = d.pages.find((x) => x.id === pageId);
    if (!p) return false;
    p.epub = { ...(p.epub || {}), ...patch };
    return true;
  });

  const move = (index, delta) => commit(t('book.reorder'), (d) => {
    const to = index + delta;
    if (to < 0 || to >= d.pages.length) return false;
    const [p] = d.pages.splice(index, 1);
    d.pages.splice(to, 0, p);
    return true;
  });

  const openEpub = async (file) => {
    const madeCssId = `css-${Date.now().toString(36)}`;
    try {
      const result = await readEpub(file);
      const used = new Set();
      const pages = result.pages.map((p) => {
        const page = makePage(p.name, p.slug);
        page.title = p.title;
        page.epub = {
          tocLabel: p.title,
          fixedLayout: p.fixedLayout,
          linear: p.linear,
          inToc: true,
          tocChildren: p.tocChildren || [],
        };
        if (p.html) {
          const { body } = splitChapter(p.html);
          const { nodes } = parseHtml(body, used);
          page.root.children = nodes;
        }
        return page;
      });
      // images become library entries so they are re-packed on export
      const parsedImages = result.images.map((img) => {
        const bytes = img.bytes;
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const b64 = btoa(bin);
        const src = `data:${img.type};base64,${b64}`;
        return {
          id: uid('img'),
          name: img.name,
          src,
          cover: !!img.cover,
          path: img.path,
        };
      });
      // the book's own stylesheet becomes an editable design stylesheet
      let bookCssText = '';
      for (const href of result.stylesheets) {
        const bytes = result.entries.get(href);
        if (bytes) bookCssText += `${new TextDecoder().decode(bytes)}\n`;
      }
      commit('Open EPUB', (d) => {
        const taken = new Set((d.images || []).map((i) => i.name));
        const images = parsedImages.filter((i) => !taken.has(i.name));
        const cover = images.find((i) => i.cover);
        d.format = 'epub';
        d.name = result.meta.title || d.name;
        d.pages = pages;
        d.activePageId = pages[0]?.id || null;
        d.images = [...(d.images || []), ...images];
        d.book = {
          title: result.meta.title || t('book.untitled'),
          author: result.meta.author || '',
          publisher: result.meta.publisher || '',
          language: result.meta.language || 'en',
          description: result.meta.description || '',
          rights: result.meta.rights || '',
          subject: result.meta.subject || '',
          date: result.meta.date || new Date().toISOString().slice(0, 10),
          layout: result.fixed ? 'fixed' : 'reflowable',
          pageWidth: d.book?.pageWidth || result.pageWidth || 1200,
          pageHeight: d.book?.pageHeight || result.pageHeight || 1600,
          direction: /rtl/.test(result.meta.language || '') ? 'rtl' : 'ltr',
          cover: '',
        };
        if (cover) d.book.cover = cover.id;
        d.cssFiles = (d.cssFiles || []).filter((f) => f.name !== 'book.css');
        if (bookCssText) d.cssFiles.push({ id: madeCssId, name: 'book.css', type: 'local', content: bookCssText.trim(), pages: 'all' });
        return true;
      });
      toast(t('book.opened', {
        name: result.meta.title || file.name,
        chapters: pages.length,
        images: result.images.length,
      }), 'success', 4000);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('EPUB open failed', e);
      toast(t('book.openFailed', { message: e.message }), 'error', 5000);
    }
  };

  return (
    <div className="panel book-panel">
      <div className="panel-scroll">
        <div className="book-head">
          <div>
            <div className="book-mode-label"><i className="bi bi-book"></i> {isBook ? t('book.mode') : t('book.siteMode')}</div>
            <div className="small text-secondary">
              {isBook ? t('book.modeHint') : t('book.siteModeHint')}
            </div>
          </div>
          <button className="btn-mini" onClick={() => fileInput.current?.click()} title={t('book.openHint')}>
            <i className="bi bi-folder2-open"></i> {t('book.open')}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".epub,application/epub+zip"
            hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) openEpub(f); e.target.value = ''; }}
          />
        </div>

        {!isBook && (
          <button
            className="btn-ghost w-100 mb-2"
            onClick={() => commit(t('book.convert'), (d) => {
              d.format = 'epub';
              d.book = d.book || {
                title: d.name, author: '', publisher: '', language: 'en', description: '',
                subject: '', rights: '', date: new Date().toISOString().slice(0, 10),
                layout: 'reflowable', pageWidth: 1200, pageHeight: 1600, direction: 'ltr', cover: '',
              };
              d.pages.forEach((p) => { p.epub = p.epub || { tocLabel: p.name, inToc: true, linear: true }; });
              return true;
            })}
          >
            <i className="bi bi-book"></i> {t('book.convert')}
          </button>
        )}

        <details open>
          <summary><i className="bi bi-chevron-right"></i>{t('book.metadata')}</summary>
          <div className="book-fields">
            <label className="form-label small text-secondary">{t('book.title')}</label>
            <input className="form-control form-control-sm" value={book.title || ''}
              onChange={(e) => setBook({ title: e.target.value })} />
            <label className="form-label small text-secondary mt-2">{t('book.author')}</label>
            <input className="form-control form-control-sm" value={book.author || ''}
              onChange={(e) => setBook({ author: e.target.value })} />
            <label className="form-label small text-secondary mt-2">{t('book.publisher')}</label>
            <input className="form-control form-control-sm" value={book.publisher || ''}
              onChange={(e) => setBook({ publisher: e.target.value })} />
            <div className="row g-2 mt-1">
              <div className="col-6">
                <label className="form-label small text-secondary">{t('book.language')}</label>
                <input className="form-control form-control-sm" placeholder="en" value={book.language || 'en'}
                  onChange={(e) => setBook({ language: e.target.value })} />
              </div>
              <div className="col-6">
                <label className="form-label small text-secondary">{t('book.date')}</label>
                <input className="form-control form-control-sm" type="date" value={book.date || ''}
                  onChange={(e) => setBook({ date: e.target.value })} />
              </div>
            </div>
            <label className="form-label small text-secondary mt-2">{t('book.subject')}</label>
            <input className="form-control form-control-sm" value={book.subject || ''}
              onChange={(e) => setBook({ subject: e.target.value })} />
            <label className="form-label small text-secondary mt-2">{t('book.description')}</label>
            <textarea className="form-control form-control-sm" rows={2} value={book.description || ''}
              onChange={(e) => setBook({ description: e.target.value })} />
          </div>
        </details>

        <details open>
          <summary><i className="bi bi-chevron-right"></i>{t('book.layout')}</summary>
          <div className="book-fields">
            <div className="seg-switch">
              {LAYOUTS.map((l) => (
                <button key={l.key} className={book.layout === l.key ? 'is-active' : ''}
                  onClick={() => setBook({ layout: l.key }, t('book.layout'))} title={t(l.hint)}>
                  {t(l.label)}
                </button>
              ))}
            </div>
            <div className="small text-secondary mb-2">
              {t(LAYOUTS.find((l) => l.key === book.layout)?.hint || 'book.reflowableHint')}
            </div>
            {layoutOverrides > 0 && (
              <div className="book-note">
                <i className="bi bi-info-circle"></i>
                <span>{t('book.overrides', { n: layoutOverrides })}</span>
                <button className="btn-mini" onClick={() => commit(t('book.applyToAll'), (d) => {
                  for (const p of d.pages) if (p.epub) delete p.epub.fixedLayout;
                  return true;
                })}>{t('book.applyToAll')}</button>
              </div>
            )}
            <div className="row g-2 mt-1">
              <div className="col-6">
                <label className="form-label small text-secondary">{t('book.lineHeight')}</label>
                <input className="form-control form-control-sm" type="number" step="0.05" min={1} max={2.4}
                  value={book.lineHeight || 1.6} onChange={(e) => setBook({ lineHeight: Number(e.target.value) })} />
              </div>
              <div className="col-6">
                <label className="form-label small text-secondary">{t('book.direction')}</label>
                <select className="form-select form-select-sm" value={book.direction || 'ltr'}
                  onChange={(e) => setBook({ direction: e.target.value }, t('book.direction'))}>
                  <option value="ltr">{t('book.ltr')}</option>
                  <option value="rtl">{t('book.rtl')}</option>
                </select>
              </div>
            </div>
            {book.layout === 'fixed' && (
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small text-secondary">{t('book.pageWidth')}</label>
                  <input className="form-control form-control-sm" type="number" min={320} max={4000}
                    value={book.pageWidth || 1200} onChange={(e) => setBook({ pageWidth: Number(e.target.value) })} />
                </div>
                <div className="col-6">
                  <label className="form-label small text-secondary">{t('book.pageHeight')}</label>
                  <input className="form-control form-control-sm" type="number" min={320} max={4000}
                    value={book.pageHeight || 1600} onChange={(e) => setBook({ pageHeight: Number(e.target.value) })} />
                </div>
                <div className="col-12 small text-secondary">
                  {t('book.ratio')} {(book.pageWidth / book.pageHeight || 0.75).toFixed(3)} · {t(book.pageWidth >= book.pageHeight ? 'book.landscape' : 'book.portrait')}
                </div>
              </div>
            )}
          </div>
        </details>

        <details open>
          <summary><i className="bi bi-chevron-right"></i>{t('book.chapters')}<span className="lib-count">{project.pages.length}</span></summary>
          <div className="book-chapters">
            {project.pages.map((p, i) => (
              <div key={p.id} className={`book-row ${p.id === project.activePageId ? 'is-active' : ''}`}>
                <button className="book-row-main" onClick={() => setActivePage(p.id)}>
                  <span className="book-row-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="book-row-text">
                    <span className="book-row-name">{p.epub?.tocLabel || p.name}</span>
                    <span className="book-row-slug">{p.slug}</span>
                  </span>
                </button>
                <button className={`book-flag book-flag-fixed ${p.epub?.fixedLayout ? 'is-on' : ''}`}
                  title={`${t('book.pageLayout')}: ${t(p.epub?.fixedLayout ? 'book.fixed' : 'book.reflowable')}`}
                  onClick={() => setPage(p.id, { fixedLayout: !p.epub?.fixedLayout })}>
                  <i className={`bi ${p.epub?.fixedLayout ? 'bi-aspect-ratio' : 'bi-text-paragraph'}`}></i>
                </button>
                <button className={`book-flag ${p.epub?.inToc !== false ? 'is-on' : ''}`} title={t('book.inToc')}
                  onClick={() => setPage(p.id, { inToc: p.epub?.inToc === false })}>
                  <i className="bi bi-list-ol"></i>
                </button>
                <button className={`book-flag ${p.epub?.linear !== false ? 'is-on' : ''}`} title={t('book.inSpine')}
                  onClick={() => setPage(p.id, { linear: p.epub?.linear === false })}>
                  <i className="bi bi-bookmark"></i>
                </button>
                <button className="book-flag" title={t('book.moveUp')} onClick={() => move(i, -1)}><i className="bi bi-arrow-up"></i></button>
                <button className="book-flag" title={t('book.moveDown')} onClick={() => move(i, 1)}><i className="bi bi-arrow-down"></i></button>
              </div>
            ))}
          </div>
        </details>

        <details>
          <summary><i className="bi bi-chevron-right"></i>{t('book.cover')}</summary>
          <div className="book-fields">
            <select className="form-select form-select-sm" value={matchingCover} 
              onChange={(e) => setBook({ cover: e.target.value }, t('book.cover'))}>
              <option value="">{t('book.noCover')}</option>
              {(project.images || []).map((img) => (
                // the project stores either the image id or its packaged file
                // name (imported books do) — both must select here
                <option key={img.id} value={img.id}>{img.name}</option>
              ))}
            </select>
            <div className="small text-secondary mt-1">
              {t('book.coverHint1')} <code>cover-image</code> {t('book.coverHint2')}
            </div>
          </div>
        </details>

        <details>
          <summary><i className="bi bi-chevron-right"></i>{t('ok.export')}</summary>
          <div className="book-fields">
            <button className="btn-ghost w-100 mb-2" onClick={() => openDialog('export')}>
              <i className="bi bi-download"></i> {t('top.exportOptions')}
            </button>
            <div className="small text-secondary">
              {t('book.archiveHint1')} <code>mimetype</code>, <code>META-INF/container.xml</code>,{' '}
              {t('book.archiveHint2')} <code>nav</code> + {t('book.archiveHint3')}
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
