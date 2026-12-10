// Options panel — element-specific options, class manager, attributes, CMS bindings.
import React, { useState } from 'react';
import { useStore, updateNode, commit, select, openDialog, treeRoot, treeOf, syncMasterInstances } from '../store.js';
import {
  findNode, pathTo, nodeLabel, isText, classList, setClasses, addClass, removeClass,
  findParent, VOID_TAGS,
} from '../model.js';
import { CLASS_PRESETS, SPACING_SIZES, SPACING_SIDES, ENTRANCE_ANIMATIONS, HOVER_EFFECTS, TAG_OPTIONS, INPUT_TYPES } from '../data/styleData.js';
import ValueCombo from '../ui/ValueCombo.jsx';
import { OPTION_SUGGESTIONS, CLASS_SUGGESTIONS, ID_SUGGESTIONS } from '../data/valueSuggestions.js';

/* ------------------------------------------------------------------ small widgets */

function Row({ label, children, hint }) {
  return (
    <label className="opt-row">
      <span className="opt-label" title={hint}>{label}</span>
      <span className="opt-control">{children}</span>
    </label>
  );
}

function Section({ title, children, defaultOpen = true, icon }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="opt-section">
      <button className="opt-section-head" onClick={() => setOpen(!open)}>
        <i className={`bi bi-chevron-right twisty ${open ? 'open' : ''}`}></i>
        {icon && <i className={`bi ${icon}`}></i>}
        {title}
      </button>
      {open && <div className="opt-section-body">{children}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ main */

export default function OptionsPanel() {
  const st = useStore();
  const root = treeRoot();
  const node = root && st.ui.selectedId ? findNode(root, st.ui.selectedId) : null;

  if (!root) return <div className="panel"><div className="panel-empty">No page open</div></div>;

  if (!node) {
    return (
      <div className="panel">
        <div className="panel-scroll">
          <div className="opt-none">
            <i className="bi bi-cursor"></i>
            <div className="fw-semibold">Nothing selected</div>
            <div className="text-secondary small">Click an element on the stage or in the Overview panel to edit its options.</div>
            <div className="opt-tips small text-secondary">
              <div><kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate · <kbd>Del</kbd> delete</div>
              <div>Double-click text on the stage to edit it inline</div>
              <div>Drag components from the left onto the stage</div>
              <div><kbd>Alt</kbd>+click a menu link to open that page</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const path = pathTo(root, node.id);
  const isTextNode = isText(node);

  return (
    <div className="panel panel-options">
      <ClassIdeas />
      <div className="opt-breadcrumb" title={path.map((n) => n.tag || 'text').join(' › ')}>
        {path.map((n, i) => (
          <React.Fragment key={n.id}>
            {i > 0 && <span className="bc-sep">›</span>}
            <button className={`bc-chip ${n.id === node.id ? 'is-active' : ''}`} onClick={() => select(n.id)}>
              {isText(n) ? '#text' : n.tag}
            </button>
          </React.Fragment>
        ))}
      </div>

      <div className="panel-scroll">
        {isTextNode ? <TextOptions node={node} /> : <ElementOptions node={node} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ text node */

function TextOptions({ node }) {
  const [val, setVal] = useState(node.text);
  return (
    <>
      <Section title="Text" icon="bi-fonts">
        <textarea
          className="form-control form-control-sm"
          rows={4}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={() => {
            if (val !== node.text) updateNode(node.id, (n) => { n.text = val; }, { label: 'Edit text' });
          }}
        />
      </Section>
      <Section title="Wrap in element" icon="bi-box" defaultOpen={false}>
        <div className="opt-chips">
          {['strong', 'em', 'mark', 'code', 'small', 'span', 'a'].map((t) => (
            <button key={t} className="chip" onClick={() => {
              commit('Wrap text', (draft) => {
                const tree = treeOf(draft);
                if (!tree) return false;
                const parent = findParent(tree.root, node.id);
                if (!parent) return false;
                const i = parent.children.findIndex((c) => c.id === node.id);
                const wrap = {
                  id: `rx${Math.random().toString(36).slice(2, 9)}`, tag: t, class: '',
                  attrs: t === 'a' ? { href: '#' } : {},
                  styles: { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} },
                  children: [JSON.parse(JSON.stringify(node))],
                };
                parent.children[i] = wrap;
                if (tree.masterId) syncMasterInstances(draft, tree.masterId);
                return true;
              });
            }}>{`<${t}>`}</button>
          ))}
        </div>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ element */

function ElementOptions({ node }) {
  const st = useStore();
  const cls = classList(node);
  const [classInput, setClassInput] = useState('');

  const upd = (recipe, label = 'Edit options', coalesce = null) =>
    updateNode(node.id, recipe, { label, coalesce });

  // typing a URL must be one undo step, not one per keystroke
  const setAttr = (name, value) => upd((n) => {
    if (!n.attrs) n.attrs = {};
    if (value === '' || value == null) delete n.attrs[name];
    else n.attrs[name] = value;
  }, `Edit ${name}`, `attr-${node.id}-${name}`);

  const attr = (name) => node.attrs?.[name];

  const isLoop = !!node.loop;
  const collections = st.project.cms?.collections || [];

  return (
    <>
      {/* header */}
      <div className="opt-el-header">
        <span className="opt-el-tag">&lt;{node.tag}&gt;</span>
        <span className="opt-el-label">{node.label || nodeLabel(node)}</span>
        <div className="opt-el-actions">
          <button title="Duplicate" onClick={() => import('../store.js').then((s) => s.duplicateSelected())}><i className="bi bi-copy"></i></button>
          <button title="Delete" onClick={() => import('../store.js').then((s) => s.deleteSelected())}><i className="bi bi-trash"></i></button>
        </div>
      </div>

      {/* element-specific */}
      <Section title="Element" icon="bi-tag">
        <Row label="Tag">
          <select className="form-select form-select-sm" value={node.tag} onChange={(e) => upd((n) => { n.tag = e.target.value; if (VOID_TAGS.has(e.target.value)) n.children = []; }, 'Change tag')}>
            {TAG_OPTIONS.map((t, i) => <option key={`${t}-${i}`} value={t}>{t}</option>)}
          </select>
        </Row>
        <Row label="Label" hint="Shown in the Overview panel">
          <input className="form-control form-control-sm" value={node.label || ''} placeholder="(auto)"
            onChange={(e) => upd((n) => { n.label = e.target.value; }, 'Rename label', 'label')} />
        </Row>
        <Row label="Id">
          <ValueCombo value={node.attrs?.id || ''} options={ID_SUGGESTIONS} placeholder={node.id}
            title="Common section ids"
            onChange={(v) => {
              const val = v.trim();
              if (val && !/^[\w-]+$/.test(val)) return;
              upd((n) => { if (val) n.attrs.id = val; else delete n.attrs.id; }, 'Edit id', 'id');
            }} />
        </Row>

        {node.tag === 'a' && (
          <>
            <Row label="Link">
              <ValueCombo value={attr('href') ?? ''} options={hrefOptions(st.project)} placeholder="page, #anchor or https://"
                title="Pages of this design and common links"
                onChange={(v) => setAttr('href', v)} />
            </Row>
            <Row label="Target">
              <select className="form-select form-select-sm" value={attr('target') || ''} onChange={(e) => setAttr('target', e.target.value)}>
                <option value="">Same window</option>
                <option value="_blank">New window (_blank)</option>
              </select>
            </Row>
          </>
        )}

        {node.tag === 'img' && (
          <>
            <Row label="Source">
              <div className="opt-inline">
                <ValueCombo value={attr('src') || ''} options={imageOptions(st.project)} placeholder="data:image/… or https://…"
                  title="Images already in this design"
                  onChange={(v) => setAttr('src', v)} />
                <button className="btn-mini" title="Pick from images" onClick={() => openDialog('pickImage', { targetId: node.id })}><i className="bi bi-images"></i></button>
              </div>
            </Row>
            <Row label="Alt">
              <input className="form-control form-control-sm" value={attr('alt') || ''} onChange={(e) => setAttr('alt', e.target.value)} />
            </Row>
            <Row label="Object fit">
              <select className="form-select form-select-sm" value={node.styles?.base?.['object-fit'] || ''} onChange={(e) => upd((n) => {
                if (!e.target.value) delete n.styles.base['object-fit']; else n.styles.base['object-fit'] = e.target.value;
              }, 'Object fit')}>
                <option value="">(none)</option>
                <option value="cover">cover</option>
                <option value="contain">contain</option>
                <option value="fill">fill</option>
                <option value="scale-down">scale-down</option>
              </select>
            </Row>
          </>
        )}

        {node.tag === 'input' && (
          <>
            <Row label="Type">
              <select className="form-select form-select-sm" value={attr('type') || 'text'} onChange={(e) => setAttr('type', e.target.value)}>
                {INPUT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Row>
            <Row label="Name"><input className="form-control form-control-sm" value={attr('name') || ''} onChange={(e) => setAttr('name', e.target.value)} /></Row>
            <Row label="Value"><input className="form-control form-control-sm" value={attr('value') || ''} onChange={(e) => setAttr('value', e.target.value)} /></Row>
            <Row label="Placeholder"><input className="form-control form-control-sm" value={attr('placeholder') || ''} onChange={(e) => setAttr('placeholder', e.target.value)} /></Row>
            <Row label="Required">
              <input type="checkbox" checked={!!attr('required')} onChange={(e) => setAttr('required', e.target.checked || undefined)} />
            </Row>
          </>
        )}

        {node.tag === 'textarea' && (
          <>
            <Row label="Placeholder"><input className="form-control form-control-sm" value={attr('placeholder') || ''} onChange={(e) => setAttr('placeholder', e.target.value)} /></Row>
            <Row label="Rows"><input type="number" className="form-control form-control-sm" value={attr('rows') || 3} onChange={(e) => setAttr('rows', e.target.value)} /></Row>
          </>
        )}

        {node.tag === 'select' && (
          <Row label="Options" hint="One option per line">
            <textarea className="form-control form-control-sm" rows={4}
              value={(node.children || []).filter(isText).map((c) => c.text).join('\n')}
              onChange={(e) => upd((n) => {
                n.children = e.target.value.split('\n').filter((l) => l.length).map((l) => ({ id: `t${Math.random().toString(36).slice(2, 9)}`, text: l }));
              }, 'Edit options', 'selectopts')} />
          </Row>
        )}

        {(node.tag === 'video' || node.tag === 'iframe' || node.tag === 'source') && (
          <Row label="Source">
            <input className="form-control form-control-sm" value={attr('src') || ''} onChange={(e) => setAttr('src', e.target.value)} />
          </Row>
        )}

        {node.tag === 'form' && (
          <>
            <Row label="Action"><input className="form-control form-control-sm" value={attr('action') || ''} onChange={(e) => setAttr('action', e.target.value)} /></Row>
            <Row label="Method">
              <select className="form-select form-select-sm" value={attr('method') || 'get'} onChange={(e) => setAttr('method', e.target.value)}>
                <option value="get">GET</option><option value="post">POST</option>
              </select>
            </Row>
          </>
        )}
      </Section>

      {/* CMS loop */}
      {isLoop && (
        <Section title="CMS Loop" icon="bi-arrow-repeat">
          <Row label="Collection">
            <select className="form-select form-select-sm" value={node.loop.collection || ''}
              onChange={(e) => upd((n) => { n.loop.collection = e.target.value; }, 'Loop collection')}>
              <option value="">— choose —</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Row>
          <Row label="Limit" hint="0 = all items">
            <input type="number" min="0" className="form-control form-control-sm" value={node.loop.limit || 0}
              onChange={(e) => upd((n) => { n.loop.limit = Math.max(0, parseInt(e.target.value, 10) || 0); }, 'Loop limit', 'looplimit')} />
          </Row>
          <button className="btn-mini w-100 mt-1" onClick={() => openDialog('cms', { collectionId: node.loop.collection || undefined })}>
            <i className="bi bi-database"></i> Manage collections
          </button>
          <div className="opt-note small text-secondary">The loop repeats its children once per CMS item.</div>
        </Section>
      )}

      {/* CMS binding */}
      {!isLoop && (
        <Section title="CMS Binding" icon="bi-link-45deg" defaultOpen={!!node.bind && Object.keys(node.bind).length > 0}>
          {collections.length === 0 ? (
            <div className="opt-note small text-secondary">No collections yet. Create one in the Design panel → CMS.</div>
          ) : (
            <>
              {['text', 'src', 'href', 'alt'].map((k) => (
                <Row key={k} label={`Bind ${k}`}>
                  <select className="form-select form-select-sm" value={node.bind?.[k] || ''}
                    onChange={(e) => upd((n) => {
                      if (!e.target.value) { if (n.bind) delete n.bind[k]; if (n.bind && !Object.keys(n.bind).length) delete n.bind; }
                      else { n.bind = n.bind || {}; n.bind[k] = e.target.value; }
                    }, 'Binding')}>
                    <option value="">(none)</option>
                    {collections.map((c) => (
                      <optgroup key={c.id} label={c.name}>
                        {c.fields.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </Row>
              ))}
              {node.bind?.text && <div className="opt-note small text-secondary">Text is taken from the first loop item while editing.</div>}
            </>
          )}
        </Section>
      )}

      {/* Classes */}
      <Section title={`Classes (${cls.length})`} icon="bi-hash">
        <div className="class-input-row">
          <input
            className="form-control form-control-sm"
            placeholder="Add class… (Enter or ↓ for ideas)"
            list="bss-class-ideas"
            value={classInput}
            onChange={(e) => setClassInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const c = classInput.trim();
                if (!c) return;
                upd((n) => addClass(n, c), 'Add class');
                setClassInput('');
              }
            }}
          />
        </div>
        {cls.length > 0 && (
          <div className="class-chips">
            {cls.map((c) => (
              <span key={c} className="class-chip">
                {c}
                <button onClick={() => upd((n) => removeClass(n, c), 'Remove class')}><i className="bi bi-x"></i></button>
              </span>
            ))}
            <button className="class-chip class-clear" onClick={() => upd((n) => setClasses(n, []), 'Clear classes')}>
              <i className="bi bi-eraser"></i> clear
            </button>
          </div>
        )}
        <ClassPresets onPick={(c) => upd((n) => (classList(n).includes(c) ? removeClass(n, c) : addClass(n, c)), 'Toggle class')} cls={cls} />
      </Section>

      {/* Animations */}
      <Section title="Animations" icon="bi-magic" defaultOpen={!!(node.attrs?.['data-anim'] || node.attrs?.['data-hover'])}>
        <Row label="On scroll">
          <select className="form-select form-select-sm" value={node.attrs?.['data-anim'] || ''}
            onChange={(e) => setAttr('data-anim', e.target.value)}>
            {ENTRANCE_ANIMATIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </Row>
        <Row label="On hover">
          <select className="form-select form-select-sm" value={node.attrs?.['data-hover'] || ''}
            onChange={(e) => setAttr('data-hover', e.target.value)}>
            {HOVER_EFFECTS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </Row>
        {node.tag === 'nav' || node.class?.includes('navbar') ? (
          <Row label="Sticky scroll" hint="Adds .scrolled after N px of scroll">
            <div className="opt-inline">
              <input type="number" className="form-control form-control-sm" placeholder="80"
                value={(attr('data-bss-sticky') || '').replace(/\D/g, '')}
                onChange={(e) => setAttr('data-bss-sticky', e.target.value || undefined)} />
              <span className="small text-secondary">px</span>
            </div>
          </Row>
        ) : null}
      </Section>

      {/* Attributes */}
      <Section title="Attributes" icon="bi-braces" defaultOpen={false}>
        <AttrsEditor node={node} upd={upd} />
      </Section>

      {/* Visibility */}
      <Section title="Visibility" icon="bi-eye" defaultOpen={false}>
        <Row label="Hidden">
          <input type="checkbox" checked={!!node.hidden} onChange={(e) => upd((n) => { n.hidden = e.target.checked || undefined; }, 'Toggle hidden')} />
        </Row>
        <div className="opt-note small text-secondary">Hidden elements are kept in the markup with display:none.</div>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ class presets */

function ClassPresets({ onPick, cls }) {
  const [openGroup, setOpenGroup] = useState('Display');
  return (
    <div className="preset-box">
      <div className="preset-tabs">
        {CLASS_PRESETS.map((g) => (
          <button
            key={g.group}
            className={openGroup === g.group ? 'is-active' : ''}
            onClick={() => setOpenGroup(g.group)}
          >
            {g.group}
          </button>
        ))}
      </div>
      <div className="preset-chips">
        {(CLASS_PRESETS.find((g) => g.group === openGroup)?.items || []).map((c) => (
          <button key={c} className={`chip ${cls.includes(c) ? 'is-on' : ''}`} onClick={() => onPick(c)}>
            {c}
          </button>
        ))}
      </div>
      {openGroup === 'Display' && <SpacingMatrix onPick={onPick} cls={cls} />}
    </div>
  );
}

function SpacingMatrix({ onPick, cls }) {
  const [kind, setKind] = useState('p');
  return (
    <div className="spacing-matrix">
      <div className="opt-chips mb-1">
        <button className={`chip ${kind === 'm' ? 'is-on' : ''}`} onClick={() => setKind('m')}>margin</button>
        <button className={`chip ${kind === 'p' ? 'is-on' : ''}`} onClick={() => setKind('p')}>padding</button>
      </div>
      <table className="spacing-table">
        <thead>
          <tr><th></th>{SPACING_SIZES.map((s) => <th key={s}>{s}</th>)}</tr>
        </thead>
        <tbody>
          {SPACING_SIDES.map((side) => (
            <tr key={side.key || 'all'}>
              <th>{side.label}</th>
              {SPACING_SIZES.map((s) => {
                const c = spacingClass(kind, side.key, s);
                return (
                  <td key={s}>
                    <button className={`space-dot ${cls.includes(c) ? 'is-on' : ''}`} title={c} onClick={() => onPick(c)}>{s === '0' ? '0' : ''}</button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="opt-note small text-secondary">Side × size utilities — click to toggle on the selected element.</div>
    </div>
  );
}

function spacingClass(kind, side, size) {
  return `${kind}${side}-${size}`;
}

/* ------------------------------------------------------------------ attrs editor */

function AttrsEditor({ node, upd }) {
  const entries = Object.entries(node.attrs || {}).filter(([k]) => !k.startsWith('data-bss'));
  const [key, setKey] = useState('');
  const [val, setVal] = useState('');
  return (
    <div className="attrs-editor">
      {entries.map(([k, v]) => (
        <div key={k} className="attr-row">
          <input className="form-control form-control-sm attr-key" value={k} readOnly />
          <input
            className="form-control form-control-sm attr-val"
            value={v === true ? '' : String(v)}
            placeholder={v === true ? '(boolean)' : ''}
            onChange={(e) => upd((n) => {
              if (n.attrs[k] === true) return;
              n.attrs[k] = e.target.value;
            }, `Edit ${k}`, `attr-${k}`)}
          />
          <button className="attr-del" onClick={() => upd((n) => { delete n.attrs[k]; }, 'Remove attribute')}><i className="bi bi-x"></i></button>
        </div>
      ))}
      <div className="attr-row">
        <input className="form-control form-control-sm attr-key" placeholder="name" value={key} onChange={(e) => setKey(e.target.value)} />
        <input className="form-control form-control-sm attr-val" placeholder="value" value={val} onChange={(e) => setVal(e.target.value)} />
        <button className="attr-del" onClick={() => {
          const k = key.trim();
          if (!k) return;
          upd((n) => { n.attrs[k] = val || true; }, 'Add attribute');
          setKey(''); setVal('');
        }}><i className="bi bi-plus"></i></button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ field suggestions */

/** Pages of the current design + the usual link targets. */
function hrefOptions(project) {
  const pages = (project?.pages || []).map((p) => p.slug);
  return [...pages, ...(OPTION_SUGGESTIONS.href || [])];
}

/** Images already used in the design (shortened so the list stays readable). */
function imageOptions(project) {
  const list = (project?.images || []).map((i) => i.src).filter(Boolean);
  return list.slice(0, 40);
}

/** Class-name ideas rendered once as a datalist for the class field. */
export function ClassIdeas() {
  return (
    <datalist id="bss-class-ideas">
      {CLASS_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
    </datalist>
  );
}
