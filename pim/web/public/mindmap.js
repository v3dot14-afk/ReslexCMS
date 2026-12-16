'use strict';
/**
 * Карты мыслей в веб-версии — просмотр (редактирование — в Android-приложении).
 * Раскладка и палитры повторяют MindCanvas.kt: корень по центру, ветви 1-го уровня — плашки цвета ветви,
 * глубже — подчёркнутый текст; связи — кривые Безье.
 */
window.MindMapView = (() => {
  const PALETTES = [
    ['#C21020', ['#E8590C', '#F08C00', '#2F9E44', '#1971C2', '#6741D9', '#C2255C', '#0C8599', '#5C940D']],
    ['#343A40', ['#E03131', '#F76707', '#F59F00', '#37B24D', '#1C7ED6', '#7048E8', '#AE3EC9', '#12B886']],
    ['#495057', ['#FFA8A8', '#FFC078', '#FFE066', '#8CE99A', '#74C0FC', '#B197FC', '#FAA2C1', '#66D9E8']],
    ['#0B3954', ['#0B7285', '#1864AB', '#0CA678', '#3B5BDB', '#1098AD', '#5C7CFA', '#099268', '#4263EB']],
    ['#C21020', ['#343A40', '#495057', '#5C677D', '#212529', '#6C757D', '#3D4451', '#525A66', '#2B3036']],
  ];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  let ctx2d = null;
  function measure(text, font) {
    if (!ctx2d) ctx2d = document.createElement('canvas').getContext('2d');
    ctx2d.font = font;
    return ctx2d.measureText(text).width;
  }

  function tree(m) {
    const byParent = new Map();
    for (const n of m.nodes) { if (!byParent.has(n.parentId)) byParent.set(n.parentId, []); byParent.get(n.parentId).push(n); }
    const root = (byParent.get('') || [])[0];
    return { root, kids: id => byParent.get(id) || [] };
  }

  /** Раскладка: [{n, x, y, w, h, depth, color, side}] + связи + границы. */
  function layout(m, maxDepth = 99) {
    const { root, kids } = tree(m);
    if (!root) return null;
    const [rootColor, branches] = PALETTES[m.style] || PALETTES[0];
    const label = n => (n.icon ? n.icon + ' ' : '') + (n.text || '…');
    const F = d => d === 0 ? '600 17px Inter, sans-serif' : d === 1 ? '600 14px Inter, sans-serif' : '400 13px Inter, sans-serif';
    const size = (n, d) => {
      const w = Math.min(260, measure(label(n), F(d))) + (d <= 1 ? (d === 0 ? 32 : 22) : 8);
      return { w, h: d === 0 ? 40 : d === 1 ? 30 : 24 };
    };
    const GAPX = 36, GAPY = 8;
    const boxes = [], edges = [];
    const visited = new Set();
    // высота поддерева
    const hcache = new Map();
    function subH(n, d) {
      if (hcache.has(n.id)) return hcache.get(n.id);
      const ch = d < maxDepth ? kids(n.id) : [];
      const own = size(n, d).h;
      const h = ch.length ? Math.max(own, ch.reduce((s, c) => s + subH(c, d + 1), 0) + GAPY * (ch.length - 1)) : own;
      hcache.set(n.id, h);
      return h;
    }
    function place(n, d, x, top, side, color) {
      if (visited.has(n.id) || d > 60) return null;
      visited.add(n.id);
      const s = size(n, d), H = subH(n, d);
      const cy = top + H / 2;
      const bx = side > 0 ? x : x - s.w;
      const box = { n, x: bx, y: cy - s.h / 2, w: s.w, h: s.h, depth: d, color, side, label: label(n), font: F(d) };
      boxes.push(box);
      const ch = d < maxDepth ? kids(n.id) : [];
      let t = top + (H - (ch.reduce((a, c) => a + subH(c, d + 1), 0) + GAPY * Math.max(0, ch.length - 1))) / 2;
      for (const c of ch) {
        const ccol = c.color >= 0 && c.color < branches.length ? branches[c.color] : color;
        const cb = place(c, d + 1, side > 0 ? bx + s.w + GAPX : bx - GAPX, t, side, ccol);
        if (cb) edges.push({ a: box, b: cb, color: cb.color, depth: d + 1 });
        t += subH(c, d + 1) + GAPY;
      }
      return box;
    }
    const first = d0 => (maxDepth >= 1 ? kids(root.id) : []);
    const top = first();
    // сбалансированная раскладка (layout 0): ветви поочерёдно направо/налево по высоте; иначе — всё вправо
    const right = [], left = [];
    let hr = 0, hl = 0;
    top.forEach((c, i) => {
      if (m.layout !== 0 || hr <= hl) { right.push([c, i]); hr += subH(c, 1) + GAPY; } else { left.push([c, i]); hl += subH(c, 1) + GAPY; }
    });
    const rs = size(root, 0);
    const rootBox = { n: root, x: -rs.w / 2, y: -rs.h / 2, w: rs.w, h: rs.h, depth: 0, color: root.color >= 0 && root.color < branches.length ? branches[root.color] : rootColor, side: 0, label: label(root), font: F(0) };
    boxes.push(rootBox);
    visited.add(root.id);
    for (const [arr, side, total] of [[right, 1, hr], [left, -1, hl]]) {
      let t = -(total - GAPY) / 2;
      for (const [c, i] of arr) {
        const col = c.color >= 0 && c.color < branches.length ? branches[c.color] : branches[i % branches.length];
        const b = place(c, 1, side > 0 ? rs.w / 2 + GAPX * 1.4 : -rs.w / 2 - GAPX * 1.4, t, side, col);
        if (b) edges.push({ a: rootBox, b, color: col, depth: 1 });
        t += subH(c, 1) + GAPY;
      }
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of boxes) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
    return { boxes, edges, bounds: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  }

  /** SVG-строка карты. opts: {maxDepth, dark, interactive}. */
  function svg(m, opts = {}) {
    const L = layout(m, opts.maxDepth ?? 99);
    if (!L) return '<div class="muted small">Пустая карта</div>';
    const pad = 24;
    const { x, y, w, h } = L.bounds;
    const text = opts.dark ? '#ECE6EA' : '#1C1B1F';
    const parts = [];
    for (const e of L.edges) {
      const { a, b } = e;
      const side = b.side;
      const sx = side > 0 ? a.x + a.w - (a.depth === 0 ? a.w * 0.1 : 0) : a.x + (a.depth === 0 ? a.w * 0.1 : 0);
      const sy = a.depth >= 2 ? a.y + a.h : a.y + a.h / 2;
      const ex = side > 0 ? b.x : b.x + b.w;
      const ey = b.depth >= 2 ? b.y + b.h : b.y + b.h / 2;
      const mx = (sx + ex) / 2;
      const sw = e.depth === 1 ? 4 : e.depth === 2 ? 2.5 : 1.8;
      parts.push(`<path d="M${sx},${sy} C${mx},${sy} ${mx},${ey} ${ex},${ey}" fill="none" stroke="${e.color}" stroke-width="${sw}" stroke-linecap="round"/>`);
    }
    for (const b of L.boxes) {
      const ref = b.n.ref ? ` data-ref="${esc(b.n.ref)}" style="cursor:pointer"` : '';
      const tip = b.n.note ? `<title>${esc(b.n.note)}</title>` : '';
      const lbl = esc(b.label.length > 40 ? b.label.slice(0, 39) + '…' : b.label);
      if (b.depth <= 1) {
        const fg = lum(b.color) > 0.6 ? '#1C1B1F' : '#fff';
        parts.push(`<g${ref}>${tip}<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4" fill="${b.color}"/>` +
          `<text x="${b.x + b.w / 2}" y="${b.y + b.h / 2}" fill="${fg}" text-anchor="middle" dominant-baseline="central" style="font:${b.font}">${lbl}${b.n.ref ? ' ↗' : ''}</text></g>`);
      } else {
        parts.push(`<g${ref}>${tip}<line x1="${b.x}" y1="${b.y + b.h}" x2="${b.x + b.w}" y2="${b.y + b.h}" stroke="${b.color}" stroke-width="2" stroke-linecap="round"/>` +
          `<text x="${b.x + 4}" y="${b.y + b.h / 2 + 1}" fill="${text}" dominant-baseline="central" style="font:${b.font}">${lbl}${b.n.ref ? ' ↗' : ''}</text></g>`);
      }
    }
    return `<svg class="mindmap-svg" viewBox="${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  }

  /** Структура (оглавление) карты. */
  function outline(m) {
    const { root, kids } = tree(m);
    if (!root) return '';
    const seen = new Set();
    const walk = (n, d) => {
      if (seen.has(n.id) || d > 60) return '';
      seen.add(n.id);
      const ch = kids(n.id);
      const self = `<li${n.ref ? ` data-ref="${esc(n.ref)}" class="mm-link"` : ''}>${esc((n.icon ? n.icon + ' ' : '') + n.text)}${n.note ? `<div class="small muted">${esc(n.note)}</div>` : ''}`;
      return self + (ch.length ? '<ul>' + ch.map(c => walk(c, d + 1)).join('') + '</ul>' : '') + '</li>';
    };
    return '<ul class="mm-outline">' + walk(root, 0) + '</ul>';
  }

  function count(m) { return m.nodes.length; }

  return { svg, outline, layout, count, PALETTES };
})();
