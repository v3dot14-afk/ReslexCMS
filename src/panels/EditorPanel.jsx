// Bottom editor panel — HTML, CSS and JS editing with syntax highlighting.
import { useT } from '../i18n.js';
import { useRef, useState, useEffect, useMemo } from 'react';
import { useStore, setUi, commit, toast, treeRoot, treeOf, syncMasterInstances } from '../store.js';
import { highlight } from '../editor/highlight.js';
import { findMatches, replaceAll, replaceAt } from '../editor/find.js';
import { serializeNode, parseHtml } from '../model.js';
import { BEHAVIOR_CSS, BEHAVIOR_JS } from '../behavior.js';
import { generateCss } from '../model.js';
import { Resizer } from '../ui/Resizer.jsx';
import { packageOpf, tocNcx } from '../epub/package.js';

function activePageOf(st) {
  return st.project?.pages.find((p) => p.id === st.project.activePageId) || st.project?.pages[0] || null;
}

/**
 * Catch markup a browser would silently truncate: an unclosed `<!--` comment
 * eats the rest of the document, and a half-typed tag does the same. Returns a
 * human message, or '' when the markup is safe to parse.
 */
export function brokenMarkup(html) {
  const text = String(html || '');
  const open = text.lastIndexOf('<!--');
  if (open !== -1 && text.indexOf('-->', open + 4) === -1) {
    return 'Незакрытый комментарий <!-- … -->';
  }
  // strip comments before counting tag brackets — those inside may be prose
  const bare = text.replace(/<!--[\s\S]*?-->/g, '');
  if ((bare.match(/</g) || []).length > (bare.match(/>/g) || []).length) {
    return 'Незакрытый тег <…>';
  }
  return '';
}

/** Editor that swaps between highlighted <pre> and a raw <textarea>. */
function CodeBox({ value, lang, readOnly, onChange, onApply, findOpen, onFindClose }) {
  const t = useT();
  const [editing, setEditing] = useState(false);  // textarea focused (caret visible)
  const taRef = useRef(null);
  const preRef = useRef(null);
  const [draft, setDraft] = useState(value);
  // markup the apply step refused: keep it on screen so it can be fixed
  const [rejected, setRejected] = useState(null);

  // find & replace state
  const [fq, setFq] = useState('');
  const [fr, setFr] = useState('');
  const [fCase, setFCase] = useState(false);
  const [fIdx, setFIdx] = useState(0);

  // sync external value changes — but never clobber in-progress typing,
  // and never throw away markup that was refused (the author is fixing it)
  useEffect(() => { if (!editing && !rejected) setDraft(value); }, [value, lang, editing, rejected]);

  const highlighted = useMemo(() => highlight(draft, lang), [draft, lang]);

  // the visible editor keeps scrolling horizontally even with a long line
  useEffect(() => {
    const el = editing ? taRef.current : preRef.current;
    if (!el) return;
    const onWheel = (e) => {
      if (e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        el.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [editing]);

  const shown = editing ? draft : value;
  const matches = useMemo(
    () => findMatches(shown, fq, { caseSensitive: fCase }),
    [shown, fq, fCase]
  );
  useEffect(() => { if (fIdx >= matches.length) setFIdx(0); }, [matches.length, fIdx]);

  const applyNew = (next) => {
    if (editing) setDraft(next);
    else if (next !== value) onChange(next);
  };

  const gotoMatch = (idx) => {
    if (readOnly || !matches.length) return;
    const m = matches[((idx % matches.length) + matches.length) % matches.length];
    const target = ((idx % matches.length) + matches.length) % matches.length;
    setFIdx(target);
    const apply = () => {
      const ta = taRef.current;
      if (!ta || !m) return;
      ta.focus();
      ta.setSelectionRange(m.start, m.end);
      const line = ta.value.slice(0, m.start).split('\n').length;
      ta.scrollTop = Math.max(0, (line - 4) * 18);
    };
    if (!editing) {
      setEditing(true);
      requestAnimationFrame(() => requestAnimationFrame(apply));
    } else {
      apply();
    }
  };

  const doReplaceOne = () => {
    if (readOnly || !matches.length) return;
    const { text: next } = replaceAt(shown, fq, fr, fIdx, { caseSensitive: fCase });
    applyNew(next);
  };
  const doReplaceAll = () => {
    if (readOnly || !matches.length) return;
    const { text: next } = replaceAll(shown, fq, fr, { caseSensitive: fCase });
    applyNew(next);
  };

  const findBar = findOpen ? (
    <div
      className="find-bar"
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onFindClose && onFindClose(); }
        if (e.key === 'Enter') {
          e.preventDefault();
          gotoMatch(fIdx + (e.shiftKey ? -1 : 1));
        }
      }}
    >
      <i className="bi bi-search find-icon"></i>
      <input
        className="form-control form-control-sm find-input"
        placeholder={t('editor.find')}
        autoFocus
        value={fq}
        onChange={(e) => { setFq(e.target.value); setFIdx(0); }}
      />
      <span className="find-count">
        {fq ? (matches.length ? `${Math.min(fIdx + 1, matches.length)} / ${matches.length}` : '0 / 0') : ''}
      </span>
      <button className="btn-mini" disabled={!matches.length} onClick={() => gotoMatch(fIdx - 1)} title={t('editor.prev')}>
        <i className="bi bi-chevron-up"></i>
      </button>
      <button className="btn-mini" disabled={!matches.length} onClick={() => gotoMatch(fIdx + 1)} title={t('editor.next')}>
        <i className="bi bi-chevron-down"></i>
      </button>
      <input
        className="form-control form-control-sm find-input"
        placeholder={t('editor.replace')}
        value={fr}
        onChange={(e) => setFr(e.target.value)}
      />
      <label className="find-case small" title={t('editor.matchCase')}>
        <input type="checkbox" checked={fCase} onChange={(e) => { setFCase(e.target.checked); setFIdx(0); }} /> Aa
      </label>
      <button className="btn-mini" disabled={readOnly || !matches.length} onClick={doReplaceOne}>{t('editor.replaceOne')}</button>
      <button className="btn-mini" disabled={readOnly || !matches.length} onClick={doReplaceAll}>{t('editor.replaceAll')}</button>
      <button className="btn-mini" onClick={onFindClose} title={t('editor.closeEsc')}><i className="bi bi-x-lg"></i></button>
    </div>
  ) : null;

  // One surface for reading and typing: the highlighted <pre> stays on screen
  // underneath a transparent textarea, so colours never disappear while typing.
  const syncScroll = (e) => {
    const el = e.currentTarget;
    const pre = preRef.current;
    if (pre) {
      pre.scrollTop = el.scrollTop;
      pre.scrollLeft = el.scrollLeft;
    }
  };

  return (
    <>
      {findBar}
      <div className="code-box">
        <pre
          className="code-pre"
          ref={preRef}
          aria-hidden="true"
          onClick={() => { if (!readOnly) { taRef.current?.focus(); } }}
          dangerouslySetInnerHTML={{ __html: (editing ? highlighted : highlight(value, lang)) + '\n' }}
        />
        {!readOnly && (
          <textarea
            ref={taRef}
            className={`code-ta ${editing ? 'is-editing' : ''}`}
            value={draft}
            spellCheck={false}
            onChange={(e) => { setRejected(null); setDraft(e.target.value); if (!editing) setEditing(true); }}
            onScroll={syncScroll}
            onFocus={() => setEditing(true)}
            onBlur={() => {
              setEditing(false);
              if (draft === value) return;
              const res = onChange(draft);
              // `false` means the markup was refused — keep it so it can be fixed
              if (res === false) setRejected(draft); else setRejected(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const ta = e.currentTarget;
                const { selectionStart: s2, selectionEnd: en } = ta;
                const next = draft.slice(0, s2) + '  ' + draft.slice(en);
                setDraft(next);
                requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s2 + 2; });
              }
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                e.currentTarget.blur();
              }
              if (e.key === 'Escape') e.currentTarget.blur();
              e.stopPropagation();
            }}
          />
        )}
        {onApply && (
          <div className="code-apply">
            <span className="small text-secondary">{t('editor.applyHint')}</span>
            <button className="btn-mini" onClick={() => {
              setEditing(false);
              if (draft === value) return;
              const res = onChange(draft);
              if (res === false) setRejected(draft); else setRejected(null);
            }}>
              <i className="bi bi-check2"></i> {t('editor.apply')}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export default function EditorPanel() {
  const st = useStore();
  const t = useT();
  const project = st.project;
  const page = activePageOf(st);
  const tab = st.ui.editorTab;
  const file = st.ui.editorFile;
  const epub = project.format === 'epub';

  if (!project || !page) return null;

  const files = [
    { key: 'html', label: 'HTML', icon: 'bi-filetype-html' },
    { key: 'css', label: 'CSS', icon: 'bi-filetype-css' },
    { key: 'js', label: 'JS', icon: 'bi-filetype-js' },
    ...(epub ? [{ key: 'opf', label: 'OPF', icon: 'bi-book' }, { key: 'ncx', label: 'TOC', icon: 'bi-list-ol' }] : []),
  ];
  const wrap = !!st.ui.codeWrap;

  const localCssFiles = (project.cssFiles || []).filter((f) => f.type === 'local');
  const cssKeyValid = (k) => k === 'generated' || k === 'behavior' || localCssFiles.some((f) => f.id === k);
  const cssTabs = [
    { key: 'generated', label: 'styles.css (auto)', readOnly: true },
    ...localCssFiles.map((f) => ({ key: f.id, label: f.name, readOnly: false })),
    { key: 'behavior', label: 'components.css', readOnly: true },
  ];
  const jsFiles = [
    { key: 'js', label: 'script.js', readOnly: false },
    { key: 'behavior-js', label: 'components.js', readOnly: true },
  ];

  const activeCssFile = localCssFiles.find((f) => f.id === file) || null;
  const root = treeRoot() || page.root;
  const currentCss = file === 'generated' ? generateCss(root)
    : file === 'behavior' ? BEHAVIOR_CSS
    : activeCssFile ? (activeCssFile.content || '')
    : '';
  const currentJs = file === 'behavior-js' ? BEHAVIOR_JS : project.customJs || '';
  const html = serializeNode(root, { mode: 'model', pretty: true });

  const setCss = (val) => commit(t('editor.editCss'), (d) => {
    const f = (d.cssFiles || []).find((x) => x.id === file);
    if (!f) return false;
    f.content = val;
    return true;
  }, { coalesce: `css-edit-${file}` });
  const setJs = (val) => commit(t('editor.editJs'), (d) => { d.customJs = val; }, { coalesce: 'js-edit' });

  const applyHtml = (val) => {
    // An unterminated comment or tag makes the browser swallow everything after
    // it, so `parseHtml` returns nothing and the page would go blank without a
    // word. Refuse such markup and say why instead of silently erasing the page.
    const broken = brokenMarkup(val);
    if (broken) {
      toast(t('editor.htmlBroken', { problem: broken }), 'error', 6000);
      return false;
    }
    const ok = commit(t('editor.editHtml'), (draft) => {
      const tree = treeOf(draft);
      if (!tree) return false;
      const root = tree.root;
      // ids already in the markup are preserved so styles keep matching;
      // only the root id is reserved to avoid colliding with the wrapper
      const used = new Set([root.id]);
      const { nodes } = parseHtml(val, used);
      const els = nodes.filter((n) => n.tag);
      if (!els.length) { root.children = []; if (tree.masterId) syncMasterInstances(draft, tree.masterId); return true; }
      // the editor serializes the root itself — unwrap when it comes back
      if (els.length === 1 && els[0].tag === root.tag) {
        const parsed = els[0];
        const attrs = { ...parsed.attrs };
        if (attrs.id === root.id) delete attrs.id;
        root.class = parsed.class;
        root.attrs = attrs;
        root.styles = parsed.styles;
        root.children = parsed.children || [];
      } else {
        root.children = els;
      }
      if (tree.masterId) syncMasterInstances(draft, tree.masterId);
      return true;
    });
    if (!ok) {
      toast('editor.applyFailed', 'error');
      return false;
    }
    toast('editor.applied');
    return true;
  };

  return (
    <div className={`editor-panel ${wrap ? 'is-wrap' : ''}`}>
      <Resizer axis="y" target="editor" label={t('app.resizeEditor')} />
      <div className="editor-tabs">
        {files.map((f) => (
          <button
            key={f.key}
            className={tab === f.key ? 'is-active' : ''}
            onClick={() => setUi({
              editorTab: f.key,
              editorFile: f.key === 'html' ? 'html'
                : f.key === 'css' ? (cssKeyValid(file) ? file : (localCssFiles[0]?.id || 'generated'))
                : (['js', 'behavior-js'].includes(file) ? file : 'js'),
            })}
          >
            <i className={`bi ${f.icon}`}></i> {f.label}
          </button>
        ))}
        <div className="editor-file-tabs">
          {tab === 'css' && cssTabs.map((cf) => (
            <button key={cf.key} className={`${file === cf.key ? 'is-active' : ''} ${cf.readOnly ? 'is-ro' : ''}`}
              onClick={() => setUi({ editorFile: cf.key })} title={cf.readOnly ? 'Generated / library file (read-only)' : 'Editable'}>
              {cf.label}
            </button>
          ))}
          {tab === 'js' && jsFiles.map((jf) => (
            <button key={jf.key} className={`${file === jf.key ? 'is-active' : ''} ${jf.readOnly ? 'is-ro' : ''}`}
              onClick={() => setUi({ editorFile: jf.key })}>
              {jf.label}
            </button>
          ))}
          {tab === 'html' && <span className="editor-file-label">{page.name} · {page.slug}</span>}
        </div>
        <div className="editor-spacer"></div>
        <button
          className={`btn-mini ${st.ui.findOpen ? 'is-active' : ''}`}
          title={t('editor.findReplace')}
          onClick={() => setUi({ findOpen: !st.ui.findOpen })}
        ><i className="bi bi-search"></i></button>
        <button
          className={`btn-mini ${wrap ? 'is-active' : ''}`}
          title={wrap ? t('editor.wrapOn') : t('editor.wrapOff')}
          onClick={() => setUi({ codeWrap: !wrap })}
        ><i className="bi bi-text-paragraph"></i></button>
        {tab === 'html' && (
          <button className="btn-mini" title={t('editor.format')} onClick={() => toast('editor.alreadyFormatted')}><i className="bi bi-align-left"></i></button>
        )}
        <button className="btn-mini" onClick={() => setUi({ editorOpen: false })} title={t('editor.closePanel')}><i className="bi bi-chevron-down"></i></button>
      </div>

      <div className="editor-body">
        {tab === 'html' && (
          <CodeBox key={`html-${page.id}`} value={html} lang="html" onChange={applyHtml} onApply
            findOpen={st.ui.findOpen} onFindClose={() => setUi({ findOpen: false })} />
        )}
        {tab === 'css' && (
          <CodeBox
            key={`css-${file}`}
            value={currentCss}
            lang="css"
            readOnly={!activeCssFile}
            onChange={setCss}
            onApply={!!activeCssFile}
            findOpen={st.ui.findOpen} onFindClose={() => setUi({ findOpen: false })}
          />
        )}
        {tab === 'opf' && epub && (
          <CodeBox key={`opf-${st.docVersion}`} value={packageOpf(project)} lang="xml" readOnly />
        )}
        {tab === 'ncx' && epub && (
          <CodeBox key={`ncx-${st.docVersion}`} value={tocNcx(project)} lang="xml" readOnly />
        )}
        {tab === 'js' && (
          <CodeBox
            key={`js-${file}`}
            value={currentJs}
            lang="js"
            readOnly={file !== 'js'}
            onChange={setJs}
            onApply={file === 'js'}
            findOpen={st.ui.findOpen} onFindClose={() => setUi({ findOpen: false })}
          />
        )}
      </div>
    </div>
  );
}
