'use strict';
/* Визуальный (WYSIWYG) редактор заметок с переключением на код Markdown. */
(() => {
  const R = window.__R;
  const { $, $$, esc } = R;

  /**
   * mount — контейнер; value — текст Markdown; onChange(md) — при каждом изменении (с задержкой).
   * opts.onImage() → Promise<{id,name}|null> — вставка картинки-вложения.
   */
  function mdEditor(mount, value, onChange, opts = {}) {
    let mode = R.S.editorMode === 'md' ? 'md' : 'wysiwyg';
    let current = value || '';
    let timer = null;
    mount.innerHTML = `
      <div class="md-toolbar" role="toolbar" aria-label="Форматирование">
        <button type="button" data-c="h" title="Заголовок (H1 → H2 → H3 → текст)">H</button>
        <button type="button" data-c="bold" title="Жирный (Ctrl+B)"><b>Ж</b></button>
        <button type="button" data-c="italic" title="Курсив (Ctrl+I)"><i>К</i></button>
        <button type="button" data-c="strike" title="Зачёркнутый"><s>З</s></button>
        <button type="button" data-c="underline" title="Подчёркнутый (Ctrl+U)"><u>П</u></button>
        <button type="button" data-c="mark" title="Выделение маркером"><mark>М</mark></button>
        <button type="button" data-c="color" title="Цвет текста"><span style="color:#E53935">А</span>▾</button>
        <span class="sep"></span>
        <button type="button" data-c="ul" title="Список">•</button>
        <button type="button" data-c="ol" title="Нумерованный список">1.</button>
        <button type="button" data-c="check" title="Чек-лист">${R.ic('task')}</button>
        <button type="button" data-c="quote" title="Цитата">❝</button>
        <button type="button" data-c="code" title="Код">&lt;/&gt;</button>
        <button type="button" data-c="link" title="Ссылка">${R.ic('link')}</button>
        <button type="button" data-c="table" title="Таблица">${R.ic('table')}</button>
        <button type="button" data-c="hr" title="Линия">―</button>
        ${opts.onImage ? `<button type="button" data-c="image" title="Картинка">${R.ic('image')}</button>` : ''}
        <button type="button" data-c="date" title="Сегодняшняя дата">${R.ic('today')}</button>
        <button type="button" class="mode" data-c="mode" title="Переключить визуальный режим / код Markdown"></button>
      </div>
      <div class="md-host"></div>`;
    const host = $('.md-host', mount);
    const modeBtn = $('[data-c="mode"]', mount);
    let area = null;

    const emit = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const md = mode === 'md' ? area.value : Md.fromDom(area);
        if (md.length > 1_000_000) { R.toast('Слишком длинный текст: не больше 1 млн символов'); return; }
        if (md !== current) { current = md; onChange(md); }
      }, 400);
    };
    const flush = () => {
      if (!area) return current;
      clearTimeout(timer);
      const md = mode === 'md' ? area.value : Md.fromDom(area);
      if (md !== current) { current = md; onChange(md); }
      return current;
    };

    function build() {
      modeBtn.textContent = mode === 'md' ? 'Markdown' : 'Визуально';
      $$('.md-toolbar button:not(.mode)', mount).forEach(b => { b.disabled = false; });
      if (mode === 'md') {
        host.innerHTML = '<textarea class="editor" spellcheck="true" aria-label="Текст в Markdown"></textarea>';
        area = $('textarea', host);
        area.value = current;
        area.style.minHeight = (opts.minHeight || 320) + 'px';
        area.oninput = emit;
      } else {
        host.innerHTML = '<div class="editor md" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true"></div>';
        area = $('.editor', host);
        area.style.minHeight = (opts.minHeight || 320) + 'px';
        area.innerHTML = Md.render(current) || '<p><br></p>';
        R.hydrateImages(area);
        area.oninput = () => { normalizeChecks(); emit(); };
        area.onpaste = e => {
          // вставляем только текст: без чужих стилей и скриптов
          e.preventDefault();
          const text = (e.clipboardData || window.clipboardData).getData('text/plain');
          document.execCommand('insertText', false, text);
        };
        area.ondrop = e => {
          // перетаскивание — тоже только текст (чужая разметка не попадает в заметку)
          e.preventDefault();
          const text = e.dataTransfer.getData('text/plain');
          if (text) { area.focus(); document.execCommand('insertText', false, text); }
        };
        area.onclick = e => {
          const box = e.target.closest('.md-box');
          if (box) {
            const li = box.closest('li');
            const done = box.textContent !== '☑';
            box.textContent = done ? '☑' : '☐';
            li.classList.toggle('done', done);
            emit();
          }
          const a = e.target.closest('a');
          if (a && (e.ctrlKey || e.metaKey) && /^(https?:|mailto:|tel:)/i.test(a.getAttribute('href') || '')) window.open(a.href, '_blank', 'noopener');
        };
        area.onkeydown = e => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); cmd('bold'); }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') { e.preventDefault(); cmd('italic'); }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') { e.preventDefault(); cmd('underline'); }
        };
      }
    }

    function normalizeChecks() {
      $$('ul.md-check > li', area).forEach(li => {
        if (!li.querySelector('.md-box')) {
          const s = document.createElement('span');
          s.className = 'md-box'; s.contentEditable = 'false'; s.textContent = '☐';
          li.insertBefore(s, li.firstChild);
        }
      });
    }

    function selectedText() { const s = window.getSelection(); return s && s.rangeCount ? s.toString() : ''; }
    function insertHtml(html) { area.focus(); document.execCommand('insertHTML', false, html); emit(); }

    function mdWrap(pre, post = pre) {
      const s = area.selectionStart, e = area.selectionEnd, v = area.value;
      area.value = v.slice(0, s) + pre + v.slice(s, e) + post + v.slice(e);
      area.selectionStart = s + pre.length; area.selectionEnd = e + pre.length;
      area.focus(); emit();
    }
    function mdLinePrefix(prefix) {
      const v = area.value; let s = area.selectionStart; const e = area.selectionEnd;
      s = v.lastIndexOf('\n', s - 1) + 1;
      const block = v.slice(s, e).split('\n').map(l => l.startsWith(prefix) ? l.slice(prefix.length) : prefix + l).join('\n');
      area.value = v.slice(0, s) + block + v.slice(e);
      area.focus(); emit();
    }
    function mdInsert(t) {
      const s = area.selectionStart, v = area.value;
      area.value = v.slice(0, s) + t + v.slice(area.selectionEnd);
      area.selectionStart = area.selectionEnd = s + t.length; area.focus(); emit();
    }

    async function cmd(c) {
      if (c === 'mode') {
        flush();
        mode = mode === 'md' ? 'wysiwyg' : 'md';
        R.S.editorMode = mode; localStorage.setItem('reslex.editor', mode);
        build(); return;
      }
      const md = mode === 'md';
      const today = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
      switch (c) {
        case 'bold': md ? mdWrap('**') : (area.focus(), document.execCommand('bold'), emit()); break;
        case 'italic': md ? mdWrap('*') : (area.focus(), document.execCommand('italic'), emit()); break;
        case 'underline': md ? mdWrap('++') : (area.focus(), document.execCommand('underline'), emit()); break;
        case 'strike': md ? mdWrap('~~') : (area.focus(), document.execCommand('strikeThrough'), emit()); break;
        case 'mark': md ? mdWrap('==') : insertHtml(`<mark>${esc(selectedText() || 'текст')}</mark>`); break;
        case 'code': md ? mdWrap('`') : insertHtml(`<code>${esc(selectedText() || 'код')}</code>`); break;
        case 'ul': md ? mdLinePrefix('- ') : (area.focus(), document.execCommand('insertUnorderedList'), emit()); break;
        case 'ol': md ? mdLinePrefix('1. ') : (area.focus(), document.execCommand('insertOrderedList'), emit()); break;
        case 'check': md ? mdLinePrefix('- [ ] ') : insertHtml(`<ul class="md-check"><li><span class="md-box" contenteditable="false">☐</span>${esc(selectedText()) || '&#8203;'}</li></ul>`); break;
        case 'quote': md ? mdLinePrefix('> ') : (area.focus(), document.execCommand('formatBlock', false, 'blockquote'), emit()); break;
        case 'hr': md ? mdInsert('\n---\n') : insertHtml('<hr><p><br></p>'); break;
        case 'date': md ? mdInsert(today) : insertHtml(esc(today)); break;
        case 'h': {
          if (md) { mdLinePrefix('# '); break; }
          area.focus();
          const sel = window.getSelection();
          let n = sel.anchorNode; while (n && n !== area && !(n.nodeType === 1 && /^(H[1-6]|P|DIV|LI|BLOCKQUOTE)$/.test(n.tagName))) n = n.parentNode;
          const cur = n && n !== area ? n.tagName : 'P';
          const next = { H1: 'h2', H2: 'h3', H3: 'p' }[cur] || 'h1';
          document.execCommand('formatBlock', false, next); emit();
          break;
        }
        case 'color': {
          const btn = $('[data-c="color"]', mount);
          const saved = md ? null : saveSel();
          R.popupMenu(btn, Object.entries(Md.COLORS).map(([k]) => ({
            label: Md.COLOR_NAMES[k], run: () => {
              if (md) mdWrap('[', `]{.${k}}`);
              else { restoreSel(saved); insertHtml(`<span class="md-c" data-color="${k}" style="color:${Md.COLORS[k]}">${esc(selectedText() || 'текст')}</span>`); }
            },
          })));
          break;
        }
        case 'link': {
          const saved = md ? null : saveSel();
          const text = md ? area.value.slice(area.selectionStart, area.selectionEnd) : selectedText();
          const v = await R.dialog({ title: 'Ссылка', fields: [{ name: 'text', label: 'Текст', value: text }, { name: 'url', label: 'Адрес', value: 'https://' }], ok: 'Вставить' });
          if (!v || !v.url) return;
          v.url = v.url.trim();
          if (!/^(https?:|mailto:|tel:)/i.test(v.url)) v.url = 'https://' + v.url.replace(/^[a-z][\w+.-]*:\/*/i, '');
          if (md) mdInsert(`[${v.text || v.url}](${v.url})`);
          else { restoreSel(saved); insertHtml(`<a href="${esc(v.url)}">${esc(v.text || v.url)}</a>`); }
          break;
        }
        case 'table': {
          const v = await R.dialog({ title: 'Таблица', fields: [{ name: 'cols', label: 'Столбцов', type: 'number', value: '3' }, { name: 'rows', label: 'Строк', type: 'number', value: '3' }], ok: 'Вставить' });
          if (!v) return;
          const cols = Math.min(12, Math.max(1, +v.cols || 2)), rows = Math.min(50, Math.max(1, +v.rows || 2));
          if (md) {
            const line = a => '| ' + a.join(' | ') + ' |';
            mdInsert('\n' + [line(Array.from({ length: cols }, (_, i) => 'Столбец ' + (i + 1))), '|' + ' --- |'.repeat(cols), ...Array.from({ length: rows - 1 }, () => line(Array(cols).fill(' ')))].join('\n') + '\n');
          } else {
            insertHtml('<table><thead><tr>' + Array.from({ length: cols }, (_, i) => `<th>Столбец ${i + 1}</th>`).join('') + '</tr></thead><tbody>' +
              Array.from({ length: rows - 1 }, () => '<tr>' + '<td><br></td>'.repeat(cols) + '</tr>').join('') + '</tbody></table><p><br></p>');
          }
          break;
        }
        case 'image': {
          const saved = md ? null : saveSel();
          const a = await opts.onImage();
          if (!a) return;
          const tag = `![${a.name.replace(/\.[^.]+$/, '').replace(/[\]\n]/g, ' ')}](att:${a.id})`;
          if (md) mdInsert('\n' + tag + '\n');
          else { restoreSel(saved); insertHtml(`<img class="md-img" data-att="${esc(a.id)}" alt="${esc(a.name)}"><p><br></p>`); R.hydrateImages(area); }
          break;
        }
        default:
      }
    }
    function saveSel() { const s = window.getSelection(); return s.rangeCount && area.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; }
    function restoreSel(r) { area.focus(); if (!r) return; const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }

    $('.md-toolbar', mount).addEventListener('mousedown', e => { if (e.target.closest('button') && mode !== 'md') e.preventDefault(); });
    $('.md-toolbar', mount).addEventListener('click', e => { const b = e.target.closest('button'); if (b) cmd(b.dataset.c); });
    build();
    return { flush, get value() { return flush(); } };
  }

  R.mdEditor = mdEditor;
})();
