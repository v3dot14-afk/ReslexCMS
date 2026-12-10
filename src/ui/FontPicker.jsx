// Font family picker: installed system fonts, web fonts and free text — with a
// live sample of every family and one-click "use on the selected element".
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, getState, toast } from '../store.js';
import { useT, t_ } from '../i18n.js';
import {
  WEB_FONT_STACK, DESKTOP_FONTS, GENERIC_FAMILIES, detectLocalFonts, familyStack, splitFamilies,
} from '../data/fontData.js';

const GROUPS = [
  { key: 'installed', label: 'fontGroup.Installed', icon: 'bi-laptop' },
  { key: 'web', label: 'fontGroup.Web fonts', icon: 'bi-globe2' },
  { key: 'system', label: 'fontGroup.System', icon: 'bi-cpu' },
  { key: 'generic', label: 'fontGroup.Generic', icon: 'bi-type' },
];

export default function FontPicker({ value, onChange, onClose, title, fitTo = 'left' }) {
  const st = useStore();
  const t = useT();
  const headTitle = title || t('style.fontFamily');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('installed');
  const [installed, setInstalled] = useState(null);
  const [custom, setCustom] = useState('');
  const [flipUp, setFlipUp] = useState(false);
  const [maxH, setMaxH] = useState(null);
  const boxRef = useRef(null);

  // fit the menu into the space around the field: open upwards near the bottom
  // of the window and shrink the list instead of running off the screen.
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const anchor = el.parentElement?.getBoundingClientRect();
      if (!anchor) return;
      const roomBelow = window.innerHeight - anchor.bottom - 12;
      const roomAbove = anchor.top - 12;
      const up = roomAbove > roomBelow;
      setFlipUp(up && roomAbove > 240);
      setMaxH(Math.max(240, Math.min(window.innerHeight - 24, up ? roomAbove : roomBelow)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) onClose?.(); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onClose]);

  // which fonts this machine actually has (canvas metrics, once per open)
  useEffect(() => {
    const id = setTimeout(() => {
      const found = detectLocalFonts();
      setInstalled(found);
      // nothing usable installed here → open on the web font list instead of an empty tab
      if (found.length < 4) setGroup((g) => (g === 'installed' ? 'web' : g));
    }, 30);
    return () => clearTimeout(id);
  }, []);

  const lists = useMemo(() => ({
    installed: installed || [],
    web: WEB_FONT_STACK,
    system: DESKTOP_FONTS.filter((f) => !(installed || []).includes(f)),
    generic: GENERIC_FAMILIES,
  }), [installed]);

  const pool = q.trim()
    ? Array.from(new Set(Object.values(lists).flat()))
    : lists[group] || [];
  const needle = q.trim().toLowerCase();
  const items = needle ? pool.filter((f) => f.toLowerCase().includes(needle)) : pool;
  const current = splitFamilies(value)[0] || '';

  const apply = (family, everywhere = false) => {
    const stack = familyStack(family);
    if (everywhere) applyToSelection(stack);
    else onChange?.(stack);
    onClose?.();
  };

  return (
    <div
      className={`font-picker ${fitTo === 'right' ? 'is-right' : ''} ${flipUp ? 'is-up' : ''}`}
      style={maxH ? { maxHeight: `${maxH}px`, '--picker-max': `${maxH - 86}px` } : undefined}
      data-max-h={maxH || ''}
      ref={boxRef}
    >
      <div className="font-picker-head">
        <i className="bi bi-fonts"></i>
        <span>{headTitle}</span>
        <button className="modal-x" onClick={onClose} title={t('ok.close')}><i className="bi bi-x-lg"></i></button>
      </div>
      <input
        className="form-control form-control-sm"
        autoFocus
        placeholder={t('font.search')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && q.trim()) {
            const exact = items.find((f) => f.toLowerCase() === needle);
            setCustom('');
            apply(exact || q.trim());
          }
        }}
      />
      <div className="font-picker-tabs">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            className={group === g.key && !needle ? 'is-active' : ''}
            onClick={() => { setGroup(g.key); setQ(''); }}
            title={g.key === 'installed' && installed ? t('font.installedCount', { n: installed.length }) : t(g.label)}
          >
            <i className={`bi ${g.icon}`}></i> {t(g.label)}
          </button>
        ))}
      </div>
      {group === 'installed' && installed && !installed.length && !needle && (
        <div className="font-picker-note">
          {t('font.noLocal')}
        </div>
      )}
      <div className="font-picker-list">
        {items.map((f) => (
          <button
            key={f}
            className={`font-row ${current === f ? 'is-active' : ''}`}
            onClick={() => apply(f)}
            title={t('font.use', { name: f })}
          >
            <span className="font-row-name" style={{ fontFamily: familyStack(f) }}>{f}</span>
            <span className="font-row-sample" style={{ fontFamily: familyStack(f) }}>Ag</span>
            {current === f && <i className="bi bi-check2"></i>}
          </button>
        ))}
        {!items.length && (
          <div className="font-picker-note">
            {needle ? t('font.nothingMatches', { q }) : t('font.emptyGroup')}
            {!needle && group !== 'web' && (
              <button className="btn-mini mt-1" onClick={() => setGroup('web')}>
                <i className="bi bi-globe2"></i> {t('font.showWeb')}
              </button>
            )}
          </div>
        )}
      </div>
      {!st.ui.selectedId && (
        <div className="font-picker-hint">
          {t('font.appliesAll')}
        </div>
      )}
      <div className="font-picker-foot">
        <div className="font-picker-custom">
          <input
            className="form-control form-control-sm"
            placeholder={t('font.customPlaceholder')}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) apply(custom.trim()); }}
          />
          <button className="btn-mini" disabled={!custom.trim()} onClick={() => apply(custom.trim())}>{t('font.useBtn')}</button>
        </div>
        {st.ui.selectedId && (
          <div className="font-picker-apply">
            <button className="btn-mini w-100" onClick={() => apply(current || q || 'Inter', true)}>
              <i className="bi bi-brush"></i> {t('font.applySelected')}
            </button>
            <div className="font-picker-hint">
              {t('font.applyNote')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Set font-family on every selected element (one undo step). */
export function applyToSelection(stack) {
  const s = getState();
  const ids = s.ui.selectedIds?.length ? s.ui.selectedIds : (s.ui.selectedId ? [s.ui.selectedId] : []);
  if (!ids.length) {
    toast(t_('font.selectFirst'), 'info');
    return;
  }
  const targets = ids.filter((id) => id);
  import('../store.js').then(({ updateNodeBatch }) => {
    updateNodeBatch(ids, (n) => {
      n.styles = n.styles || { base: {}, hover: {}, sm: {}, md: {}, lg: {}, xl: {}, xxl: {} };
      n.styles.base = n.styles.base || {};
      n.styles.base['font-family'] = stack;
    }, 'Font family');
    toast(t_('font.applied', { n: targets.length }), 'success', 2000);
  });
}
