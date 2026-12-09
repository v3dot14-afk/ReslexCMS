// Bottom editor panel — HTML, CSS and JS editing with syntax highlighting.
import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useStore, setUi, commit, toast, getState } from '../store.js';
import { highlight } from '../editor/highlight.js';
import { serializeNode, parseHtml, collectIds, walk } from '../model.js';
import { BEHAVIOR_CSS, BEHAVIOR_JS } from '../behavior.js';
import { generateCss } from '../model.js';

function activePageOf(st) {
  return st.project?.pages.find((p) => p.id === st.project.activePageId) || st.project?.pages[0] || null;
}

/** Editor that swaps between highlighted <pre> and a raw <textarea>. */
function CodeBox({ value, lang, readOnly, onChange, onApply }) {
  const [editing, setEditing] = useState(false);
  const taRef = useRef(null);
  const preRef = useRef(null);
  const [draft, setDraft] = useState(value);

  useEffect(() => { setDraft(value); }, [value, lang]);

  const highlighted = useMemo(() => highlight(draft, lang), [draft, lang]);

  if (readOnly) {
    return (
      <div className="code-box">
        <pre className="code-pre" ref={preRef} dangerouslySetInnerHTML={{ __html: highlight(value, lang) + '\n' }} />
      </div>
    );
  }

  return (
    <div className="code-box">
      {!editing && (
        <pre
          className="code-pre"
          onClick={() => { setEditing(true); requestAnimationFrame(() => { taRef.current?.focus(); }); }}
          dangerouslySetInnerHTML={{ __html: highlighted + '\n' }}
        />
      )}
      {editing && (
        <textarea
          ref={taRef}
          className="code-ta"
          value={draft}
          spellCheck={false}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => { setEditing(false); if (draft !== value) onChange(draft); }}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              const ta = e.currentTarget;
              const { selectionStart: s, selectionEnd: en } = ta;
              const next = draft.slice(0, s) + '  ' + draft.slice(en);
              setDraft(next);
              requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = s + 2; });
            }
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              setEditing(false);
              if (draft !== value) onChange(draft);
            }
            e.stopPropagation();
          }}
        />
      )}
      {onApply && (
        <div className="code-apply">
          <span className="small text-secondary">Changes apply on blur or Ctrl+Enter</span>
          <button className="btn-mini" onClick={() => { setEditing(false); if (draft !== value) onChange(draft); }}>
            <i className="bi bi-check2"></i> Apply
          </button>
        </div>
      )}
    </div>
  );
}

export default function EditorPanel() {
  const st = useStore();
  const project = st.project;
  const page = activePageOf(st);
  const tab = st.ui.editorTab;
  const file = st.ui.editorFile;

  if (!project || !page) return null;

  const files = [
    { key: 'html', label: 'HTML', icon: 'bi-filetype-html' },
    { key: 'css', label: 'CSS', icon: 'bi-filetype-css' },
    { key: 'js', label: 'JS', icon: 'bi-filetype-js' },
  ];

  const cssFiles = [
    { key: 'generated', label: 'styles.css (auto)', readOnly: true },
    { key: 'custom', label: 'custom.css', readOnly: false },
    { key: 'behavior', label: 'components.css', readOnly: true },
  ];
  const jsFiles = [
    { key: 'js', label: 'script.js', readOnly: false },
    { key: 'behavior-js', label: 'components.js', readOnly: true },
  ];

  const currentCss = file === 'generated' ? generateCss(page.root)
    : file === 'behavior' ? BEHAVIOR_CSS
    : project.customCss || '';
  const currentJs = file === 'behavior-js' ? BEHAVIOR_JS : project.customJs || '';
  const html = serializeNode(page.root, { mode: 'model', pretty: true });

  const setCss = (val) => commit('Edit CSS', (d) => { d.customCss = val; }, { coalesce: 'css-edit' });
  const setJs = (val) => commit('Edit JS', (d) => { d.customJs = val; }, { coalesce: 'js-edit' });

  const applyHtml = (val) => {
    const ok = commit('Edit HTML', (draft) => {
      const pg = draft.pages.find((p) => p.id === draft.activePageId);
      if (!pg) return false;
      // ids already in the markup are preserved so styles keep matching;
      // only the root id is reserved to avoid colliding with the wrapper
      const used = new Set([pg.root.id]);
      const { nodes } = parseHtml(val, used);
      const els = nodes.filter((n) => n.tag);
      if (!els.length) { pg.root.children = []; return true; }
      // the editor serializes the page root itself — unwrap when it comes back
      if (els.length === 1 && els[0].tag === pg.root.tag) {
        const parsed = els[0];
        const attrs = { ...parsed.attrs };
        if (attrs.id === pg.root.id) delete attrs.id;
        pg.root = {
          ...pg.root,
          class: parsed.class,
          attrs,
          styles: parsed.styles,
          children: parsed.children || [],
        };
      } else {
        pg.root.children = els;
      }
      return true;
    });
    if (!ok) toast('Could not apply HTML', 'error');
    else toast('HTML applied');
  };

  return (
    <div className="editor-panel">
      <div className="editor-tabs">
        {files.map((f) => (
          <button
            key={f.key}
            className={tab === f.key ? 'is-active' : ''}
            onClick={() => setUi({
              editorTab: f.key,
              editorFile: f.key === 'html' ? 'html'
                : f.key === 'css' ? (['custom', 'generated', 'behavior'].includes(file) ? file : 'custom')
                : (['js', 'behavior-js'].includes(file) ? file : 'js'),
            })}
          >
            <i className={`bi ${f.icon}`}></i> {f.label}
          </button>
        ))}
        <div className="editor-file-tabs">
          {tab === 'css' && cssFiles.map((cf) => (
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
        {tab === 'html' && (
          <button className="btn-mini" title="Format" onClick={() => toast('HTML is already formatted')}><i className="bi bi-align-left"></i></button>
        )}
        <button className="btn-mini" onClick={() => setUi({ editorOpen: false })} title="Close panel"><i className="bi bi-chevron-down"></i></button>
      </div>

      <div className="editor-body">
        {tab === 'html' && (
          <CodeBox key={`html-${page.id}-${st.docVersion}`} value={html} lang="html" onChange={applyHtml} onApply />
        )}
        {tab === 'css' && (
          <CodeBox
            key={`css-${file}-${st.docVersion}`}
            value={currentCss}
            lang="css"
            readOnly={file !== 'custom'}
            onChange={setCss}
            onApply={file === 'custom'}
          />
        )}
        {tab === 'js' && (
          <CodeBox
            key={`js-${file}-${st.docVersion}`}
            value={currentJs}
            lang="js"
            readOnly={file !== 'js'}
            onChange={setJs}
            onApply={file === 'js'}
          />
        )}
      </div>
    </div>
  );
}
