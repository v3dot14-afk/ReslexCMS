'use strict';
/* Модули рабочего пространства и редакторы элементов. */
(() => {
  const R = window.__R;
  const { S, $, $$, esc, ic, api } = R;
  const content = () => $('#content');
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));

  // ================= Общий каркас модуля =================
  function header(title, sub, actions = '') {
    $('#mtitle').textContent = title;
    $('#msub').textContent = sub || '';
    $('#tactions').innerHTML = actions;
  }
  const addBtn = (label, act) => `<button class="btn sm" data-new="${act}">${ic('add')}<span>${esc(label)}</span></button>`;
  const searchBox = ph => `<input class="input search" id="q" placeholder="${esc(ph)}" value="${esc(S.query)}" aria-label="Поиск">`;

  function bindTop(onSearch) {
    const q = $('#q');
    if (q) q.oninput = () => { S.query = q.value; onSearch(); };
    $$('[data-new]', $('#tactions')).forEach(b => b.onclick = () => newItem(b.dataset.new));
  }

  R.renderModule = function () {
    closeEditorState();
    const m = S.module;
    const c = content();
    c.className = 'content';
    c.style.gridTemplateColumns = '';
    c.onclick = null;
    c.ondblclick = null;
    switch (m) {
      case 'today': return renderToday();
      case 'calendar': return renderCalendar();
      case 'tasks': return listDetail('task');
      case 'notes': return listDetail('note');
      case 'contacts': return listDetail('contact');
      case 'passwords': return listDetail('password');
      case 'mindmaps': return renderMindMaps();
      case 'tags': return renderTagsModule();
      case 'search': return renderSearch();
      case 'trash': return renderTrash();
      case 'settings': return renderSettings();
      default: S.module = 'today'; return renderToday();
    }
  };

  async function newItem(type, defaults = {}) {
    await R.flushEditor();
    const it = blank(type, defaults);
    if (type === 'event' || S.module === 'today' || S.module === 'calendar' || S.module === 'tags' || S.module === 'search') return openInDialog(it, true);
    S.sel = { type, id: it.id, draft: it };
    renderListDetailSel(type);
  }

  function blank(type, d = {}) {
    const id = uuid();
    const base = { id, type, tags: [], links: [], attachments: [], deletedAt: 0 };
    const nextHour = () => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); return x.getTime(); };
    switch (type) {
      case 'event': { const st = d.start || nextHour(); return { ...base, title: '', location: '', description: '', start: st, end: st + 3600000, allDay: false, category: 0, reminderMin: 15, recurrence: 'NONE', recurUntil: 0, recurInterval: 1, recurDays: 0, recurNth: 0, recurExceptions: [], ...d }; }
      case 'task': return { ...base, parentId: '', title: '', notes: '', priority: 1, status: 'NOT_STARTED', percent: 0, start: 0, due: 0, reminderAt: 0, category: 0, recurrence: 'NONE', recurUntil: 0, recurInterval: 1, recurDays: 0, recurNth: 0, ...d };
      case 'note': return { ...base, parentId: '', title: '', content: '', color: 0, pinned: false, ...d };
      case 'contact': return { ...base, firstName: '', middleName: '', lastName: '', company: '', jobTitle: '', phones: [], emails: [], address: '', website: '', birthday: 0, group: '', notes: '', custom: [], favorite: false, ...d };
      case 'password': return { ...base, title: '', login: '', password: '', url: '', notes: '', group: '', ...d };
      default: return base;
    }
  }

  // ================= Список + карточка =================
  function listDetail(type) {
    const names = { task: ['Задачи', 'Новая задача'], note: ['Заметки', 'Новая заметка'], contact: ['Контакты', 'Новый контакт'], password: ['Пароли', 'Новая запись'] }[type];
    header(names[0], subFor(type), searchBox('Поиск') + addBtn(names[1], type));
    bindTop(() => renderList(type));
    renderListDetailSel(type);
  }
  function subFor(type) {
    const n = R.alive(type).length;
    if (type === 'task') { const open = R.alive('task').filter(t => t.status !== 'DONE').length; return `${open} активных из ${n}`; }
    return `${n} ${type === 'note' ? 'заметок' : type === 'contact' ? 'контактов' : 'записей'}`;
  }

  function renderListDetailSel(type) {
    const c = content();
    c.className = 'content' + (S.sel ? ' has-detail' : '');
    if (!$('#lp', c)) c.innerHTML = '<div class="pane list-pane" id="lp"></div><div class="pane detail-pane" id="dp"></div>';
    renderList(type);
    const dp = $('#dp', c);
    if (S.sel) {
      const it = S.sel.draft || R.list(S.sel.type).find(x => x.id === S.sel.id);
      if (it) openEditor(dp, it, !!S.sel.draft, { onClose: () => { S.sel = null; renderListDetailSel(type); } });
    } else {
      dp.innerHTML = `<div class="empty"><div><img src="logo.png" alt=""><div>Выберите элемент слева или создайте новый</div></div></div>`;
    }
  }

  function renderList(type) {
    const lp = $('#lp'); if (!lp) return;
    const top = lp.scrollTop;
    const q = S.query;
    let html = '';
    if (type === 'task') {
      html += `<div class="toolbar"><div class="seg">${[['active', 'Активные'], ['all', 'Все'], ['done', 'Выполненные']].map(([k, l]) => `<button data-tf="${k}" class="${S.taskFilter === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
      const all = R.alive('task');
      const keep = t => (S.taskFilter === 'all' || (S.taskFilter === 'done') === (t.status === 'DONE')) && R.matches(t, q);
      const sorter = (a, b) => ((a.status === 'DONE') - (b.status === 'DONE')) || (b.priority - a.priority) || ((a.due || 9e15) - (b.due || 9e15)) || R.title(a).localeCompare(R.title(b), 'ru');
      html += tree(all, keep, sorter, (t, depth) => taskRow(t, depth));
    } else if (type === 'note') {
      const all = R.alive('note');
      const sorter = (a, b) => (b.pinned - a.pinned) || (b.modified - a.modified);
      html += tree(all, n => R.matches(n, q), sorter, (n, depth) => `
        <div class="item ${sel(n)}" data-id="${n.id}" style="padding-left:${12 + depth * 18}px">
          <span class="swatch" style="background:${n.color ? R.NOTE_COLORS[n.color] : 'var(--surface-3)'}"></span>
          <div class="grow"><div class="t ellipsis">${n.pinned ? ic('pin', 'small') : ''}${esc(R.title(n))}</div>
          <div class="s ellipsis">${esc(Md.plain(n.content).replace(/\s+/g, ' ').slice(0, 100))}</div></div>
          <div class="small muted">${R.fmtDate(n.modified)}</div></div>`);
    } else if (type === 'contact') {
      const items = R.alive('contact').filter(c => R.matches(c, q)).sort((a, b) => R.title(a).localeCompare(R.title(b), 'ru'));
      const fav = items.filter(c => c.favorite);
      const row = c => `<div class="item ${sel(c)}" data-id="${c.id}"><div class="avatar" style="background:${R.hashColor(R.title(c), R.AVATAR_COLORS)}">${R.initials(c)}</div>
        <div class="grow"><div class="t ellipsis">${esc(R.title(c))}</div><div class="s ellipsis">${esc([c.company, (c.phones[0] || {}).v, (c.emails[0] || {}).v].filter(Boolean).join(' · '))}</div></div>
        ${c.favorite ? `<span style="color:#F9A825">${ic('star')}</span>` : ''}</div>`;
      if (fav.length && !q) html += '<div class="group-h">Избранные</div>' + fav.map(row).join('');
      let letter = '';
      for (const c of items) {
        const l = (R.title(c)[0] || '#').toUpperCase();
        if (l !== letter) { letter = l; html += `<div class="group-h">${esc(l)}</div>`; }
        html += row(c);
      }
    } else if (type === 'password') {
      const items = R.alive('password').filter(p => R.matches(p, q)).sort((a, b) => (a.group || '').localeCompare(b.group || '', 'ru') || R.title(a).localeCompare(R.title(b), 'ru'));
      let g = null;
      for (const p of items) {
        if (p.group !== g) { g = p.group; html += `<div class="group-h">${esc(g || 'Без группы')}</div>`; }
        html += `<div class="item ${sel(p)}" data-id="${p.id}"><div class="avatar" style="background:${R.hashColor(p.url || p.title, R.AVATAR_COLORS)}">${esc((R.title(p)[0] || '?').toUpperCase())}</div>
          <div class="grow"><div class="t ellipsis">${esc(R.title(p))}</div><div class="s ellipsis">${esc(p.login || p.url)}</div></div>
          <button class="icon-btn" data-copy="${p.id}" title="Копировать пароль">${ic('copy')}</button></div>`;
      }
    }
    if (!html.replace(/<div class="toolbar">[\s\S]*?<\/div><\/div>/, '').trim()) html += `<div class="empty"><div>${q ? 'Ничего не найдено' : 'Пока пусто'}</div></div>`;
    lp.innerHTML = html;
    lp.scrollTop = top;
    lp.onclick = async e => {
      const tf = e.target.closest('[data-tf]');
      if (tf) { S.taskFilter = tf.dataset.tf; return renderList(type); }
      const cp = e.target.closest('[data-copy]');
      if (cp) { e.stopPropagation(); const p = R.list('password').find(x => x.id === cp.dataset.copy); return copySecret(p.password); }
      const cb = e.target.closest('[data-done]');
      if (cb) {
        e.stopPropagation();
        const t = R.list('task').find(x => x.id === cb.dataset.done);
        const done = t.status !== 'DONE';
        try { R.putLocal(await api('PUT', `${R.dbu()}/items/task/${t.id}`, { status: done ? 'DONE' : 'NOT_STARTED', percent: done ? 100 : 0 })); renderList(type); R.renderNav(); refreshEditorIf(t.id); } catch (ex) { R.toast(ex.message); }
        return;
      }
      const row = e.target.closest('[data-id]');
      if (!row) return;
      await R.flushEditor();
      S.sel = { type, id: row.dataset.id };
      renderListDetailSel(type);
    };
  }
  const sel = it => (S.sel && S.sel.id === it.id ? 'sel' : '');

  /** Дерево по parentId; элементы, не прошедшие фильтр, показываются, если у них есть подходящие потомки. */
  function tree(all, keep, sorter, row) {
    const kids = new Map();
    const ids = new Set(all.map(x => x.id));
    for (const x of all) { const p = ids.has(x.parentId) ? x.parentId : ''; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(x); }
    const ok = new Map();
    const visit = x => { if (ok.has(x.id)) return ok.get(x.id); ok.set(x.id, false); const v = keep(x) || (kids.get(x.id) || []).some(visit); ok.set(x.id, v); return v; };
    all.forEach(visit);
    let out = '';
    const walk = (p, d) => { for (const x of (kids.get(p) || []).filter(y => ok.get(y.id)).sort(sorter)) { out += row(x, d); if (d < 12) walk(x.id, d + 1); } };
    walk('', 0);
    return out;
  }

  function taskRow(t, depth) {
    const done = t.status === 'DONE';
    const overdue = !done && t.due && t.due < Date.now();
    const sub = [t.due ? (overdue ? '⚠ ' : '') + 'до ' + R.fmtDateTime(t.due) : '', t.status !== 'NOT_STARTED' && !done ? R.STATUS[t.status] : '', t.percent && !done ? t.percent + '%' : ''].filter(Boolean).join(' · ');
    return `<div class="item ${sel(t)} ${done ? 'done' : ''}" data-id="${t.id}" style="padding-left:${12 + depth * 20}px">
      <span class="prio" style="background:${R.PRIO_COLORS[t.priority] || R.PRIO_COLORS[1]}"></span>
      <button class="cb ${done ? 'on' : ''}" data-done="${t.id}" title="${done ? 'Вернуть в работу' : 'Выполнено'}">${done ? ic('check') : ''}</button>
      <div class="grow"><div class="t ellipsis">${esc(R.title(t))}</div>${sub || t.tags.length ? `<div class="s ellipsis" style="${overdue ? 'color:var(--danger)' : ''}">${esc(sub)} ${R.tagChips(t.tags.slice(0, 3))}</div>` : ''}</div></div>`;
  }

  async function copySecret(text) {
    try {
      await navigator.clipboard.writeText(text || '');
      R.toast('Пароль скопирован — буфер очистится через 30 с');
      setTimeout(async () => { try { if ((await navigator.clipboard.readText()) === text) await navigator.clipboard.writeText(''); } catch { /* нет доступа на чтение */ } }, 30000);
    } catch { R.toast('Браузер не дал доступ к буферу обмена'); }
  }

  // ================= Редактор элемента =================
  let ED = null; // текущий редактор: { item, dirty, timer, saving, el, md }

  function closeEditorState() { if (ED) { clearTimeout(ED.timer); ED = null; } }

  R.flushEditor = async function () {
    if (!ED) return;
    if (ED.md) ED.md.flush();
    if (ED.dirty) await save(ED);
    if (ED && ED.saving) await ED.saving;
  };

  function refreshEditorIf(id) {
    if (ED && ED.item.id === id && !ED.dirty) {
      const fresh = R.list(ED.item.type).find(x => x.id === id);
      if (fresh) { ED.item = JSON.parse(JSON.stringify(fresh)); ED.render(); }
    }
  }

  async function save(ed) {
    if (!ed.dirty) return;
    clearTimeout(ed.timer);
    ed.dirty = false;
    status(ed, 'Сохранение…');
    const it = ed.item;
    const body = { ...it };
    delete body.attachments; delete body.ref; delete body.type;
    body.attachmentOrder = it.attachments.map(a => a.id);
    const p = api('PUT', `${R.dbu()}/items/${it.type}/${encodeURIComponent(it.id)}`, body).then(saved => {
      saved.type = it.type;
      R.putLocal(saved);
      ed.isNew = false;
      if (S.sel && S.sel.id === it.id) delete S.sel.draft;
      status(ed, 'Сохранено');
      if (ed.onSaved) ed.onSaved(saved);
    }).catch(ex => { ed.dirty = true; status(ed, 'Ошибка сохранения'); R.toast(ex.message); });
    ed.saving = p;
    await p;
    ed.saving = null;
  }
  function status(ed, t) { const s = $('.saved', ed.el); if (s) s.textContent = t; }
  function touch(ed) {
    ed.dirty = true;
    status(ed, 'Изменено');
    clearTimeout(ed.timer);
    ed.timer = setTimeout(() => save(ed), 700);
  }

  function afterSaveRefresh(saved) {
    const type = saved.type;
    if (['tasks', 'notes', 'contacts', 'passwords'].includes(S.module) && $('#lp')) { renderList(type); $('#msub').textContent = subFor(type); }
    R.renderNav();
  }

  /** Открыть элемент в окне поверх модуля (календарь, «Сегодня», теги, поиск). */
  function openInDialog(item, isNew = false) {
    if (item && item.type === 'mindmap') return openMindMap(item);
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div class="dialog wide" style="max-width:860px"><div class="body" style="padding:14px 20px 20px"></div></div>';
    document.body.appendChild(ov);
    const close = async () => { await R.flushEditor(); ov.remove(); document.removeEventListener('keydown', onKey); ED = null; R.renderModule(); };
    const onKey = e => { if (e.key === 'Escape' && !e.target.closest('.editor')) close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    openEditor($('.body', ov), item, isNew, { onClose: close, inDialog: true });
  }
  R.openInDialog = openInDialog;
  R.openRef = ref => { const it = R.byRef(ref); if (it) openInDialog(it); };

  function openEditor(target, item, isNew, opts = {}) {
    closeEditorState();
    const ed = { item: JSON.parse(JSON.stringify(item)), isNew, dirty: false, el: target, onSaved: s => { afterSaveRefresh(s); }, md: null };
    ED = ed;
    ed.render = () => renderEditor(ed, opts);
    ed.render();
  }

  function f(label, inner, cls = '') { return `<label class="field ${cls}"><span>${esc(label)}</span>${inner}</label>`; }
  const inp = (k, v, type = 'text', extra = '') => `<input class="input" data-f="${k}" type="${type}" value="${esc(v ?? '')}" ${extra}>`;
  const selBox = (k, v, opts) => `<select class="input" data-f="${k}">${opts.map(([val, l]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

  function renderEditor(ed, opts) {
    const it = ed.item;
    const t = it.type;
    const cats = S.data.categories.map((n, i) => [i, n]);
    let main = '';
    let textField = null; // [ключ, подпись, высота]
    switch (t) {
      case 'event':
        main = `<div class="grid2">
          ${f('Начало', it.allDay ? inp('start', R.toDateInput(it.start), 'date') : inp('start', R.toLocalInput(it.start), 'datetime-local'))}
          ${f('Окончание', it.allDay ? inp('end', R.toDateInput(it.end), 'date') : inp('end', R.toLocalInput(it.end), 'datetime-local'))}
          <label class="check"><input type="checkbox" data-f="allDay" ${it.allDay ? 'checked' : ''}> Весь день</label><div></div>
          ${f('Место', inp('location', it.location))}
          ${f('Категория', selBox('category', it.category, cats))}
          ${f('Напоминание', selBox('reminderMin', it.reminderMin, R.REMINDERS))}
          ${f('Повторение', selBox('recurrence', it.recurrence, Object.entries(R.RECUR)))}
          ${it.recurrence !== 'NONE' ? f('Каждые (интервал)', inp('recurInterval', it.recurInterval, 'number', 'min="1" max="99"')) + f('Повторять до', inp('recurUntil', R.toDateInput(it.recurUntil), 'date')) : ''}
        </div>`;
        textField = ['description', 'Описание', 160];
        break;
      case 'task': {
        const parents = [['', '— нет (верхний уровень) —'], ...R.alive('task').filter(x => x.id !== it.id).map(x => [x.id, R.title(x)])];
        main = `<div class="grid2">
          ${f('Статус', selBox('status', it.status, Object.entries(R.STATUS)))}
          ${f('Приоритет', selBox('priority', it.priority, R.PRIO_NAMES.map((n, i) => [i, n])))}
          ${f('Начало', inp('start', R.toLocalInput(it.start), 'datetime-local'))}
          ${f('Срок', inp('due', R.toLocalInput(it.due), 'datetime-local'))}
          ${f('Выполнено, %', inp('percent', it.percent, 'number', 'min="0" max="100" step="5"'))}
          ${f('Категория', selBox('category', it.category, cats))}
          ${f('Напоминание', inp('reminderAt', R.toLocalInput(it.reminderAt), 'datetime-local'))}
          ${f('Родительская задача', selBox('parentId', it.parentId, parents))}
        </div>`;
        textField = ['notes', 'Заметки', 160];
        break;
      }
      case 'note': {
        const parents = [['', '— нет —'], ...R.alive('note').filter(x => x.id !== it.id).map(x => [x.id, R.title(x)])];
        main = `<div class="row wrap">
          <label class="check"><input type="checkbox" data-f="pinned" ${it.pinned ? 'checked' : ''}> Закрепить</label>
          <span class="muted small" style="margin-left:12px">Цвет:</span>${R.NOTE_COLORS.map((c, i) => `<button type="button" class="icon-btn ${it.color === i ? 'on' : ''}" data-color="${i}" title="Цвет ${i}" style="width:26px;height:26px"><span class="swatch" style="width:16px;height:16px;background:${i ? c : 'transparent'};border:1px solid var(--outline)"></span></button>`).join('')}
          <span class="grow"></span>${f('Внутри заметки', selBox('parentId', it.parentId, parents), 'small')}</div>`;
        textField = ['content', '', 420];
        break;
      }
      case 'contact':
        main = `<div class="grid2">
          ${f('Фамилия', inp('lastName', it.lastName))}${f('Имя', inp('firstName', it.firstName))}
          ${f('Отчество', inp('middleName', it.middleName))}${f('Компания', inp('company', it.company))}
          ${f('Должность', inp('jobTitle', it.jobTitle))}${f('Группа', inp('group', it.group, 'text', 'list="groups"'))}
          ${f('День рождения', inp('birthday', R.toDateInput(it.birthday), 'date'))}${f('Сайт', inp('website', it.website))}
        </div>${f('Адрес', inp('address', it.address))}
        <datalist id="groups">${[...new Set(R.alive('contact').map(c => c.group).filter(Boolean))].map(g => `<option value="${esc(g)}">`).join('')}</datalist>
        <label class="check" style="margin-top:8px"><input type="checkbox" data-f="favorite" ${it.favorite ? 'checked' : ''}> Избранный</label>
        <div class="sec"><h3>Телефоны</h3><div data-lv="phones"></div></div>
        <div class="sec"><h3>Эл. почта</h3><div data-lv="emails"></div></div>
        <div class="sec"><h3>Дополнительные поля</h3><div data-lv="custom"></div></div>`;
        textField = ['notes', 'Заметки', 140];
        break;
      case 'password':
        main = `<div class="grid2">
          ${f('Логин', inp('login', it.login, 'text', 'autocomplete="off"'))}
          ${f('Группа', inp('group', it.group, 'text', 'list="pgroups"'))}
        </div>
        <datalist id="pgroups">${[...new Set(R.alive('password').map(c => c.group).filter(Boolean))].map(g => `<option value="${esc(g)}">`).join('')}</datalist>
        <label class="field" style="margin-top:10px"><span>Пароль</span><div class="row">
          <input class="input" data-f="password" type="password" value="${esc(it.password)}" autocomplete="new-password" spellcheck="false">
          <button type="button" class="icon-btn" data-pw="show" title="Показать">${ic('eye')}</button>
          <button type="button" class="icon-btn" data-pw="copy" title="Копировать">${ic('copy')}</button>
          <button type="button" class="btn sm outline" data-pw="gen">Сгенерировать</button></div>
          <div class="pw-strength"><i></i></div><span class="small muted" data-pw-label></span></label>
        <label class="field" style="margin-top:10px"><span>Адрес сайта</span><div class="row">${inp('url', it.url)}
          <button type="button" class="icon-btn" data-pw="open" title="Открыть сайт">${ic('open')}</button></div></label>`;
        textField = ['notes', 'Заметки', 120];
        break;
      default:
    }
    const titleKey = t === 'contact' ? null : 'title';
    ed.el.innerHTML = `
      <div class="detail${opts.inDialog ? '' : ''}" style="${opts.inDialog ? 'padding:0;max-width:none' : ''}">
        <div class="ed-head">
          <button type="button" class="icon-btn" data-e="close" title="Закрыть">${ic(opts.inDialog ? 'close' : 'back')}</button>
          <span class="tagchip">${ic(t === 'contact' ? 'contact' : t, 'small')} ${R.TYPE_NAME[t]}</span>
          <span class="saved">${ed.isNew ? 'Новый — сохранится автоматически' : 'Изменено ' + R.fmtDateTime(it.modified || Date.now())}</span>
          ${ed.isNew ? '' : `<button type="button" class="icon-btn" data-e="more" title="Ещё">${ic('more')}</button>`}
        </div>
        ${titleKey ? `<input class="input title" data-f="title" value="${esc(it.title)}" placeholder="${t === 'note' ? 'Заголовок' : 'Название'}" aria-label="Название">` : `<h2 style="margin:6px 0 12px">${esc(R.title(it))}</h2>`}
        ${main}
        ${textField ? `<div class="sec"><h3>${esc(textField[1] || 'Текст')}</h3><div data-md></div></div>` : ''}
        <div class="sec"><h3>${ic('tag', 'small')} Теги</h3><div class="row wrap" data-tags></div></div>
        <div class="sec"><h3>${ic('link', 'small')} Связи <button type="button" class="btn sm ghost" data-e="link">${ic('add')}Связать</button></h3><div data-links></div></div>
        <div class="sec"><h3>${ic('attach', 'small')} Вложения <label class="btn sm ghost">${ic('upload')}Добавить<input type="file" multiple hidden data-e="upload"></label></h3><div data-atts class="card" style="padding:4px 14px"></div></div>
      </div>`;
    const root = ed.el;
    // поля
    $$('[data-f]', root).forEach(el => {
      const k = el.dataset.f;
      const handler = () => {
        let v;
        if (el.type === 'checkbox') v = el.checked;
        else if (el.type === 'datetime-local' || el.type === 'date') v = R.fromInput(el.value);
        else if (el.type === 'number' || el.tagName === 'SELECT' && ['category', 'reminderMin', 'priority'].includes(k)) v = Number(el.value);
        else v = el.value;
        if (k === 'title' && v.length > 500) v = v.slice(0, 500);
        it[k] = v;
        if (t === 'event' && k === 'start' && it.end < it.start) it.end = it.start + (it.allDay ? 0 : 3600000);
        if (t === 'event' && k === 'allDay') { if (v) { it.start = R.startOfDay(it.start); it.end = R.startOfDay(it.end); } else { const st = new Date(it.start); st.setHours(9); it.start = st.getTime(); it.end = it.start + 3600000; } }
        if (t === 'task' && k === 'status' && v === 'DONE') it.percent = 100;
        if (t === 'password' && k === 'password') strength(root, v);
        touch(ed);
        if (['allDay', 'recurrence'].includes(k)) { if (ed.md) ed.md.flush(); renderEditor(ed, opts); }
        if (t === 'contact' && ['firstName', 'lastName', 'middleName', 'company'].includes(k)) $('h2', root).textContent = R.title(it);
      };
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'date' || el.type === 'datetime-local' ? 'change' : 'input', handler);
    });
    if (t === 'password') strength(root, it.password);
    // текст (WYSIWYG)
    if (textField) {
      const [k, , h] = textField;
      ed.md = R.mdEditor($('[data-md]', root), it[k], v => { it[k] = v; touch(ed); }, {
        minHeight: h,
        onImage: () => pickImage(ed),
      });
    }
    renderTags(ed);
    renderLinks(ed);
    renderAtts(ed);
    if (t === 'contact') ['phones', 'emails', 'custom'].forEach(k => renderLv(ed, k));
    root.onclick = async e => {
      const b = e.target.closest('[data-e],[data-pw],[data-color]');
      if (!b) return;
      if (b.dataset.color != null) { it.color = +b.dataset.color; touch(ed); $$('[data-color]', root).forEach(x => x.classList.toggle('on', x === b)); return; }
      const pw = b.dataset.pw;
      if (pw === 'show') { const i = $('[data-f="password"]', root); i.type = i.type === 'password' ? 'text' : 'password'; return; }
      if (pw === 'copy') return copySecret(it.password);
      if (pw === 'gen') return genPassword(ed, root);
      if (pw === 'open') { const u = /^https?:\/\//i.test(it.url) ? it.url : 'https://' + it.url; if (it.url) window.open(u, '_blank', 'noopener,noreferrer'); return; }
      const a = b.dataset.e;
      if (a === 'close') { await R.flushEditor(); return opts.onClose && opts.onClose(); }
      if (a === 'link') return addLink(ed);
      if (a === 'more') {
        return R.popupMenu(b, [
          { label: 'Дублировать', icon: 'copy', run: async () => {
            await R.flushEditor();
            const copy = { ...JSON.parse(JSON.stringify(it)), id: uuid(), attachments: [] };
            if ('title' in copy) copy.title = (copy.title || R.title(it)) + ' (копия)';
            const body = { ...copy }; delete body.ref; delete body.type; delete body.attachments;
            const s = await api('PUT', `${R.dbu()}/items/${t}/${copy.id}`, body); s.type = t; R.putLocal(s); R.toast('Копия создана'); afterSaveRefresh(s);
          } },
          { label: 'В корзину', icon: 'delete', run: async () => {
            await R.flushEditor();
            try { await api('POST', `${R.dbu()}/items/${t}/${it.id}/trash`, {}); await R.reload(); R.toast('Перемещено в корзину'); ED = null; if (opts.onClose) opts.onClose(); R.renderNav(); } catch (ex) { R.toast(ex.message); }
          } },
        ]);
      }
    };
    $('[data-e="upload"]', root).onchange = async e => {
      const files = [...e.target.files]; e.target.value = '';
      for (const file of files) await uploadAttachment(ed, file);
    };
    if (ed.isNew && titleKey) setTimeout(() => { const ti = $('[data-f="title"]', root); if (ti) ti.focus(); }, 40);
  }

  function strength(root, pw) {
    const bar = $('.pw-strength i', root); const lbl = $('[data-pw-label]', root);
    if (!bar) return;
    let sets = 0; if (/[a-zа-я]/.test(pw)) sets++; if (/[A-ZА-Я]/.test(pw)) sets++; if (/\d/.test(pw)) sets++; if (/[^\w\sа-яА-Я]/.test(pw)) sets++;
    const bits = pw.length * Math.log2([1, 26, 52, 62, 94][sets] || 1);
    const lvl = bits < 40 ? 0 : bits < 60 ? 1 : bits < 80 ? 2 : 3;
    bar.style.width = Math.min(100, bits) + '%';
    bar.style.background = ['#E53935', '#FB8C00', '#7CB342', '#2E7D32'][lvl];
    lbl.textContent = pw ? ['Слабый', 'Средний', 'Хороший', 'Надёжный'][lvl] + ` · ${Math.round(bits)} бит` : '';
  }

  async function genPassword(ed, root) {
    const v = await R.dialog({ title: 'Генератор паролей', ok: 'Подставить', fields: [
      { name: 'len', label: 'Длина', type: 'number', value: '20' },
      { name: 'upper', label: 'Заглавные буквы', type: 'checkbox', value: true },
      { name: 'digits', label: 'Цифры', type: 'checkbox', value: true },
      { name: 'symbols', label: 'Символы', type: 'checkbox', value: true },
    ] });
    if (!v) return;
    let set = 'abcdefghijkmnopqrstuvwxyz';
    if (v.upper) set += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    if (v.digits) set += '23456789';
    if (v.symbols) set += '!@#$%^&*()-_=+[]{};:,.?';
    const len = Math.min(128, Math.max(6, +v.len || 20));
    const out = [];
    const rnd = new Uint32Array(len * 2);
    crypto.getRandomValues(rnd);
    const lim = Math.floor(0x100000000 / set.length) * set.length; // без смещения распределения
    for (let i = 0; out.length < len; i++) {
      if (i >= rnd.length) { crypto.getRandomValues(rnd); i = 0; }
      if (rnd[i] < lim) out.push(set[rnd[i] % set.length]);
    }
    ed.item.password = out.join('');
    const i = $('[data-f="password"]', root); i.value = ed.item.password; i.type = 'text';
    strength(root, ed.item.password);
    touch(ed);
  }

  // --- телефоны/почта/поля контакта ---
  function renderLv(ed, k) {
    const box = $(`[data-lv="${k}"]`, ed.el);
    const arr = ed.item[k];
    const ph = { phones: ['мобильный', '+7…'], emails: ['личная', 'name@example.com'], custom: ['поле', 'значение'] }[k];
    box.innerHTML = arr.map((x, i) => `<div class="lv-row"><input class="input" data-i="${i}" data-p="l" value="${esc(x.l)}" placeholder="${ph[0]}"><input class="input" data-i="${i}" data-p="v" value="${esc(x.v)}" placeholder="${ph[1]}"><button type="button" class="icon-btn" data-del="${i}" title="Удалить">${ic('close')}</button></div>`).join('') +
      `<button type="button" class="btn sm ghost" data-addlv>${ic('add')}Добавить</button>`;
    box.oninput = e => { const el = e.target; if (el.dataset.i == null) return; arr[+el.dataset.i][el.dataset.p] = el.value; touch(ed); };
    box.onclick = e => {
      if (e.target.closest('[data-addlv]')) { arr.push({ l: '', v: '' }); renderLv(ed, k); $$('input', box).slice(-1)[0].focus(); return; }
      const d = e.target.closest('[data-del]'); if (d) { arr.splice(+d.dataset.del, 1); touch(ed); renderLv(ed, k); }
    };
  }

  // --- теги ---
  function renderTags(ed) {
    const box = $('[data-tags]', ed.el);
    const it = ed.item;
    box.innerHTML = it.tags.map((t, i) => { const c = R.tagColor(t); return `<span class="tagchip">${c ? `<i class="swatch" style="background:${c}"></i>` : ''}#${esc(t)}<button type="button" data-rm="${i}" title="Убрать">×</button></span>`; }).join('') +
      `<input class="input" style="width:180px;height:30px" placeholder="+ тег, Enter" list="alltags" data-newtag><datalist id="alltags">${R.allTags().map(t => `<option value="${esc(t.name)}">`).join('')}</datalist>`;
    const input = $('[data-newtag]', box);
    const add = () => {
      const v = input.value.trim().replace(/^#/, '').slice(0, 100);
      if (v && !it.tags.some(x => x.toLowerCase() === v.toLowerCase())) { it.tags.push(v); touch(ed); renderTags(ed); $('[data-newtag]', box).focus(); } else input.value = '';
    };
    input.onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } };
    input.onchange = add;
    box.onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { it.tags.splice(+r.dataset.rm, 1); touch(ed); renderTags(ed); } };
  }

  // --- связи ---
  function linkLabel(ref) {
    if (ref.startsWith('U:')) return [ic('open'), esc(ref.slice(2)), 'Сайт'];
    if (ref.startsWith('F:')) return [ic('file'), esc(decodeURIComponent(ref.slice(2)).split('/').pop()), 'Файл на телефоне'];
    const x = R.byRef(ref);
    if (!x) return [ic('link'), 'элемент не найден', ''];
    return [ic(x.type), esc(R.title(x)) + (x.deletedAt ? ' <span class="muted">(в корзине)</span>' : ''), R.TYPE_NAME[x.type]];
  }
  function renderLinks(ed) {
    const box = $('[data-links]', ed.el);
    const ref = R.TYPE_CODE[ed.item.type] + ':' + ed.item.id;
    const back = [];
    for (const t of Object.keys(R.TABLE)) for (const x of R.alive(t)) if (x.links.includes(ref) && !ed.item.links.includes(R.TYPE_CODE[t] + ':' + x.id)) back.push(R.TYPE_CODE[t] + ':' + x.id);
    for (const x of (S.data.mindmaps || [])) if (!x.deletedAt && x.links.includes(ref) && !ed.item.links.includes('K:' + x.id)) back.push('K:' + x.id);
    const row = (l, i, isBack) => { const [icon, name, kind] = linkLabel(l); return `<div class="attach" data-ref="${esc(l)}">${icon}<div class="grow"><div class="ellipsis">${name}</div><div class="small muted">${esc(kind)}${isBack ? ' · ссылается сюда' : ''}</div></div>${isBack ? '' : `<button type="button" class="icon-btn" data-unlink="${i}" title="Убрать связь">${ic('close')}</button>`}</div>`; };
    const html = ed.item.links.map((l, i) => row(l, i, false)).join('') + back.map(l => row(l, -1, true)).join('');
    box.innerHTML = html ? `<div class="card" style="padding:4px 14px">${html}</div>` : '<div class="muted small">Свяжите с задачами, заметками, контактами, событиями или сайтом</div>';
    box.onclick = async e => {
      const u = e.target.closest('[data-unlink]');
      if (u) { ed.item.links.splice(+u.dataset.unlink, 1); touch(ed); return renderLinks(ed); }
      const r = e.target.closest('[data-ref]');
      if (!r) return;
      const l = r.dataset.ref;
      if (l.startsWith('U:')) return window.open(/^https?:/i.test(l.slice(2)) ? l.slice(2) : 'https://' + l.slice(2), '_blank', 'noopener,noreferrer');
      const x = R.byRef(l);
      if (x) { await R.flushEditor(); openInDialog(x); }
    };
  }

  async function addLink(ed) {
    const self = R.TYPE_CODE[ed.item.type] + ':' + ed.item.id;
    R.dialog({
      title: 'Связать с…', ok: null, cancel: 'Закрыть', wide: true,
      html: `<input class="input" data-q placeholder="Найти элемент или вставить адрес сайта https://…"><div class="pick-list" data-res></div>`,
      onOpen: (form, close) => {
        const q = $('[data-q]', form), res = $('[data-res]', form);
        const draw = () => {
          const s = q.value.trim();
          let html = '';
          if (/^(https?:\/\/|www\.)\S+$/i.test(s)) html += `<div class="item" data-pick="U:${esc(s)}">${ic('open')}<div class="grow">Сайт: ${esc(s)}</div></div>`;
          const found = [];
          for (const t of Object.keys(R.TABLE)) for (const x of R.alive(t)) {
            const r = R.TYPE_CODE[t] + ':' + x.id;
            if (r !== self && !ed.item.links.includes(r) && R.matches(x, s)) found.push(x);
          }
          found.sort((a, b) => (b.modified || 0) - (a.modified || 0));
          html += found.slice(0, 60).map(x => `<div class="item" data-pick="${R.TYPE_CODE[x.type]}:${x.id}">${ic(x.type)}<div class="grow"><div class="t ellipsis">${esc(R.title(x))}</div><div class="s">${R.TYPE_NAME[x.type]}</div></div></div>`).join('');
          res.innerHTML = html || '<div class="empty">Ничего не найдено</div>';
        };
        q.oninput = draw; draw();
        res.onclick = e => {
          const p = e.target.closest('[data-pick]'); if (!p) return;
          ed.item.links.push(p.dataset.pick); touch(ed); renderLinks(ed); close(null);
        };
      },
    });
  }

  // --- вложения ---
  async function ensureSaved(ed) {
    if (ed.isNew || ed.dirty) { ed.dirty = true; await save(ed); }
    return !ed.isNew;
  }
  async function uploadAttachment(ed, file) {
    if (file.size > 100 * 1024 * 1024) { R.toast(`«${file.name}» больше 100 МБ`); return null; }
    if (!(await ensureSaved(ed))) return null;
    R.toast(`Загрузка «${file.name}»…`);
    try {
      const ref = R.TYPE_CODE[ed.item.type] + ':' + ed.item.id;
      const a = await api('POST', `${R.dbu()}/attachments?item=${encodeURIComponent(ref)}`, file, { headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) } });
      ed.item.attachments.push(a);
      const local = R.list(ed.item.type).find(x => x.id === ed.item.id);
      if (local) local.attachments = ed.item.attachments.slice();
      renderAtts(ed);
      R.toast('Вложение добавлено');
      return a;
    } catch (ex) { R.toast(ex.message); return null; }
  }
  function renderAtts(ed) {
    const box = $('[data-atts]', ed.el);
    const list = ed.item.attachments;
    box.innerHTML = list.length ? list.map((a, i) => `<div class="attach" data-att="${i}">
        <div class="thumb">${/^image\//.test(a.mime) ? `<img data-att="${esc(a.id)}" alt="">` : ic(/^image\//.test(a.mime) ? 'image' : 'file')}</div>
        <div class="grow"><div class="ellipsis">${esc(a.name)}</div><div class="small muted">${R.fmtSize(a.size)} · ${R.fmtDate(a.created)}${a.versions && a.versions.length ? ` · версий: ${a.versions.length + 1}` : ''}</div></div>
        ${/^image\//.test(a.mime) && ed.md ? `<button type="button" class="btn sm ghost" data-ins="${i}">В текст</button>` : ''}
        <button type="button" class="icon-btn" data-dl="${i}" title="Скачать">${ic('download')}</button>
        <button type="button" class="icon-btn" data-rm="${i}" title="Удалить">${ic('delete')}</button></div>`).join('') : '<div class="muted small" style="padding:10px 0">Файлы хранятся внутри базы и переносятся вместе с ней</div>';
    R.hydrateImages(box);
    box.onclick = async e => {
      const dl = e.target.closest('[data-dl]'), rm = e.target.closest('[data-rm]'), ins = e.target.closest('[data-ins]');
      try {
        if (dl) await R.downloadAttachment(list[+dl.dataset.dl]);
        if (ins) { const a = list[+ins.dataset.ins]; insertImageTag(ed, a); }
        if (rm) {
          const a = list[+rm.dataset.rm];
          if (!(await R.confirmDlg('Удалить вложение?', `«${a.name}» будет удалён из базы.`))) return;
          await api('DELETE', `${R.dbu()}/attachments/${encodeURIComponent(a.id)}`);
          list.splice(+rm.dataset.rm, 1);
          const local = R.list(ed.item.type).find(x => x.id === ed.item.id);
          if (local) local.attachments = list.slice();
          renderAtts(ed);
        }
      } catch (ex) { R.toast(ex.message); }
    };
  }
  function insertImageTag(ed, a) {
    const k = { event: 'description', task: 'notes', note: 'content', contact: 'notes', password: 'notes' }[ed.item.type];
    if (ed.md) ed.md.flush();
    ed.item[k] = (ed.item[k] ? ed.item[k].replace(/\s*$/, '') + '\n' : '') + `![${a.name.replace(/\.[^.]+$/, '').replace(/[\]\n]/g, ' ')}](att:${a.id})\n`;
    touch(ed);
    const mount = $('[data-md]', ed.el);
    ed.md = R.mdEditor(mount, ed.item[k], v => { ed.item[k] = v; touch(ed); }, { minHeight: ed.item.type === 'note' ? 420 : 160, onImage: () => pickImage(ed) });
  }
  /** Картинка для вставки в текст: загрузить новую или выбрать из вложений. */
  function pickImage(ed) {
    return new Promise(resolve => {
      const imgs = ed.item.attachments.filter(a => /^image\//.test(a.mime));
      R.dialog({
        title: 'Картинка', ok: null, cancel: 'Отмена',
        html: `<label class="btn outline">${ic('upload')}Загрузить картинку<input type="file" accept="image/*" hidden data-up></label>
          ${imgs.length ? '<div class="small muted">или выберите из вложений:</div><div class="pick-list">' + imgs.map(a => `<div class="item" data-pick="${esc(a.id)}"><div class="thumb" style="width:40px;height:40px"><img data-att="${esc(a.id)}" alt="" style="width:40px;height:40px;object-fit:cover"></div><div class="grow ellipsis">${esc(a.name)}</div></div>`).join('') + '</div>' : ''}`,
        onOpen: (form, close) => {
          R.hydrateImages(form);
          $('[data-up]', form).onchange = async e => { const file = e.target.files[0]; if (!file) return; const a = await uploadAttachment(ed, file); close(null); resolve(a); };
          form.addEventListener('click', e => { const p = e.target.closest('[data-pick]'); if (p) { close(null); resolve(imgs.find(a => a.id === p.dataset.pick)); } });
        },
      }).then(() => resolve(null));
    });
  }

  // ================= Сегодня =================
  function renderToday() {
    const now = Date.now(), d0 = R.startOfDay(now), d1 = R.addDays(d0, 1), d7 = R.addDays(d0, 8);
    header('Сегодня', R.fmtDateLong(now) + ' · неделя ' + R.weekNumber(now), addBtn('Событие', 'event') + addBtn('Задача', 'task') + addBtn('Заметка', 'note'));
    bindTop(() => {});
    const occToday = R.occurrences(d0, d1);
    const occWeek = R.occurrences(d1, d7);
    const tasks = R.alive('task').filter(t => t.status !== 'DONE' && ((t.due && t.due < d1) || (t.start && t.start < d1) || t.priority >= 3))
      .sort((a, b) => (a.due || 9e15) - (b.due || 9e15));
    const bdays = R.alive('contact').filter(c => c.birthday).map(c => {
      const b = new Date(c.birthday); let next = new Date(new Date(now).getFullYear(), b.getMonth(), b.getDate()).getTime();
      if (next < d0) next = new Date(new Date(now).getFullYear() + 1, b.getMonth(), b.getDate()).getTime();
      return { c, next, age: new Date(next).getFullYear() - b.getFullYear() };
    }).filter(x => x.next < R.addDays(d0, 15)).sort((a, b) => a.next - b.next);
    const pinned = R.alive('note').filter(n => n.pinned);
    const evLine = o => `<div class="line" data-ref="E:${o.e.id}"><span class="dot" style="background:${R.CAT_COLORS[o.e.category] || R.CAT_COLORS[0]}"></span>
      <div class="grow"><div class="ellipsis">${esc(R.title(o.e))}</div><div class="small muted">${o.e.allDay ? 'весь день' : R.fmtTime(o.start) + '–' + R.fmtTime(o.end)}${o.e.location ? ' · ' + esc(o.e.location) : ''}</div></div></div>`;
    const c = content();
    c.className = 'content single';
    c.innerHTML = `<div class="pane"><div class="hero"><h1>${greeting()}</h1><span class="muted">${esc(R.fmtDateLong(now))}</span></div><div class="dash">
      <div class="card"><h3>${ic('event')}События сегодня</h3>${occToday.map(evLine).join('') || '<div class="muted">Событий нет</div>'}</div>
      <div class="card"><h3>${ic('task')}Задачи на сегодня и просроченные</h3>${tasks.map(t => `<div class="line" data-ref="T:${t.id}">
        <span class="prio" style="background:${R.PRIO_COLORS[t.priority]}"></span><button class="cb" data-done="${t.id}" title="Выполнено"></button>
        <div class="grow"><div class="ellipsis">${esc(R.title(t))}</div><div class="small ${t.due && t.due < now ? '' : 'muted'}" style="${t.due && t.due < now ? 'color:var(--danger)' : ''}">${t.due ? 'до ' + R.fmtDateTime(t.due) : R.PRIO_NAMES[t.priority]}</div></div></div>`).join('') || '<div class="muted">Всё сделано 🎉</div>'}</div>
      <div class="card"><h3>${ic('today')}Ближайшие 7 дней</h3>${occWeek.slice(0, 20).map(o => evLine(o).replace('<div class="small muted">', `<div class="small muted">${R.fmtDate(o.start)}, `)).join('') || '<div class="muted">Ничего не запланировано</div>'}</div>
      <div class="card"><h3>${ic('cake')}Дни рождения</h3>${bdays.map(x => `<div class="line" data-ref="C:${x.c.id}"><div class="avatar" style="background:${R.hashColor(R.title(x.c), R.AVATAR_COLORS)};width:28px;height:28px;font-size:11px">${R.initials(x.c)}</div>
        <div class="grow"><div class="ellipsis">${esc(R.title(x.c))}</div><div class="small muted">${x.next === d0 ? 'сегодня' : R.fmtDate(x.next)}${x.age > 0 && x.age < 150 ? ' · ' + x.age + ' лет' : ''}</div></div></div>`).join('') || '<div class="muted">В ближайшие две недели — нет</div>'}</div>
      ${pinned.length ? `<div class="card"><h3>${ic('pin')}Закреплённые заметки</h3>${pinned.map(n => `<div class="line" data-ref="N:${n.id}"><span class="swatch" style="background:${n.color ? R.NOTE_COLORS[n.color] : 'var(--surface-3)'}"></span><div class="grow ellipsis">${esc(R.title(n))}</div></div>`).join('')}</div>` : ''}
    </div></div>`;
    c.onclick = async e => {
      const cb = e.target.closest('[data-done]');
      if (cb) { e.stopPropagation(); try { R.putLocal(Object.assign(await api('PUT', `${R.dbu()}/items/task/${cb.dataset.done}`, { status: 'DONE', percent: 100 }), { type: 'task' })); R.toast('Задача выполнена'); renderToday(); R.renderNav(); } catch (ex) { R.toast(ex.message); } return; }
      const l = e.target.closest('[data-ref]'); if (l) R.openRef(l.dataset.ref);
    };
  }
  function greeting() { const h = new Date().getHours(); return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'; }

  // ================= Календарь =================
  function renderCalendar() {
    const m0 = S.calMonth, m1 = R.addMonths(m0, 1);
    const d = new Date(m0);
    header('Календарь', `${R.MONTHS[d.getMonth()][0].toUpperCase() + R.MONTHS[d.getMonth()].slice(1)} ${d.getFullYear()}`,
      `<button class="icon-btn" data-cal="-1" title="Предыдущий месяц">${R.ic ? '' : ''}${ic('left')}</button><button class="btn sm outline" data-cal="0">Сегодня</button><button class="icon-btn" data-cal="1" title="Следующий месяц">${ic('right')}</button>` + addBtn('Событие', 'event'));
    $$('[data-cal]', $('#tactions')).forEach(b => b.onclick = () => {
      const v = +b.dataset.cal;
      if (v === 0) { S.calMonth = R.startOfMonth(Date.now()); S.calSel = R.startOfDay(Date.now()); } else S.calMonth = R.addMonths(S.calMonth, v);
      renderCalendar();
    });
    $$('[data-new]', $('#tactions')).forEach(b => b.onclick = () => newItem('event', { start: defaultStart(S.calSel) }));
    const lead = (new Date(m0).getDay() + 6) % 7;
    const gridStart = R.addDays(m0, -lead);
    const weeks = Math.ceil((lead + Math.round((m1 - m0) / R.DAY)) / 7);
    const gridEnd = R.addDays(gridStart, weeks * 7);
    const occ = R.occurrences(gridStart, gridEnd);
    const tasks = R.alive('task').filter(t => t.due && t.due >= gridStart && t.due < gridEnd);
    const today = R.startOfDay(Date.now());
    let cells = R.DOW.map(x => `<div class="dow">${x}</div>`).join('');
    for (let i = 0; i < weeks * 7; i++) {
      const day = R.addDays(gridStart, i), next = R.addDays(day, 1);
      const evs = occ.filter(o => o.start < next && Math.max(o.end, o.start + 1) > day);
      const ts = tasks.filter(t => t.due >= day && t.due < next);
      const items = [...evs.map(o => `<div class="ev" data-ref="E:${o.e.id}" style="background:${R.CAT_COLORS[o.e.category] || R.CAT_COLORS[0]}">${o.e.allDay ? '' : R.fmtTime(o.start) + ' '}${esc(R.title(o.e))}</div>`),
        ...ts.map(t => `<div class="ev" data-ref="T:${t.id}" style="background:${t.status === 'DONE' ? '#9E9E9E' : R.PRIO_COLORS[t.priority]}">✓ ${esc(R.title(t))}</div>`)];
      const inMonth = day >= m0 && day < m1;
      cells += `<div class="day ${inMonth ? '' : 'out'} ${day === today ? 'today' : ''} ${day === S.calSel ? 'sel' : ''}" data-day="${day}">
        <div class="row"><span class="num">${new Date(day).getDate()}</span>${(i % 7 === 0) ? `<span class="small muted" title="Неделя">${R.weekNumber(day)}</span>` : ''}</div>
        ${items.slice(0, 4).join('')}${items.length > 4 ? `<div class="more">ещё ${items.length - 4}</div>` : ''}</div>`;
    }
    const dayOcc = R.occurrences(S.calSel, R.addDays(S.calSel, 1));
    const dayTasks = R.alive('task').filter(t => t.due && t.due >= S.calSel && t.due < R.addDays(S.calSel, 1));
    const c = content();
    c.className = 'content';
    c.style.gridTemplateColumns = '';
    c.innerHTML = `<div class="pane" style="padding:14px;order:2;border-left:1px solid var(--line);background:var(--surface)">
        <div class="row"><b class="grow">${esc(R.fmtDateLong(S.calSel))}</b><button class="btn sm ghost" data-newday>${ic('add')}Событие</button></div>
        <div class="agenda" style="margin-top:8px">${dayOcc.map(o => `<div class="item" data-ref="E:${o.e.id}"><span class="dot" style="background:${R.CAT_COLORS[o.e.category] || R.CAT_COLORS[0]}"></span><div class="grow"><div class="t ellipsis">${esc(R.title(o.e))}</div><div class="s">${o.e.allDay ? 'весь день' : R.fmtTime(o.start) + '–' + R.fmtTime(o.end)}${o.e.recurrence !== 'NONE' ? ' · ' + R.RECUR[o.e.recurrence].toLowerCase() : ''}</div></div></div>`).join('')}
        ${dayTasks.map(t => `<div class="item ${t.status === 'DONE' ? 'done' : ''}" data-ref="T:${t.id}"><span class="prio" style="background:${R.PRIO_COLORS[t.priority]}"></span><div class="grow"><div class="t ellipsis">${esc(R.title(t))}</div><div class="s">задача · до ${R.fmtTime(t.due)}</div></div></div>`).join('')}
        ${!dayOcc.length && !dayTasks.length ? '<div class="muted" style="padding:10px 0">Свободный день</div>' : ''}</div></div>
      <div class="pane" style="padding:14px;order:1"><div class="cal">${cells}</div></div>`;
    c.style.gridTemplateColumns = window.innerWidth > 900 ? '1fr 320px' : '';
    c.onclick = e => {
      const r = e.target.closest('[data-ref]');
      if (r) { e.stopPropagation(); return R.openRef(r.dataset.ref); }
      if (e.target.closest('[data-newday]')) return newItem('event', { start: defaultStart(S.calSel) });
      const day = e.target.closest('[data-day]');
      if (day) { const v = +day.dataset.day; if (v === S.calSel && e.detail === 2) return newItem('event', { start: defaultStart(v) }); S.calSel = v; renderCalendar(); }
    };
    c.ondblclick = e => { const day = e.target.closest('[data-day]'); if (day && !e.target.closest('[data-ref]')) newItem('event', { start: defaultStart(+day.dataset.day) }); };
  }
  function defaultStart(day) { const d = new Date(day); d.setHours(9, 0, 0, 0); return d.getTime(); }

  // ================= Теги =================
  function renderTagsModule() {
    const tags = R.allTags();
    header('Теги', `${tags.length} тегов — общие для всех модулей`);
    const c = content();
    c.className = 'content' + (S.tagSel ? ' has-detail' : '');
    const items = [];
    if (S.tagSel) for (const t of Object.keys(R.TABLE)) for (const x of R.alive(t)) if (x.tags.some(g => g.toLowerCase() === S.tagSel.toLowerCase())) items.push(x);
    if (S.tagSel) for (const x of (S.data.mindmaps || [])) if (!x.deletedAt && x.tags.some(g => g.toLowerCase() === S.tagSel.toLowerCase())) items.push(x);
    c.innerHTML = `<div class="pane list-pane">${tags.map(t => { const col = R.tagColor(t.name); return `<div class="item ${S.tagSel && S.tagSel.toLowerCase() === t.name.toLowerCase() ? 'sel' : ''}" data-tag="${esc(t.name)}">
        <span class="swatch" style="background:${col || 'var(--surface-3)'};width:14px;height:14px"></span><div class="grow t">#${esc(t.name)}</div><span class="muted small">${t.n}</span></div>`; }).join('') || '<div class="empty">Тегов пока нет. Добавьте тег в любом элементе.</div>'}</div>
      <div class="pane detail-pane">${S.tagSel ? `<div class="detail"><div class="ed-head"><button class="icon-btn" data-tagback>${ic('back')}</button><h2 style="margin:0" class="grow">#${esc(S.tagSel)}</h2>
        <button class="btn sm outline" data-tagren>Переименовать</button><button class="btn sm outline" data-tagcol>Цвет</button></div>
        <div class="card" style="padding:0">${items.map(x => `<div class="item" data-ref="${x.type === 'mindmap' ? 'K' : R.TYPE_CODE[x.type]}:${x.id}">${ic(x.type)}<div class="grow"><div class="t ellipsis">${esc(R.title(x))}</div><div class="s">${R.TYPE_NAME[x.type]}</div></div></div>`).join('')}</div></div>`
        : '<div class="empty"><div>Выберите тег, чтобы увидеть все связанные элементы: проект целиком — задачи, заметки, контакты, события</div></div>'}</div>`;
    c.onclick = async e => {
      const t = e.target.closest('[data-tag]'); if (t) { S.tagSel = t.dataset.tag; return renderTagsModule(); }
      if (e.target.closest('[data-tagback]')) { S.tagSel = null; return renderTagsModule(); }
      const r = e.target.closest('[data-ref]'); if (r) return R.openRef(r.dataset.ref);
      if (e.target.closest('[data-tagren]')) {
        const v = await R.dialog({ title: 'Переименовать тег', fields: [{ name: 'to', label: 'Новое имя', value: S.tagSel }], ok: 'Переименовать' });
        if (v && v.to.trim()) { try { await api('POST', `${R.dbu()}/tags/rename`, { from: S.tagSel, to: v.to }); await R.reload(); S.tagSel = v.to.trim().replace(/^#/, ''); renderTagsModule(); R.renderNav(); } catch (ex) { R.toast(ex.message); } }
      }
      if (e.target.closest('[data-tagcol]')) {
        const cur = (S.data.tagInfo[S.tagSel.toLowerCase()] || { color: -1 }).color;
        const curHex = R.tagColorHex(cur) || R.TAG_COLORS[0];
        const v = await R.dialog({
          title: 'Цвет тега',
          html: `<div class="tag-palette">${R.TAG_COLORS.map(h => `<button type="button" class="tag-sw ${h === R.tagColorHex(cur) ? 'sel' : ''}" data-hex="${h}" style="background:${h}" title="${h}"></button>`).join('')}</div>`,
          fields: [{ name: 'hex', label: 'Свой цвет (цветовой круг)', type: 'color', value: curHex }, { name: 'none', label: 'Без цвета', type: 'checkbox', value: cur < 0 }],
          ok: 'Сохранить',
          onOpen: form => {
            const pal = form.querySelector('.tag-palette');
            const mark = h => pal.querySelectorAll('.tag-sw').forEach(b => b.classList.toggle('sel', b.dataset.hex === h.toUpperCase()));
            pal.onclick = e => { const b = e.target.closest('[data-hex]'); if (!b) return; form.elements.hex.value = b.dataset.hex.toLowerCase(); form.elements.none.checked = false; mark(b.dataset.hex); };
            form.elements.hex.oninput = () => { form.elements.none.checked = false; mark(form.elements.hex.value); };
          },
        });
        if (v) {
          const color = v.none ? -1 : R.tagColorCode(v.hex);
          try { await api('PUT', `${R.dbu()}/tags/${encodeURIComponent(S.tagSel.toLowerCase())}`, { name: S.tagSel, color }); S.data.tagInfo[S.tagSel.toLowerCase()] = { name: S.tagSel, color }; renderTagsModule(); R.renderNav(); } catch (ex) { R.toast(ex.message); }
        }
      }
    };
  }

  // ================= Карты мыслей (просмотр) =================
  const isDarkUi = () => {
    const m = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().match(/^#([0-9a-f]{6})$/i);
    if (!m) return false;
    const n = parseInt(m[1], 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.5;
  };
  function renderMindMaps() {
    const maps = ((S.data && S.data.mindmaps) || []).filter(m => !m.deletedAt).sort((a, b) => b.modified - a.modified);
    header('Карты мыслей', `${maps.length} карт · создание и редактирование — в приложении Android`);
    const c = content();
    c.className = 'content single';
    c.innerHTML = maps.length ? `<div class="mm-grid">${maps.map(m => `<div class="card mm-card" data-mm="${esc(m.id)}">
        <div class="mm-thumb">${MindMapView.svg(m, { maxDepth: 2, dark: isDarkUi() })}</div>
        <div class="mm-meta"><div class="t ellipsis">${esc(R.title(m))}</div>
        <div class="s muted small">${MindMapView.count(m)} узлов · ${R.fmtDateTime(m.modified)}</div>
        ${m.tags.length ? `<div>${R.tagChips(m.tags)}</div>` : ''}</div></div>`).join('')}</div>`
      : `<div class="empty"><div>${ic('mindmap')}</div><div>Карт мыслей пока нет.<br>Создайте карту в приложении Reslex PIM на Android — она появится здесь.</div></div>`;
    c.onclick = e => {
      const card = e.target.closest('[data-mm]');
      if (card) openMindMap(maps.find(m => m.id === card.dataset.mm));
    };
  }
  function openMindMap(m) {
    if (!m) return;
    const ov = document.createElement('div');
    ov.className = 'overlay';
    const links = m.links.map(l => { const x = R.byRef(l); return x ? `<span class="tagchip" data-ref="${esc(l)}" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">${ic(x.type)} ${esc(R.title(x))}</span>` : ''; }).join(' ');
    ov.innerHTML = `<div class="dialog wide" style="max-width:1100px;width:96vw"><div class="body" style="padding:14px 20px 20px;max-height:92vh;overflow:auto">
      <div class="ed-head"><h2 class="grow" style="margin:0">${esc(R.title(m))}</h2>
        <button class="btn sm outline" data-mmview="map">Карта</button><button class="btn sm outline" data-mmview="list">Структура</button>
        <button class="icon-btn" data-close title="Закрыть">${ic('close')}</button></div>
      <div class="muted small" style="margin:4px 0 10px">${MindMapView.count(m)} узлов · только просмотр — редактирование в приложении Android${m.deletedAt ? ' · в корзине' : ''}</div>
      <div class="mm-view">${MindMapView.svg(m, { dark: isDarkUi() })}</div>
      <div class="mm-list" hidden>${MindMapView.outline(m)}</div>
      ${m.tags.length ? `<div style="margin-top:10px">${R.tagChips(m.tags)}</div>` : ''}
      ${links ? `<div style="margin-top:10px"><div class="small muted">Связи</div>${links}</div>` : ''}
    </div></div>`;
    document.body.appendChild(ov);
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    ov.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) return close();
      const v = e.target.closest('[data-mmview]');
      if (v) { $('.mm-view', ov).hidden = v.dataset.mmview !== 'map'; $('.mm-list', ov).hidden = v.dataset.mmview !== 'list'; return; }
      const r = e.target.closest('[data-ref]');
      if (r) { const x = R.byRef(r.dataset.ref); if (x && x !== m) { close(); openInDialog(x); } }
    });
  }

  // ================= Поиск =================
  function renderSearch() {
    header('Поиск', 'Во всех модулях · #тег — поиск по тегу');
    const c = content();
    c.className = 'content' + (S.sel ? ' has-detail' : '');
    c.innerHTML = `<div class="pane list-pane"><div class="toolbar"><input class="input" id="sq" placeholder="Что найти? Например: отчёт, #проект" value="${esc(S.query)}"></div><div id="sres"></div></div><div class="pane detail-pane" id="dp"><div class="empty"><div>Результаты из событий, задач, заметок, контактов и паролей</div></div></div>`;
    const draw = () => {
      const q = S.query.trim();
      const res = $('#sres');
      if (!q) { res.innerHTML = '<div class="empty">Введите запрос</div>'; return; }
      let html = '';
      for (const t of Object.keys(R.TABLE)) {
        const found = R.alive(t).filter(x => R.matches(x, q));
        if (!found.length) continue;
        html += `<div class="group-h">${R.TYPE_NAME[t]} · ${found.length}</div>` + found.slice(0, 100).map(x => `<div class="item ${sel(x)}" data-ref="${R.TYPE_CODE[t]}:${x.id}">${ic(t)}<div class="grow"><div class="t ellipsis">${esc(R.title(x))}</div><div class="s ellipsis">${esc(snippet(x, q))}</div></div></div>`).join('');
      }
      res.innerHTML = html || '<div class="empty">Ничего не найдено</div>';
    };
    const sq = $('#sq');
    sq.oninput = () => { S.query = sq.value; draw(); };
    setTimeout(() => sq.focus(), 30);
    draw();
    c.onclick = async e => {
      const r = e.target.closest('[data-ref]'); if (!r) return;
      await R.flushEditor();
      const x = R.byRef(r.dataset.ref);
      S.sel = { type: x.type, id: x.id };
      c.classList.add('has-detail');
      $$('#sres .item').forEach(i => i.classList.toggle('sel', i === r));
      openEditor($('#dp'), x, false, { onClose: () => { S.sel = null; c.classList.remove('has-detail'); $('#dp').innerHTML = ''; } });
    };
  }
  function snippet(x, q) {
    const s = Md.plain([x.description, x.notes, x.content, x.login, x.company].filter(Boolean).join(' ')).replace(/\s+/g, ' ');
    const i = s.toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? s.slice(0, 90) : (i > 30 ? '…' : '') + s.slice(Math.max(0, i - 30), i + 60);
  }

  // ================= Корзина =================
  function renderTrash() {
    const items = [];
    for (const t of Object.keys(R.TABLE)) for (const x of R.list(t)) if (x.deletedAt) items.push(x);
    items.sort((a, b) => b.deletedAt - a.deletedAt);
    header('Корзина', `${items.length} элементов`, items.length ? '<button class="btn sm danger" data-empty>Очистить корзину</button>' : '');
    const c = content();
    c.className = 'content single';
    c.innerHTML = `<div class="pane"><div style="max-width:900px;margin:0 auto;padding:14px">${items.map(x => `<div class="item" style="background:var(--surface)">${ic(x.type)}
      <div class="grow"><div class="t ellipsis">${esc(R.title(x))}</div><div class="s">${R.TYPE_NAME[x.type]} · удалено ${R.fmtDateTime(x.deletedAt)}</div></div>
      <button class="btn sm outline" data-restore="${R.TYPE_CODE[x.type]}:${x.id}">${ic('restore')}Восстановить</button>
      <button class="icon-btn" data-purge="${R.TYPE_CODE[x.type]}:${x.id}" title="Удалить навсегда">${ic('delete')}</button></div>`).join('') || '<div class="empty" style="height:50vh"><div>Корзина пуста</div></div>'}</div></div>`;
    const empty = $('[data-empty]', $('#tactions'));
    if (empty) empty.onclick = async () => { if (await R.confirmDlg('Очистить корзину?', 'Элементы и их вложения будут удалены навсегда.')) { await api('POST', `${R.dbu()}/trash/empty`); await R.reload(); renderTrash(); R.renderNav(); } };
    c.onclick = async e => {
      const r = e.target.closest('[data-restore],[data-purge]'); if (!r) return;
      const ref = r.dataset.restore || r.dataset.purge;
      const [code, id] = ref.split(':'); const type = R.CODE_TYPE[code];
      try {
        if (r.dataset.restore) await api('POST', `${R.dbu()}/items/${type}/${id}/trash`, { restore: true });
        else { if (!(await R.confirmDlg('Удалить навсегда?', 'Восстановить будет нельзя.'))) return; await api('DELETE', `${R.dbu()}/items/${type}/${id}`); }
        await R.reload(); renderTrash(); R.renderNav();
      } catch (ex) { R.toast(ex.message); }
    };
  }

  // ================= Настройки =================
  async function renderSettings() {
    header('Настройки', 'Оформление, база данных, учётная запись');
    const info = S.data.info;
    const c = content();
    c.className = 'content single';
    c.innerHTML = `<div class="pane"><div class="detail" style="max-width:860px">
      <div class="sec" style="margin-top:0"><h3>Тема оформления</h3>${R.themeTiles(localStorage.getItem('reslex.theme') || 'system')}</div>
      <div class="sec"><h3>Редактор текста</h3><div class="card col">
        <label class="field"><span>Режим по умолчанию</span><select class="input" id="edmode"><option value="wysiwyg" ${S.editorMode !== 'md' ? 'selected' : ''}>Визуальный (WYSIWYG)</option><option value="md" ${S.editorMode === 'md' ? 'selected' : ''}>Код Markdown</option></select></label>
        <div class="small muted">Переключиться можно в любой момент кнопкой «Визуально / Markdown» на панели редактора. Разметка совместима с приложением для Android.</div></div></div>
      <div class="sec"><h3>База «${esc(S.db.name)}»</h3><div class="card col">
        <div class="grid2 small">
          <div>Формат: <b>SQLite 3${info.encrypted ? ' + SQLCipher 4 (AES-256)' : ''}</b>, схема v${info.schema}</div>
          <div>Размер файла: <b>${R.fmtSize(info.size)}</b>, вложения: <b>${R.fmtSize(info.attachmentBytes)}</b></div>
          <div>Создана: ${info.created ? R.fmtDateTime(info.created) : '—'}</div><div>Изменена: ${info.modified ? R.fmtDateTime(info.modified) : '—'}</div>
          <div>События: ${info.counts.events}, задачи: ${info.counts.tasks}, заметки: ${info.counts.notes}</div><div>Контакты: ${info.counts.contacts}, пароли: ${info.counts.passwords}</div>
        </div>
        <div class="row wrap">
          <button class="btn outline" data-s="download">${ic('download')}Скачать файл .epim</button>
          <button class="btn outline" data-s="pw">${ic('lock')}${info.encrypted ? 'Сменить пароль файла' : 'Зашифровать паролем'}</button>
          ${info.encrypted ? '<button class="btn danger" data-s="nopw">Снять шифрование</button>' : ''}
          <button class="btn outline" data-s="check">${ic('check')}Проверить целостность</button>
          <button class="btn outline" data-s="reload">${ic('refresh')}Перечитать</button>
        </div>
        <div class="small muted">Скачанный файл открывается в приложении Reslex PIM на телефоне: «База данных → Открыть файл». Пароль файла не хранится на сервере — он нужен при каждом открытии.</div></div></div>
      <div class="sec"><h3>Категории событий и задач</h3><div class="card"><div class="grid2">${S.data.categories.map((n, i) => `<label class="field"><span><i class="swatch" style="display:inline-block;background:${R.CAT_COLORS[i]}"></i> Категория ${i + 1}</span><input class="input" data-cat="${i}" value="${esc(n)}"></label>`).join('')}</div>
        <button class="btn sm" data-s="cats" style="margin-top:10px">Сохранить названия</button></div></div>
      <div class="sec"><h3>Учётная запись</h3><div class="card row wrap"><div class="grow">Вы вошли как <b>${esc(S.user)}</b>${S.admin ? ' (администратор)' : ''}</div>
        <button class="btn outline" data-s="mypw">Сменить пароль</button>${S.admin ? '<button class="btn outline" data-s="users">Пользователи</button>' : ''}</div></div>
      <div class="sec small muted">Reslex PIM Web · сеанс завершается через 30 минут бездействия · файлы баз совместимы с Reslex PIM / EPIM Mobile для Android</div>
    </div></div>`;
    $('#edmode').onchange = e => { S.editorMode = e.target.value; localStorage.setItem('reslex.editor', S.editorMode); R.toast('Сохранено'); };
    c.onclick = async e => {
      const t = e.target.closest('[data-theme-id]');
      if (t) { R.setTheme(t.dataset.themeId); $$('.theme-tile', c).forEach(x => x.classList.toggle('on', x === t)); return; }
      const b = e.target.closest('[data-s]'); if (!b) return;
      try {
        switch (b.dataset.s) {
          case 'download': { const r = await api('GET', R.dbsu(S.db.scope, S.db.name) + '/download', undefined, { raw: true }); R.saveBlob(await r.blob(), S.db.name + '.epim'); break; }
          case 'pw': {
            const v = await R.dialog({ title: info.encrypted ? 'Новый пароль файла' : 'Зашифровать базу', ok: 'Применить', html: '<p class="small muted">Запомните пароль: без него файл не открыть ни на сервере, ни на телефоне.</p>',
              fields: [{ name: 'password', label: 'Пароль (от 4 символов)', type: 'password', autocomplete: 'new-password' }, { name: 'password2', label: 'Повторите', type: 'password', autocomplete: 'new-password' }],
              onOpen: f => { f._validate = v => (v.password !== v.password2 ? 'Пароли не совпадают' : v.password.length < 4 ? 'Не короче 4 символов' : null); } });
            if (!v) return;
            await api('POST', R.dbu() + '/password', { password: v.password }); S.data.info = await api('GET', R.dbu() + '/info'); R.toast('Файл зашифрован'); renderSettings(); break;
          }
          case 'nopw':
            if (!(await R.confirmDlg('Снять шифрование?', 'Файл будет храниться в открытом виде.', 'Снять'))) return;
            await api('POST', R.dbu() + '/password', { password: '' }); S.data.info = await api('GET', R.dbu() + '/info'); R.toast('Шифрование снято'); renderSettings(); break;
          case 'check': { const r = await api('GET', R.dbu() + '/check'); R.toast(r.result.join(', ') === 'ok' ? 'Проверка пройдена: ошибок нет' : 'Найдены ошибки: ' + r.result.slice(0, 3).join('; ')); break; }
          case 'reload': await R.reload(); R.toast('Данные перечитаны из файла'); renderSettings(); R.renderNav(); break;
          case 'cats': { const cats = $$('[data-cat]', c).map(i => i.value); await api('PUT', R.dbu() + '/categories', { categories: cats }); S.data.categories = cats; R.toast('Категории сохранены'); break; }
          case 'mypw': R.changePassword(); break;
          case 'users': R.manageUsers(); break;
          default:
        }
      } catch (ex) { R.toast(ex.message); }
    };
  }

  window.addEventListener('resize', () => { if (S.module === 'calendar' && $('#content')) $('#content').style.gridTemplateColumns = window.innerWidth > 900 ? '1fr 320px' : ''; });
  window.addEventListener('beforeunload', e => { if (ED && ED.dirty) { R.flushEditor(); e.preventDefault(); e.returnValue = ''; } });
})();
