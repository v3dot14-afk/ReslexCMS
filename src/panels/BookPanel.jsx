// Book (EPUB) panel: metadata, page geometry, spine order, TOC and the opener.
import { useRef } from 'react';
import {
  useStore, commit, setActivePage, toast, openDialog,
} from '../store.js';
import { readEpub, splitChapter } from '../epub/read.js';
import { parseHtml, uid } from '../model.js';
import { makePage } from '../store.js';

const LAYOUTS = [
  { key: 'reflowable', label: 'Reflowable', hint: 'Readers reflow the text and decide the page size' },
  { key: 'fixed', label: 'Fixed layout', hint: 'Every page is a fixed box — comics, picture books, reports' },
];

export default function BookPanel() {
  const st = useStore();
  const project = st.project;
  const fileInput = useRef(null);
  if (!project) return null;
  const book = project.book || {};
  const isBook = project.format === 'epub';

  const setBook = (patch, label = 'Book settings') => commit(label, (d) => {
    d.book = { ...(d.book || {}), ...patch };
    return true;
  }, { coalesce: 'book-meta' });

  const setPage = (pageId, patch) => commit('Chapter settings', (d) => {
    const p = d.pages.find((x) => x.id === pageId);
    if (!p) return false;
    p.epub = { ...(p.epub || {}), ...patch };
    return true;
  });

  const move = (index, delta) => commit('Reorder chapters', (d) => {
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
          title: result.meta.title || 'Untitled book',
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
      toast(`Opened “${result.meta.title || file.name}” — ${pages.length} chapters, ${result.images.length} images`, 'success', 4000);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('EPUB open failed', e);
      toast(`Could not open the .epub: ${e.message}`, 'error', 5000);
    }
  };

  return (
    <div className="panel book-panel">
      <div className="panel-scroll">
        <div className="book-head">
          <div>
            <div className="book-mode-label"><i className="bi bi-book"></i> {isBook ? 'Book mode' : 'Website mode'}</div>
            <div className="small text-secondary">
              {isBook ? 'EPUB 3 output · chapters reflow like text' : 'Pages export as a website'}
            </div>
          </div>
          <button className="btn-mini" onClick={() => fileInput.current?.click()} title="Open an .epub file for editing">
            <i className="bi bi-folder2-open"></i> Open .epub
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
            onClick={() => commit('Book mode', (d) => {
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
            <i className="bi bi-book"></i> Turn this design into a book
          </button>
        )}

        <details open>
          <summary><i className="bi bi-chevron-right"></i>Metadata</summary>
          <div className="book-fields">
            <label className="form-label small text-secondary">Title</label>
            <input className="form-control form-control-sm" value={book.title || ''}
              onChange={(e) => setBook({ title: e.target.value })} />
            <label className="form-label small text-secondary mt-2">Author</label>
            <input className="form-control form-control-sm" value={book.author || ''}
              onChange={(e) => setBook({ author: e.target.value })} />
            <label className="form-label small text-secondary mt-2">Publisher</label>
            <input className="form-control form-control-sm" value={book.publisher || ''}
              onChange={(e) => setBook({ publisher: e.target.value })} />
            <div className="row g-2 mt-1">
              <div className="col-6">
                <label className="form-label small text-secondary">Language</label>
                <input className="form-control form-control-sm" placeholder="en" value={book.language || 'en'}
                  onChange={(e) => setBook({ language: e.target.value })} />
              </div>
              <div className="col-6">
                <label className="form-label small text-secondary">Date</label>
                <input className="form-control form-control-sm" type="date" value={book.date || ''}
                  onChange={(e) => setBook({ date: e.target.value })} />
              </div>
            </div>
            <label className="form-label small text-secondary mt-2">Subject</label>
            <input className="form-control form-control-sm" value={book.subject || ''}
              onChange={(e) => setBook({ subject: e.target.value })} />
            <label className="form-label small text-secondary mt-2">Description</label>
            <textarea className="form-control form-control-sm" rows={2} value={book.description || ''}
              onChange={(e) => setBook({ description: e.target.value })} />
          </div>
        </details>

        <details open>
          <summary><i className="bi bi-chevron-right"></i>Page layout</summary>
          <div className="book-fields">
            <div className="seg-switch">
              {LAYOUTS.map((l) => (
                <button key={l.key} className={book.layout === l.key ? 'is-active' : ''}
                  onClick={() => setBook({ layout: l.key }, 'Page layout')} title={l.hint}>
                  {l.label}
                </button>
              ))}
            </div>
            <div className="small text-secondary mb-2">
              {LAYOUTS.find((l) => l.key === book.layout)?.hint}
            </div>
            <div className="row g-2 mt-1">
              <div className="col-6">
                <label className="form-label small text-secondary">Line height</label>
                <input className="form-control form-control-sm" type="number" step="0.05" min={1} max={2.4}
                  value={book.lineHeight || 1.6} onChange={(e) => setBook({ lineHeight: Number(e.target.value) })} />
              </div>
              <div className="col-6">
                <label className="form-label small text-secondary">Direction</label>
                <select className="form-select form-select-sm" value={book.direction || 'ltr'}
                  onChange={(e) => setBook({ direction: e.target.value }, 'Text direction')}>
                  <option value="ltr">Left to right</option>
                  <option value="rtl">Right to left</option>
                </select>
              </div>
            </div>
            {book.layout === 'fixed' && (
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small text-secondary">Page width</label>
                  <input className="form-control form-control-sm" type="number" min={320} max={4000}
                    value={book.pageWidth || 1200} onChange={(e) => setBook({ pageWidth: Number(e.target.value) })} />
                </div>
                <div className="col-6">
                  <label className="form-label small text-secondary">Page height</label>
                  <input className="form-control form-control-sm" type="number" min={320} max={4000}
                    value={book.pageHeight || 1600} onChange={(e) => setBook({ pageHeight: Number(e.target.value) })} />
                </div>
                <div className="col-12 small text-secondary">
                  Ratio {(book.pageWidth / book.pageHeight || 0.75).toFixed(3)} · {book.pageWidth >= book.pageHeight ? 'landscape' : 'portrait'}
                </div>
              </div>
            )}
          </div>
        </details>

        <details open>
          <summary><i className="bi bi-chevron-right"></i>Chapters<span className="lib-count">{project.pages.length}</span></summary>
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
                <button className={`book-flag ${p.epub?.inToc !== false ? 'is-on' : ''}`} title="Show in the table of contents"
                  onClick={() => setPage(p.id, { inToc: p.epub?.inToc === false })}>
                  <i className="bi bi-list-ol"></i>
                </button>
                <button className={`book-flag ${p.epub?.linear !== false ? 'is-on' : ''}`} title="Include in the reading order (spine)"
                  onClick={() => setPage(p.id, { linear: p.epub?.linear === false })}>
                  <i className="bi bi-bookmark"></i>
                </button>
                <button className="book-flag" title="Move up" onClick={() => move(i, -1)}><i className="bi bi-arrow-up"></i></button>
                <button className="book-flag" title="Move down" onClick={() => move(i, 1)}><i className="bi bi-arrow-down"></i></button>
              </div>
            ))}
          </div>
        </details>

        <details>
          <summary><i className="bi bi-chevron-right"></i>Cover image</summary>
          <div className="book-fields">
            <select className="form-select form-select-sm" value={book.cover || ''}
              onChange={(e) => setBook({ cover: e.target.value }, 'Cover image')}>
              <option value="">No cover image</option>
              {(project.images || []).map((img) => (
                <option key={img.id} value={img.id}>{img.name}</option>
              ))}
            </select>
            <div className="small text-secondary mt-1">
              Declared as <code>cover-image</code> in the package and used for the cover page.
            </div>
          </div>
        </details>

        <details>
          <summary><i className="bi bi-chevron-right"></i>Export</summary>
          <div className="book-fields">
            <button className="btn-ghost w-100 mb-2" onClick={() => openDialog('export')}>
              <i className="bi bi-download"></i> Export options…
            </button>
            <div className="small text-secondary">
              The archive contains <code>mimetype</code>, <code>META-INF/container.xml</code>,
              the package document, navigation (EPUB 3 <code>nav</code> + NCX), shared stylesheet
              and every chapter with its images.
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
