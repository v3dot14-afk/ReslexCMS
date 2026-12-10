// Style panel — visual CSS editing with responsive breakpoints and hover state.
import { useState } from 'react';
import { useStore, updateNode, setUi, treeRoot } from '../store.js';
import { findNode, BREAKPOINTS } from '../model.js';
import { STYLE_GROUPS } from '../data/styleData.js';
import FontPicker from '../ui/FontPicker.jsx';
import ValueCombo from '../ui/ValueCombo.jsx';
import { VALUE_SUGGESTIONS } from '../data/valueSuggestions.js';
import { useT } from '../i18n.js';

export default function StylePanel() {
  const st = useStore();
  const t = useT();
  const root = treeRoot();
  const node = root && st.ui.selectedId ? findNode(root, st.ui.selectedId) : null;
  const bp = st.ui.styleBp;
  const pseudo = st.ui.stylePseudo;

  if (!node || (node.text && !node.tag)) {
    return (
      <div className="panel">
        <div className="panel-scroll">
          <div className="opt-none">
            <i className="bi bi-palette"></i>
            <div className="fw-semibold">{t('style.noElement')}</div>
            <div className="text-secondary small">{t('style.noElementHint')}</div>
          </div>
        </div>
      </div>
    );
  }

  const styles = node.styles || { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} };
  const current = pseudo === 'hover' ? (styles.hover || {}) : (styles[bp] || {});

  const setProp = (prop, value) => {
    updateNode(node.id, (n) => {
      n.styles = n.styles || { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} };
      const bucket = pseudo === 'hover' ? (n.styles.hover = n.styles.hover || {}) : (n.styles[bp] = n.styles[bp] || {});
      if (value === '' || value == null) delete bucket[prop];
      else bucket[prop] = value;
    }, { label: `Style ${prop}`, coalesce: `style-${node.id}-${bp}-${pseudo}-${prop}` });
  };

  const clearAll = () => {
    updateNode(node.id, (n) => {
      if (pseudo === 'hover') n.styles.hover = {};
      else n.styles[bp] = {};
    }, { label: t('style.clearStyles') });
  };

  const inherited = bp !== 'base';

  return (
    <div className="panel panel-style">
      <div className="style-toolbar">
        <div className="bp-tabs" role="tablist">
          {BREAKPOINTS.map((b) => (
            <button
              key={b.key}
              className={bp === b.key ? 'is-active' : ''}
              title={b.key === 'base' ? t('style.allViewports') : `min-width: ${b.min}px`}
              onClick={() => setUi({ styleBp: b.key })}
            >
              {b.label}
            </button>
          ))}
        </div>
        <div className="pseudo-tabs">
          <button className={pseudo === 'base' ? 'is-active' : ''} onClick={() => setUi({ stylePseudo: 'base' })}>{t('style.base')}</button>
          <button className={pseudo === 'hover' ? 'is-active' : ''} onClick={() => setUi({ stylePseudo: 'hover' })}>:hover</button>
        </div>
      </div>

      <div className="style-current">
        <code>{node.tag}{node.attrs?.id ? '#' + node.attrs.id : ''}{node.class ? '.' + node.class.trim().split(/\s+/)[0] : ''}</code>
        <span className="style-bp-chip">{pseudo === 'hover' ? ':hover' : bp === 'base' ? t('style.allSizes') : `≥ ${BREAKPOINTS.find((b) => b.key === bp).min}px`}</span>
        {inherited && <span className="style-inherit-note">{t('style.editingOverride', { bp })}</span>}
        <button className="style-clear-btn" onClick={clearAll} title={t('style.clearAtBp')}>{t('style.clear')}</button>
      </div>

      <div className="panel-scroll">
        {STYLE_GROUPS.map((g) => (
          <StyleGroup
            key={g.key}
            group={g}
            values={current}
            inheritedValues={bp !== 'base' ? (styles.base || {}) : null}
            onSet={setProp}
          />
        ))}
        <div className="style-footer-note small text-secondary">
          {t('style.footer1')} <code>styles.css</code> {t('style.footer2')}
        </div>
      </div>
    </div>
  );
}

function StyleGroup({ group, values, inheritedValues, onSet }) {
  const t = useT();
  const [open, setOpen] = useState(group.key === 'typography' || group.key === 'spacing');
  return (
    <div className="opt-section">
      <button className="opt-section-head" onClick={() => setOpen(!open)}>
        <i className={`bi bi-chevron-right twisty ${open ? 'open' : ''}`}></i>
        <i className={`bi ${group.icon}`}></i>
        {t(group.name)}
        {countSet(group, values) > 0 && <span className="style-count">{countSet(group, values)}</span>}
      </button>
      {open && (
        <div className="opt-section-body">
          {group.props.map((p) => (
            <PropRow
              key={p.key}
              prop={p}
              value={values[p.key] ?? ''}
              placeholder={inheritedValues ? inheritedValues[p.key] ?? '' : ''}
              onChange={(v) => onSet(p.key, v)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function countSet(group, values) {
  return group.props.filter((p) => values[p.key] != null && values[p.key] !== '').length;
}

function PropRow({ prop, value, placeholder, onChange }) {
  const t = useT();
  const [fontOpen, setFontOpen] = useState(false);
  if (prop.type === 'multi') {
    return <MultiProp prop={prop} value={value} onChange={onChange} />;
  }
  if (prop.fonts) {
    return (
      <div className="style-row style-row-font">
        <span className="style-name" title={prop.key}>{t(prop.label)}</span>
        <div className="style-input-wrap font-field">
          <input
            className="form-control form-control-sm"
            value={value}
            placeholder={placeholder || prop.placeholder || ''}
            onChange={(e) => onChange(e.target.value)}
          />
          <button
            className="font-field-btn"
            title={t('style.pickFont')}
            onClick={() => setFontOpen(true)}
          ><i className="bi bi-chevron-down"></i></button>
          {value && <button className="style-x" title={t('style.clear')} onClick={() => onChange('')}><i className="bi bi-x"></i></button>}
          {fontOpen && (
            <FontPicker
              value={value}
              title={t('style.fontFamily')}
              fitTo="right"
              onChange={(stack) => onChange(stack)}
              onClose={() => setFontOpen(false)}
            />
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="style-row">
      <span className="style-name" title={prop.key}>{t(prop.label)}</span>
      <div className="style-input-wrap">
        {prop.type === 'select' ? (
          <select className="form-select form-select-sm" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">{placeholder || '—'}</option>
            {prop.options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        ) : prop.type === 'color' ? (
          <div className="color-input">
            <input type="color" className="color-swatch"
              value={toHex(value)}
              onChange={(e) => onChange(e.target.value)} />
            <input className="form-control form-control-sm" value={value} placeholder={placeholder || '#000000'}
              onChange={(e) => onChange(e.target.value)} />
            {value && <button className="style-x" onClick={() => onChange('')}><i className="bi bi-x"></i></button>}
          </div>
        ) : (
          <div className="style-text-wrap">
            {VALUE_SUGGESTIONS[prop.key] ? (
              <ValueCombo
                value={value}
                options={VALUE_SUGGESTIONS[prop.key]}
                placeholder={placeholder || prop.placeholder || ''}
                onChange={onChange}
                title={t('style.readyValues', { prop: t(prop.label).toLowerCase() })}
              />
            ) : (
              <input
                className="form-control form-control-sm"
                value={value}
                placeholder={placeholder || prop.placeholder || ''}
                onChange={(e) => onChange(e.target.value)}
              />
            )}
            {value && <button className="style-x" onClick={() => onChange('')}><i className="bi bi-x"></i></button>}
          </div>
        )}
      </div>
    </div>
  );
}


function MultiProp({ prop, value, onChange }) {
  const t = useT();
  // value like "16px 20px" — we edit side inputs using shorthand-ish fields:
  // top right bottom left as individual custom props is complex; instead edit shorthand directly
  return (
    <div className="style-row">
      <span className="style-name">{t(prop.label)}</span>
      <div className="style-input-wrap">
        <input
          className="form-control form-control-sm"
          value={value}
          placeholder={t('style.multiPlaceholder')}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && <button className="style-x" onClick={() => onChange('')}><i className="bi bi-x"></i></button>}
      </div>
    </div>
  );
}

function toHex(v) {
  if (!v) return '#ffffff';
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return '#' + v.slice(1).split('').map((c) => c + c).join('');
  }
  return '#ffffff';
}
