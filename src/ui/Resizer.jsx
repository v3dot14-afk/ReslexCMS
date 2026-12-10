// Drag handles for the editor layout: side columns, the split inside the left
// column and the height of the code panel. Sizes persist between sessions.
import { useRef, useCallback } from 'react';
import { useStore, saveLayout, DEFAULT_LAYOUT } from '../store.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * @param {'x'|'y'} axis  which way the handle resizes
 * @param {'left'|'right'|'split'|'editor'} target
 * @param {string} [label] accessible title
 */
export function Resizer({ axis, target, label }) {
  const st = useStore();
  const drag = useRef(null);

  const onPointerDown = useCallback((e) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    const box = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const leftCol = box('.left-col');
    const leftTop = box('.left-top');
    drag.current = {
      startX: e.clientX,
      startY: e.clientY,
      layout: { ...st.ui.layout },
      leftColH: leftCol?.height || 1,
      leftTopH: leftTop?.height || 0,
    };
    document.body.classList.add(axis === 'x' ? 'resizing-x' : 'resizing-y');

    const onMove = (ev) => {
      const d = drag.current;
      if (!d) return;
      const l = d.layout;
      const dx = ev.clientX - d.startX;
      const dy = ev.clientY - d.startY;
      if (target === 'left') {
        saveLayout({ leftWidth: clamp(l.leftWidth + dx, 210, Math.min(520, window.innerWidth * 0.42)) });
      } else if (target === 'right') {
        saveLayout({ rightWidth: clamp(l.rightWidth - dx, 240, Math.min(560, window.innerWidth * 0.45)) });
      } else if (target === 'split') {
        const next = clamp(d.leftTopH + dy, 160, d.leftColH - 150);
        saveLayout({ leftSplit: Number((next / d.leftColH).toFixed(3)) });
      } else if (target === 'editor') {
        saveLayout({ editorHeight: clamp(l.editorHeight - dy, 120, window.innerHeight - 240) });
      }
    };
    const onUp = () => {
      drag.current = null;
      document.body.classList.remove('resizing-x', 'resizing-y');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, [axis, target, st.ui.layout]);

  const reset = () => {
    const key = target === 'left' ? 'leftWidth' : target === 'right' ? 'rightWidth'
      : target === 'split' ? 'leftSplit' : 'editorHeight';
    saveLayout({ [key]: DEFAULT_LAYOUT[key] });
  };

  return (
    <div
      className={`resizer resizer-${axis} resizer-${target}`}
      onPointerDown={onPointerDown}
      onDoubleClick={reset}
      title={label || 'Drag to resize · double-click to reset'}
      role="separator"
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
    />
  );
}
