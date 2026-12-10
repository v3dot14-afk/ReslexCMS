// Text field + a small "ready-made values" dropdown. Typing is always allowed.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export default function ValueCombo({
  value,
  options = [],
  placeholder,
  onChange,
  className = 'form-control form-control-sm',
  title = 'Ready-made values',
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [flipUp, setFlipUp] = useState(false);
  const boxRef = useRef(null);

  // keep the list on screen: open upwards when there is no room below
  useLayoutEffect(() => {
    if (!open) return;
    const el = boxRef.current?.querySelector('.value-combo-list');
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 6 && r.top > window.innerHeight - r.bottom) setFlipUp(true);
    else setFlipUp(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => String(o).toLowerCase().includes(needle));
  }, [options, q]);

  return (
    <div className="value-combo" ref={boxRef}>
      <input
        className={className}
        value={value ?? ''}
        placeholder={placeholder || ''}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); setOpen(false); }
          if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
        }}
        onFocus={() => { if (!open) { setQ(''); setOpen(true); } }}
      />
      <button
        type="button"
        className="value-combo-btn"
        title={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => { setQ(''); setOpen((v) => !v); }}
      ><i className={`bi ${open ? 'bi-chevron-up' : 'bi-chevron-down'}`}></i></button>
      {open && (
        <div className={`value-combo-list ${flipUp ? 'is-up' : ''}`}>
          <input
            className="form-control form-control-sm value-combo-filter"
            placeholder="Filter…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus={list.length > 8}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && list[0]) { onChange(String(list[0])); setOpen(false); }
              if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
            }}
          />
          <div className="value-combo-scroll">
            {list.map((o) => (
              <button
                type="button"
                key={String(o)}
                className={`value-combo-item ${String(o) === String(value ?? '') ? 'is-active' : ''}`}
                onClick={() => { onChange(String(o)); setOpen(false); }}
                title={String(o)}
              >{String(o)}</button>
            ))}
            {!list.length && <div className="value-combo-empty">No match — keep typing your own value</div>}
          </div>
        </div>
      )}
    </div>
  );
}
