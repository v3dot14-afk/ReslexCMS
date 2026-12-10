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
import { useT } from '../i18n.js';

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
  const t = useT();
  const root = treeRoot();
  const node = root && st.ui.selectedId ? findNode(root, st.ui.selectedId) : null;

  if (!root) return <div className="panel"><div className="panel-empty">{t('opt.noPage')}</div></div>;

  if (!node) {
    return (
      <div className="panel">
        <div className="panel-scroll">
          <div className="opt-none">
            <i className="bi bi-cursor"></i>
            <div className="fw-semibold">{t('opt.nothingSelected')}</div>
            <div className="text-secondary small">{t('opt.nothingSelectedHint')}</div>
            <div className="opt-tips small text-secondary">
              <div><kbd>Ctrl</kbd>+<kbd>Z</kbd> {t('opt.undo')} · <kbd>Ctrl</kbd>+<kbd>D</kbd> {t('opt.duplicate')} · <kbd>Del</kbd> {t('opt.delete')}</div>
              <div>{t('opt.tipInline')}</div>
              <div>{t('opt.tipDrag')}</div>
              <div><kbd>Alt</kbd>+{t('opt.tipAlt')}</div>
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
  const t = useT();
  const [val, setVal] = useState(node.text);
  return (
    <>
      <Section title={t('opt.text')} icon="bi-fonts">
        <textarea
          className="form-control form-control-sm"
          rows={4}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={() => {
            if (val !== node.text) updateNode(node.id, (n) => { n.text = val; }, { label: t('opt.editText') });
          }}
        />
      </Section>
      <Section title={t('opt.wrap')} icon="bi-box" defaultOpen={false}>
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
  const t = useT();
  const cls = classList(node);
  const [classInput, setClassInput] = useState('');

  const upd = (recipe, label = t('opt.editOptions'), coalesce = null) =>
    updateNode(node.id, recipe, { label, coalesce });

  // typing a URL must be one undo step, not one per keystroke
  const setAttr = (name, value) => upd((n) => {
    if (!n.attrs) n.attrs = {};
    if (value === '' || value == null) delete n.attrs[name];
    else n.attrs[name] = value;
  }, `${t('opt.editField')} ${name}`, `attr-${node.id}-${name}`);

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
          <button title={t('opt.duplicate')} onClick={() => import('../store.js').then((s) => s.duplicateSelected())}><i className="bi bi-copy"></i></button>
          <button title={t('opt.delete')} onClick={() => import('../store.js').then((s) => s.deleteSelected())}><i className="bi bi-trash"></i></button>
        </div>
      </div>

      {/* element-specific */}
      <Section title={t('opt.element')} icon="bi-tag">
        <Row label={t('opt.tag')}>
          <select className="form-select form-select-sm" value={node.tag} onChange={(e) => upd((n) => { n.tag = e.target.value; if (VOID_TAGS.has(e.target.value)) n.children = []; }, t('opt.changeTag'))}>
            {TAG_OPTIONS.map((t, i) => <option key={`${t}-${i}`} value={t}>{t}</option>)}
          </select>
        </Row>
        <Row label={t('opt.label')} hint={t('opt.labelHint')}>
          <input className="form-control form-control-sm" value={node.label || ''} placeholder={t('opt.auto')}
            onChange={(e) => upd((n) => { n.label = e.target.value; }, t('opt.renameLabel'), 'label')} />
        </Row>
        <Row label={t('opt.id')}>
          <ValueCombo value={node.attrs?.id || ''} options={ID_SUGGESTIONS} placeholder={node.id}
            title={t('opt.idHint')}
            onChange={(v) => {
              const val = v.trim();
              if (val && !/^[\w-]+$/.test(val)) return;
              upd((n) => { if (val) n.attrs.id = val; else delete n.attrs.id; }, t('opt.editId'), 'id');
            }} />
        </Row>

        {node.tag === 'a' && (
          <>
            <Row label={t('opt.link')}>
              <ValueCombo value={attr('href') ?? ''} options={hrefOptions(st.project)} placeholder={t('opt.linkPlaceholder')}
                title={t('opt.linkHint')}
                onChange={(v) => setAttr('href', v)} />
            </Row>
            <Row label={t('opt.target')}>
              <select className="form-select form-select-sm" value={attr('target') || ''} onChange={(e) => setAttr('target', e.target.value)}>
                <option value="">{t('opt.sameWindow')}</option>
                <option value="_blank">{t('opt.newWindow')}</option>
              </select>
            </Row>
          </>
        )}

        {node.tag === 'img' && (
          <>
            <Row label={t('opt.source')}>
              <div className="opt-inline">
                <ValueCombo value={attr('src') || ''} options={imageOptions(st.project)} placeholder={t('opt.srcPlaceholder')}
                  title={t('opt.srcHint')}
                  onChange={(v) => setAttr('src', v)} />
                <button className="btn-mini" title={t('opt.pickImage')} onClick={() => openDialog('pickImage', { targetId: node.id })}><i className="bi bi-images"></i></button>
              </div>
            </Row>
            <Row label="Alt">
              <input className="form-control form-control-sm" value={attr('alt') || ''} onChange={(e) => setAttr('alt', e.target.value)} />
            </Row>
            <Row label={t('opt.objectFit')}>
              <select className="form-select form-select-sm" value={node.styles?.base?.['object-fit'] || ''} onChange={(e) => upd((n) => {
                if (!e.target.value) delete n.styles.base['object-fit']; else n.styles.base['object-fit'] = e.target.value;
              }, t('opt.objectFit'))}>
                <option value="">{t('opt.noneParen')}</option>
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
            <Row label={t('opt.name')}><input className="form-control form-control-sm" value={attr('name') || ''} onChange={(e) => setAttr('name', e.target.value)} /></Row>
            <Row label={t('opt.value')}><input className="form-control form-control-sm" value={attr('value') || ''} onChange={(e) => setAttr('value', e.target.value)} /></Row>
            <Row label={t('opt.placeholder')}><input className="form-control form-control-sm" value={attr('placeholder') || ''} onChange={(e) => setAttr('placeholder', e.target.value)} /></Row>
            <Row label={t('opt.required')}>
              <input type="checkbox" checked={!!attr('required')} onChange={(e) => setAttr('required', e.target.checked || undefined)} />
            </Row>
          </>
        )}

        {node.tag === 'textarea' && (
          <>
            <Row label={t('opt.placeholder')}><input className="form-control form-control-sm" value={attr('placeholder') || ''} onChange={(e) => setAttr('placeholder', e.target.value)} /></Row>
            <Row label={t('opt.rows')}><input type="number" className="form-control form-control-sm" value={attr('rows') || 3} onChange={(e) => setAttr('rows', e.target.value)} /></Row>
          </>
        )}

        {node.tag === 'select' && (
          <Row label={t('opt.options')} hint={t('opt.optionsHint')}>
            <textarea className="form-control form-control-sm" rows={4}
              value={(node.children || []).filter(isText).map((c) => c.text).join('\n')}
              onChange={(e) => upd((n) => {
                n.children = e.target.value.split('\n').filter((l) => l.length).map((l) => ({ id: `t${Math.random().toString(36).slice(2, 9)}`, text: l }));
              }, t('opt.editOptions'), 'selectopts')} />
          </Row>
        )}

        {(node.tag === 'video' || node.tag === 'iframe' || node.tag === 'source') && (
          <Row label={t('opt.source')}>
            <input className="form-control form-control-sm" value={attr('src') || ''} onChange={(e) => setAttr('src', e.target.value)} />
          </Row>
        )}

        {node.tag === 'form' && (
          <>
            <Row label={t('opt.action')}><input className="form-control form-control-sm" value={attr('action') || ''} onChange={(e) => setAttr('action', e.target.value)} /></Row>
            <Row label={t('opt.method')}>
              <select className="form-select form-select-sm" value={attr('method') || 'get'} onChange={(e) => setAttr('method', e.target.value)}>
                <option value="get">GET</option><option value="post">POST</option>
              </select>
            </Row>
          </>
        )}
      </Section>

      {/* CMS loop */}
      {isLoop && (
        <Section title={t('opt.cmsLoop')} icon="bi-arrow-repeat">
          <Row label={t('opt.collection')}>
            <select className="form-select form-select-sm" value={node.loop.collection || ''}
              onChange={(e) => upd((n) => { n.loop.collection = e.target.value; }, t('opt.loopCollection'))}>
              <option value="">{t('opt.choose')}</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Row>
          <Row label={t('opt.limit')} hint={t('opt.limitHint')}>
            <input type="number" min="0" className="form-control form-control-sm" value={node.loop.limit || 0}
              onChange={(e) => upd((n) => { n.loop.limit = Math.max(0, parseInt(e.target.value, 10) || 0); }, t('opt.loopLimit'), 'looplimit')} />
          </Row>
          <button className="btn-mini w-100 mt-1" onClick={() => openDialog('cms', { collectionId: node.loop.collection || undefined })}>
            <i className="bi bi-database"></i> {t('opt.manageCollections')}
          </button>
          <div className="opt-note small text-secondary">{t('opt.loopNote')}</div>
        </Section>
      )}

      {/* CMS binding */}
      {!isLoop && (
        <Section title={t('opt.cmsBinding')} icon="bi-link-45deg" defaultOpen={!!node.bind && Object.keys(node.bind).length > 0}>
          {collections.length === 0 ? (
            <div className="opt-note small text-secondary">{t('opt.noCollections')}</div>
          ) : (
            <>
              {['text', 'src', 'href', 'alt'].map((k) => (
                <Row key={k} label={`${t('opt.bind')} ${k}`}>
                  <select className="form-select form-select-sm" value={node.bind?.[k] || ''}
                    onChange={(e) => upd((n) => {
                      if (!e.target.value) { if (n.bind) delete n.bind[k]; if (n.bind && !Object.keys(n.bind).length) delete n.bind; }
                      else { n.bind = n.bind || {}; n.bind[k] = e.target.value; }
                    }, t('opt.binding'))}>
                    <option value="">{t('opt.noneParen')}</option>
                    {collections.map((c) => (
                      <optgroup key={c.id} label={c.name}>
                        {c.fields.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </Row>
              ))}
              {node.bind?.text && <div className="opt-note small text-secondary">{t('opt.bindNote')}</div>}
            </>
          )}
        </Section>
      )}

      {/* Classes */}
      <Section title={`${t('opt.classes')} (${cls.length})`} icon="bi-hash">
        <div className="class-input-row">
          <input
            className="form-control form-control-sm"
            placeholder={t('opt.addClass')}
            list="bss-class-ideas"
            value={classInput}
            onChange={(e) => setClassInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const c = classInput.trim();
                if (!c) return;
                upd((n) => addClass(n, c), t('opt.addClassLabel'));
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
                <button onClick={() => upd((n) => removeClass(n, c), t('opt.removeClass'))}><i className="bi bi-x"></i></button>
              </span>
            ))}
            <button className="class-chip class-clear" onClick={() => upd((n) => setClasses(n, []), t('opt.clearClasses'))}>
              <i className="bi bi-eraser"></i> {t('opt.clear')}
            </button>
          </div>
        )}
        <ClassPresets onPick={(c) => upd((n) => (classList(n).includes(c) ? removeClass(n, c) : addClass(n, c)), t('opt.toggleClass'))} cls={cls} t={t} />
      </Section>

      {/* Animations */}
      <Section title={t('opt.animations')} icon="bi-magic" defaultOpen={!!(node.attrs?.['data-anim'] || node.attrs?.['data-hover'])}>
        <Row label={t('opt.onScroll')}>
          <select className="form-select form-select-sm" value={node.attrs?.['data-anim'] || ''}
            onChange={(e) => setAttr('data-anim', e.target.value)}>
            {ENTRANCE_ANIMATIONS.map((a) => <option key={a.value} value={a.value}>{t(a.label)}</option>)}
          </select>
        </Row>
        <Row label={t('opt.onHover')}>
          <select className="form-select form-select-sm" value={node.attrs?.['data-hover'] || ''}
            onChange={(e) => setAttr('data-hover', e.target.value)}>
            {HOVER_EFFECTS.map((a) => <option key={a.value} value={a.value}>{t(a.label)}</option>)}
          </select>
        </Row>
        {node.tag === 'nav' || node.class?.includes('navbar') ? (
          <Row label={t('opt.stickyScroll')} hint={t('opt.stickyHint')}>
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
      <Section title={t('opt.attributes')} icon="bi-braces" defaultOpen={false}>
        <AttrsEditor node={node} upd={upd} />
      </Section>

      {/* Visibility */}
      <Section title={t('opt.visibility')} icon="bi-eye" defaultOpen={false}>
        <Row label={t('opt.hidden')}>
          <input type="checkbox" checked={!!node.hidden} onChange={(e) => upd((n) => { n.hidden = e.target.checked || undefined; }, t('opt.toggleHidden'))} />
        </Row>
        <div className="opt-note small text-secondary">{t('opt.hiddenNote')}</div>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ class presets */

function ClassPresets({ onPick, cls, t }) {
  const [openGroup, setOpenGroup] = useState('preset.Display');
  return (
    <div className="preset-box">
      <div className="preset-tabs">
        {CLASS_PRESETS.map((g) => (
          <button
            key={g.group}
            className={openGroup === g.group ? 'is-active' : ''}
            onClick={() => setOpenGroup(g.group)}
          >
            {t(g.group)}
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
      {openGroup === 'preset.Display' && <SpacingMatrix onPick={onPick} cls={cls} t={t} />}
    </div>
  );
}

function SpacingMatrix({ onPick, cls, t }) {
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
              <th>{t(side.label)}</th>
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
      <div className="opt-note small text-secondary">{t('opt.spacingNote')}</div>
    </div>
  );
}

function spacingClass(kind, side, size) {
  return `${kind}${side}-${size}`;
}

/* ------------------------------------------------------------------ attrs editor */

function AttrsEditor({ node, upd }) {
  const t = useT();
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
            placeholder={v === true ? t('opt.boolean') : ''}
            onChange={(e) => upd((n) => {
              if (n.attrs[k] === true) return;
              n.attrs[k] = e.target.value;
            }, `${t('opt.editField')} ${k}`, `attr-${k}`)}
          />
          <button className="attr-del" onClick={() => upd((n) => { delete n.attrs[k]; }, t('opt.removeAttribute'))}><i className="bi bi-x"></i></button>
        </div>
      ))}
      <div className="attr-row">
        <input className="form-control form-control-sm attr-key" placeholder={t('opt.attrName')} value={key} onChange={(e) => setKey(e.target.value)} />
        <input className="form-control form-control-sm attr-val" placeholder={t('opt.attrValue')} value={val} onChange={(e) => setVal(e.target.value)} />
        <button className="attr-del" onClick={() => {
          const k = key.trim();
          if (!k) return;
          upd((n) => { n.attrs[k] = val || true; }, t('opt.addAttribute'));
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
