'use strict';
/**
 * Разметка заметок Reslex PIM (та же, что в Android-приложении):
 * # заголовки, **жирный**, *курсив*, ~~зачёркнутый~~, ++подчёркнутый++, ==маркер==, [текст]{.red} — цвет,
 * `код`, ```блок кода```, [ссылка](https://…), ![подпись](att:id) — картинка-вложение,
 * - список, 1. нумерованный, - [ ] / - [x] чек-лист, > цитата, --- линия, таблицы |a|b|.
 *
 * Md.render(text)  → безопасный HTML (всё экранируется, разрешены только http(s)/mailto/tel ссылки);
 * Md.fromDom(root) → Markdown из содержимого визуального редактора (обратное преобразование).
 */
(function () {
  const COLORS = { red: '#E53935', orange: '#F57C00', green: '#43A047', blue: '#1E88E5', purple: '#8E24AA', gray: '#757575' };
  const COLOR_NAMES = { red: 'Красный', orange: 'Оранжевый', green: 'Зелёный', blue: 'Синий', purple: 'Фиолетовый', gray: 'Серый' };

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function safeUrl(u) {
    const s = String(u).trim();
    if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
    if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return 'https://' + s;
    return null;
  }

  /** Поиск закрывающего маркера в пределах строки. */
  function findClose(s, mk, from) {
    const i = s.indexOf(mk, from);
    return i;
  }

  function inline(s) {
    let out = '';
    let i = 0;
    let plain = '';
    const flush = () => { if (plain) { out += esc(plain); plain = ''; } };
    while (i < s.length) {
      const ch = s[i];
      // экранирование \*
      if (ch === '\\' && i + 1 < s.length && /[\\`*_~=+\[\]{}()#>|!-]/.test(s[i + 1])) { plain += s[i + 1]; i += 2; continue; }
      const pairs = [['**', 'strong'], ['~~', 's'], ['++', 'u'], ['==', 'mark']];
      let matched = false;
      for (const [mk, tag] of pairs) {
        if (s.startsWith(mk, i)) {
          const end = findClose(s, mk, i + 2);
          if (end >= i + 3) {
            flush();
            out += `<${tag}>${inline(s.slice(i + 2, end))}</${tag}>`;
            i = end + 2; matched = true;
          }
          break;
        }
      }
      if (matched) continue;
      if (ch === '*' && s[i + 1] !== ' ' && s[i + 1] !== '*') {
        const end = s.indexOf('*', i + 1);
        if (end >= i + 2) { flush(); out += `<em>${inline(s.slice(i + 1, end))}</em>`; i = end + 1; continue; }
      }
      if (ch === '`') {
        const end = s.indexOf('`', i + 1);
        if (end >= i + 2) { flush(); out += `<code>${esc(s.slice(i + 1, end))}</code>`; i = end + 1; continue; }
      }
      if (ch === '!' && s[i + 1] === '[') {
        const m = /^!\[([^\]]*)]\(([^)\s]+)\)(\{([^}\n]*)\})?/.exec(s.slice(i));
        if (m) {
          flush();
          const src = m[2];
          // {width=50%} — ширина картинки в процентах ширины текста (как в приложении)
          const wm = /(^|\s)width\s*=\s*(\d{1,3})%/.exec(m[4] || '');
          const w = wm ? Math.min(100, +wm[2]) : 0;
          const size = w > 0 ? ` data-width="${w}" style="width:${w}%"` : '';
          if (src.startsWith('att:')) out += `<img class="md-img" data-att="${esc(src.slice(4))}" alt="${esc(m[1])}" title="${esc(m[1])}"${size}>`;
          else out += `<span class="md-img-ext">▣ ${esc(m[1] || src)}</span>`;
          i += m[0].length; continue;
        }
      }
      if (ch === '[') {
        const cm = /^\[([^\[\]\n]*)]\{\.(\w+)}/.exec(s.slice(i));
        if (cm && COLORS[cm[2]]) {
          flush();
          out += `<span class="md-c" data-color="${cm[2]}" style="color:${COLORS[cm[2]]}">${inline(cm[1])}</span>`;
          i += cm[0].length; continue;
        }
        const lm = /^\[([^\]]*)]\(([^)\s]+)\)/.exec(s.slice(i));
        if (lm) {
          flush();
          const u = safeUrl(lm[2]);
          out += u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${inline(lm[1])}</a>` : esc(lm[0]);
          i += lm[0].length; continue;
        }
      }
      // голые ссылки
      if ((ch === 'h' || ch === 'w') && (i === 0 || /[\s(]/.test(s[i - 1]))) {
        const um = /^(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]|www\.[^\s<>()]+[^\s<>().,;:!?'"])/.exec(s.slice(i));
        if (um) {
          flush();
          const u = safeUrl(um[1]);
          out += `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(um[1])}</a>`;
          i += um[1].length; continue;
        }
      }
      plain += ch; i++;
    }
    flush();
    return out;
  }

  const tableSep = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
  // ячейки строки таблицы; «\|» — вертикальная черта внутри ячейки
  const splitRow = l => {
    let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
    return t.split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  };
  const alignOf = spec => { const s = spec.trim(); const l = s.startsWith(':'), r = s.endsWith(':'); return l && r ? 'center' : r ? 'right' : l ? 'left' : ''; };
  const alignAttr = a => a ? ` style="text-align:${a}"` : '';

  function render(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    let html = '';
    let i = 0;
    let list = null; // 'ul' | 'ol' | 'check'
    const closeList = () => { if (list) { html += list === 'ol' ? '</ol>' : '</ul>'; list = null; } };
    const openList = kind => { if (list !== kind) { closeList(); html += kind === 'ol' ? '<ol>' : kind === 'check' ? '<ul class="md-check">' : '<ul>'; list = kind; } };
    while (i < lines.length) {
      const line = lines[i];
      const t = line.trim();
      if (t.startsWith('```')) {
        closeList();
        const lang = t.slice(3).trim();
        const buf = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) buf.push(lines[i++]);
        i++;
        html += `<pre data-lang="${esc(lang)}"><code>${esc(buf.join('\n'))}</code></pre>`;
        continue;
      }
      if (t.startsWith('|') && i + 1 < lines.length && tableSep.test(lines[i + 1].trim())) {
        closeList();
        const head = splitRow(t);
        const aligns = splitRow(lines[i + 1]).map(alignOf);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) { if (!tableSep.test(lines[i].trim())) rows.push(splitRow(lines[i])); i++; }
        const cols = Math.max(head.length, ...rows.map(r => r.length));
        const idx = Array.from({ length: cols }, (_, k) => k);
        html += '<table><thead><tr>' + idx.map(k => `<th${alignAttr(aligns[k])}>${inline(head[k] || '')}</th>`).join('') + '</tr></thead><tbody>' +
          rows.map(r => '<tr>' + idx.map(k => `<td${alignAttr(aligns[k])}>${inline(r[k] || '')}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
        continue;
      }
      let m;
      if (!t) { closeList(); html += ''; i++; continue; }
      if ((m = /^(#{1,6})\s+(.*)$/.exec(t))) { closeList(); html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; i++; continue; }
      if (/^([-*_])\1{2,}\s*$/.test(t)) { closeList(); html += '<hr>'; i++; continue; }
      if ((m = /^[-*+]\s+\[([ xX])]\s?(.*)$/.exec(t))) {
        openList('check');
        const done = m[1] !== ' ';
        html += `<li class="${done ? 'done' : ''}" data-line="${i}"><span class="md-box" contenteditable="false">${done ? '☑' : '☐'}</span>${inline(m[2])}</li>`;
        i++; continue;
      }
      if ((m = /^[-*+]\s+(.*)$/.exec(t))) { openList('ul'); html += `<li>${inline(m[1])}</li>`; i++; continue; }
      if ((m = /^(\d+)[.)]\s+(.*)$/.exec(t))) { openList('ol'); html += `<li>${inline(m[2])}</li>`; i++; continue; }
      if (t.startsWith('>')) {
        closeList();
        const buf = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) buf.push(inline(lines[i++].trim().replace(/^>\s?/, '')));
        html += `<blockquote>${buf.join('<br>')}</blockquote>`;
        continue;
      }
      closeList();
      html += `<p>${inline(line)}</p>`;
      i++;
    }
    closeList();
    return html;
  }

  // ---------------- HTML → Markdown ----------------

  function escMd(s) { return s.replace(/\u00a0/g, ' '); }

  function inlineMd(node) {
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out += escMd(n.nodeValue); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toLowerCase();
      const inner = () => inlineMd(n);
      const wrap = (mk, s) => { const v = s.trim() ? s : ''; if (!v) return s; const lead = v.match(/^\s*/)[0]; const trail = v.match(/\s*$/)[0]; return lead + mk + v.trim() + mk + trail; };
      switch (tag) {
        case 'b': case 'strong': out += wrap('**', inner()); break;
        case 'i': case 'em': out += wrap('*', inner()); break;
        case 's': case 'strike': case 'del': out += wrap('~~', inner()); break;
        case 'u': case 'ins': out += wrap('++', inner()); break;
        case 'mark': out += wrap('==', inner()); break;
        case 'code': out += '`' + n.textContent + '`'; break;
        case 'br': out += '\n'; break;
        case 'img': {
          if (n.dataset.att) out += `![${(n.getAttribute('alt') || '').replace(/[\]\n]/g, ' ')}](att:${n.dataset.att})` + (+n.dataset.width > 0 ? `{width=${+n.dataset.width}%}` : '');
          break;
        }
        case 'a': {
          const href = n.getAttribute('href') || '';
          const txt = inner();
          out += txt === href || ('https://' + txt) === href ? txt : `[${txt}](${href})`;
          break;
        }
        case 'span': case 'font': {
          const color = n.dataset.color || colorKey(n.style.color || n.getAttribute('color') || '');
          if (n.classList.contains('md-box')) break;
          out += color ? `[${inner()}]{.${color}}` : inner();
          break;
        }
        default: out += inner();
      }
    }
    return out;
  }

  function colorKey(css) {
    if (!css) return null;
    const probe = document.createElement('span');
    probe.style.color = css;
    const norm = probe.style.color;
    for (const [k, hex] of Object.entries(COLORS)) {
      probe.style.color = hex;
      if (probe.style.color === norm) return k;
    }
    return null;
  }

  function blockMd(root) {
    const out = [];
    const pushInline = s => { s.split('\n').forEach(l => out.push(l)); };
    for (const n of root.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue.trim()) pushInline(escMd(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) { out.push('#'.repeat(+tag[1]) + ' ' + inlineMd(n).replace(/\n/g, ' ').trim()); continue; }
      switch (tag) {
        case 'p': case 'div': {
          if (n.querySelector('p,div,ul,ol,table,pre,blockquote,h1,h2,h3,h4,h5,h6')) { out.push(...blockMd(n)); break; }
          const s = inlineMd(n);
          pushInline(s.replace(/\n$/, ''));
          break;
        }
        case 'hr': out.push('---'); break;
        case 'pre': {
          out.push('```' + (n.dataset.lang || ''));
          n.textContent.replace(/\n$/, '').split('\n').forEach(l => out.push(l));
          out.push('```');
          break;
        }
        case 'blockquote': inlineMd(n).split('\n').forEach(l => out.push('> ' + l)); break;
        case 'ul': case 'ol': {
          let k = 1;
          for (const li of n.children) {
            if (li.tagName.toLowerCase() !== 'li') continue;
            const box = li.querySelector('.md-box');
            const text = inlineMd(li).replace(/\n/g, ' ').trim();
            if (box || n.classList.contains('md-check')) out.push(`- [${li.classList.contains('done') || (box && box.textContent === '☑') ? 'x' : ' '}] ` + text);
            else if (tag === 'ol') out.push(`${k++}. ` + text);
            else out.push('- ' + text);
          }
          break;
        }
        case 'table': {
          const rows = [...n.querySelectorAll('tr')].map(tr => [...tr.children].map(td => inlineMd(td).replace(/\n/g, ' ').replace(/\|/g, '\\|').trim()));
          if (rows.length) {
            const w = Math.max(...rows.map(r => r.length));
            const norm = r => '| ' + Array.from({ length: w }, (_, i) => r[i] || '').join(' | ') + ' |';
            out.push(norm(rows[0]));
            const first = n.querySelector('tr');
            const al = k => { const c = first && first.children[k]; const a = c ? (c.style.textAlign || c.getAttribute('align') || '') : ''; return a === 'center' ? ':---:' : a === 'right' ? '---:' : a === 'left' ? ':---' : '---'; };
            out.push('|' + Array.from({ length: w }, (_, k) => al(k)).join('|') + '|');
            rows.slice(1).forEach(r => out.push(norm(r)));
          }
          break;
        }
        case 'br': out.push(''); break;
        default: pushInline(inlineMd(n));
      }
    }
    return out;
  }

  function fromDom(root) {
    const lines = blockMd(root);
    // не больше одной пустой строки подряд, без пустых строк в конце
    const res = [];
    for (const l of lines) { if (l.trim() === '' && res.length && res[res.length - 1].trim() === '') continue; res.push(l.replace(/\s+$/, '')); }
    while (res.length && !res[res.length - 1].trim()) res.pop();
    return res.join('\n');
  }

  /** Короткий текст без разметки — для списков и поиска. */
  function plain(text) {
    return String(text || '')
      .replace(/!\[([^\]]*)]\([^)]*\)/g, '▣ $1')
      .replace(/\[([^\]]*)]\{\.\w+}/g, '$1')
      .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
      .replace(/^\s*[-*+]\s+\[[ xX]]\s?/gm, '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/(\*\*|~~|\+\+|==|`)/g, '')
      .replace(/^\s*[-*+>]\s+/gm, '')
      .replace(/\|/g, ' ');
  }

  window.Md = { render, fromDom, plain, esc, COLORS, COLOR_NAMES };
})();
