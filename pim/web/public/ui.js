'use strict';
/* Экраны: вход, библиотека баз, рабочее пространство с модулями и редакторами элементов. */
(() => {
  const R = window.__R;
  const { S, $, $$, esc, ic, api } = R;
  const app = () => $('#app');

  // ================= Вход =================
  R.showLogin = async function (msg) {
    let setup = false;
    try { setup = (await api('GET', '/status')).setup; } catch { /* сервер недоступен — покажем вход */ }
    app().innerHTML = `
      <div class="auth"><form class="auth-card col" novalidate>
        <img class="logo" src="logo.png" alt="Reslex">
        <h1>Reslex PIM</h1>
        <p class="sub">${setup ? 'Первый запуск: создайте администратора' : 'Вход в веб-версию'}</p>
        ${setup ? `<label class="field"><span>Код настройки (выведен в консоли сервера)</span><input class="input" name="code" autocomplete="off" required></label>` : ''}
        <label class="field"><span>Логин</span><input class="input" name="username" autocomplete="username" required></label>
        <label class="field"><span>Пароль</span><input class="input" name="password" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required></label>
        ${setup ? `<label class="field"><span>Повторите пароль</span><input class="input" name="password2" type="password" autocomplete="new-password"></label>` : ''}
        <div class="error">${esc(msg || '')}</div>
        <button class="btn">${setup ? 'Создать и войти' : 'Войти'}</button>
        <p class="small muted" style="text-align:center;margin:6px 0 0">Файлы баз .epim — те же, что в приложении Reslex PIM для Android</p>
      </form></div>`;
    const f = $('form', app());
    setTimeout(() => (f.elements.code || f.elements.username).focus(), 30);
    f.onsubmit = async e => {
      e.preventDefault();
      const err = $('.error', f);
      const v = Object.fromEntries(new FormData(f));
      if (setup && v.password !== v.password2) { err.textContent = 'Пароли не совпадают'; return; }
      const btn = $('button', f); btn.disabled = true; err.textContent = '';
      try {
        const r = await api('POST', setup ? '/setup' : '/login', v, { noLogout: true });
        S.token = r.token; sessionStorage.setItem('reslex.token', r.token);
        await boot();
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
    };
  };

  async function boot() {
    if (!S.token) return R.showLogin();
    try {
      const me = await api('GET', '/me');
      S.user = me.user; S.admin = me.admin; S.shared = me.shared;
    } catch { return; }
    if (S.db) {
      try { await R.reload(); return showWorkspace(); } catch { S.db = null; sessionStorage.removeItem('reslex.db'); }
    }
    showLibrary();
  }

  // ================= Библиотека баз =================
  async function showLibrary() {
    S.data = null;
    app().innerHTML = `<div class="lib">
      <div class="lib-head"><img src="logo.png" alt=""><div class="grow"><h1>Базы данных</h1>
        <div class="muted">Файлы .epim с телефона: загрузите, работайте в браузере, скачайте обратно</div></div>
        <button class="btn outline" data-a="user">${ic('contact')}<span>${esc(S.user)}</span></button></div>
      <div class="row wrap" style="margin-bottom:14px">
        <button class="btn" data-a="create">${ic('add')}Новая база</button>
        <label class="btn outline">${ic('upload')}Загрузить файл .epim<input type="file" accept=".epim,application/octet-stream" hidden></label>
      </div>
      <div id="dbs"><div class="muted">Загрузка…</div></div>
      <div class="dropzone">Перетащите сюда файл базы (.epim) — он загрузится в вашу папку на сервере</div>
    </div>`;
    const root = $('.lib', app());
    $('input[type=file]', root).onchange = e => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ''; };
    const dz = $('.dropzone', root);
    root.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    root.ondragleave = () => dz.classList.remove('over');
    root.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) upload(f); };
    root.onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'user') return userMenu(b);
      if (a === 'create') {
        const v = await R.dialog({ title: 'Новая база', fields: [{ name: 'name', label: 'Имя файла', value: 'Моя база' }, { name: 'password', label: 'Пароль файла (необязательно, шифрование SQLCipher)', type: 'password', autocomplete: 'new-password' }], ok: 'Создать' });
        if (!v) return;
        try { await api('POST', '/dbs', v); R.toast('База создана'); await openDb('own', v.name.trim(), v.password); } catch (ex) { R.toast(ex.message); }
        return;
      }
      const row = b.closest('[data-name]');
      const scope = row.dataset.scope, name = row.dataset.name, enc = row.dataset.enc === '1';
      if (a === 'open') {
        let pw = '';
        if (enc) {
          const v = await R.dialog({ title: `База «${name}» зашифрована`, fields: [{ name: 'pw', label: 'Пароль файла', type: 'password', autocomplete: 'current-password' }], ok: 'Открыть' });
          if (!v) return; pw = v.pw;
        }
        openDb(scope, name, pw);
      }
      if (a === 'download') {
        try { const r = await api('GET', R.dbsu(scope, name) + '/download', undefined, { raw: true }); R.saveBlob(await r.blob(), name + '.epim'); } catch (ex) { R.toast(ex.message); }
      }
      if (a === 'more') {
        R.popupMenu(b, [
          { label: 'Переименовать', run: async () => {
            const v = await R.dialog({ title: 'Переименовать', fields: [{ name: 'name', label: 'Новое имя', value: name }], ok: 'Сохранить' });
            if (v) try { await api('POST', R.dbsu(scope, name) + '/rename', v); loadDbs(); } catch (ex) { R.toast(ex.message); }
          } },
          { label: 'Удалить с сервера', icon: 'delete', run: async () => {
            if (await R.confirmDlg('Удалить базу?', `Файл «${name}.epim» будет перемещён в удалённые на сервере. Скачайте копию, если она нужна.`)) {
              try { await api('DELETE', R.dbsu(scope, name)); loadDbs(); } catch (ex) { R.toast(ex.message); }
            }
          } },
        ]);
      }
    };
    loadDbs();
  }

  async function loadDbs() {
    const box = $('#dbs'); if (!box) return;
    try {
      const dbs = await api('GET', '/dbs');
      box.innerHTML = dbs.length ? dbs.map(d => `
        <div class="db-row" data-scope="${d.scope}" data-name="${esc(d.name)}" data-enc="${d.encrypted ? 1 : 0}">
          <div class="ic">${ic(d.encrypted ? 'lock' : 'storage')}</div>
          <div class="grow"><div class="ellipsis" style="font-weight:600">${esc(d.name)}.epim</div>
          <div class="small muted">${R.fmtSize(d.size)} · изменена ${R.fmtDateTime(d.modified)}${d.encrypted ? ' · зашифрована' : ''}${d.scope === 'shared' ? ' · общая папка сервера' : ''}</div></div>
          <button class="btn sm" data-a="open">Открыть</button>
          <button class="icon-btn" data-a="download" title="Скачать файл">${ic('download')}</button>
          ${d.scope === 'own' ? `<button class="icon-btn" data-a="more" title="Ещё">${ic('more')}</button>` : ''}
        </div>`).join('') : '<div class="card muted">Баз пока нет. Создайте новую или загрузите файл .epim, сохранённый на телефоне («База данных → Сохранить копию»).</div>';
    } catch (ex) { box.innerHTML = `<div class="error">${esc(ex.message)}</div>`; }
  }

  async function upload(file) {
    if (file.size > 1024 * 1024 * 1024) return R.toast('Файл больше 1 ГБ');
    R.toast('Загрузка…');
    try {
      const r = await api('POST', '/dbs/upload', file, { headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) } });
      R.toast(`Загружено: ${r.name}.epim`);
      loadDbs();
    } catch (ex) { R.toast(ex.message); }
  }

  async function openDb(scope, name, password) {
    try {
      await api('POST', R.dbsu(scope, name) + '/open', { password: password || '' });
      S.db = { scope, name }; sessionStorage.setItem('reslex.db', JSON.stringify(S.db));
      await R.reload();
      showWorkspace();
    } catch (ex) { R.toast(ex.message); }
  }

  function userMenu(anchor) {
    R.popupMenu(anchor, [
      { label: 'Сменить пароль', icon: 'lock', run: changePassword },
      ...(S.admin ? [{ label: 'Пользователи', icon: 'people', run: manageUsers }] : []),
      { label: 'Тема оформления', icon: 'settings', run: themeDialog },
      { label: 'Выйти', icon: 'logout', run: async () => { try { await api('POST', '/logout'); } catch { /* ignore */ } R.logoutLocal(); } },
    ]);
  }

  async function changePassword() {
    const v = await R.dialog({
      title: 'Смена пароля', ok: 'Сменить',
      fields: [{ name: 'current', label: 'Текущий пароль', type: 'password', autocomplete: 'current-password' },
        { name: 'password', label: 'Новый пароль (от 8 символов)', type: 'password', autocomplete: 'new-password' },
        { name: 'password2', label: 'Повторите новый пароль', type: 'password', autocomplete: 'new-password' }],
      onOpen: f => { f._validate = v => (v.password !== v.password2 ? 'Пароли не совпадают' : v.password.length < 8 ? 'Не короче 8 символов' : null); },
    });
    if (!v) return;
    try { await api('POST', '/password', v); R.toast('Пароль изменён, другие сеансы завершены'); } catch (ex) { R.toast(ex.message); }
  }

  async function manageUsers() {
    const render = async (box) => {
      const us = await api('GET', '/users');
      box.innerHTML = us.map(u => `<div class="attach" data-u="${esc(u.username)}"><div class="avatar" style="background:${R.hashColor(u.username, R.AVATAR_COLORS)}">${esc(u.username[0].toUpperCase())}</div>
        <div class="grow"><b>${esc(u.username)}</b>${u.admin ? ' <span class="tagchip">админ</span>' : ''}<div class="small muted">вход: ${u.lastLogin ? R.fmtDateTime(u.lastLogin) : 'не входил'}</div></div>
        <button type="button" class="btn sm outline" data-ua="pw">Пароль</button>${u.username !== S.user ? `<button type="button" class="icon-btn" data-ua="del" title="Удалить">${ic('delete')}</button>` : ''}</div>`).join('');
    };
    R.dialog({
      title: 'Пользователи', ok: null, cancel: 'Закрыть', wide: true,
      html: '<div class="users"></div><button type="button" class="btn outline" data-ua="add">' + ic('add') + 'Добавить пользователя</button>',
      onOpen: async form => {
        const box = $('.users', form);
        await render(box);
        form.addEventListener('click', async e => {
          const b = e.target.closest('[data-ua]'); if (!b) return;
          const u = b.closest('[data-u]') && b.closest('[data-u]').dataset.u;
          try {
            if (b.dataset.ua === 'add') {
              const v = await R.dialog({ title: 'Новый пользователь', ok: 'Создать', fields: [{ name: 'username', label: 'Логин' }, { name: 'password', label: 'Пароль (от 8 символов)', type: 'password', autocomplete: 'new-password' }, { name: 'admin', label: 'Администратор', type: 'checkbox' }] });
              if (v) { await api('POST', '/users', v); R.toast('Пользователь создан'); }
            } else if (b.dataset.ua === 'pw') {
              const v = await R.dialog({ title: `Пароль для ${u}`, ok: 'Сохранить', fields: [{ name: 'password', label: 'Новый пароль', type: 'password', autocomplete: 'new-password' }] });
              if (v) { await api('POST', `/users/${encodeURIComponent(u)}/password`, v); R.toast('Пароль изменён'); }
            } else if (b.dataset.ua === 'del') {
              if (await R.confirmDlg('Удалить пользователя?', `${u} больше не сможет войти. Его файлы баз останутся на сервере.`)) await api('DELETE', `/users/${encodeURIComponent(u)}`);
            }
            await render(box);
          } catch (ex) { R.toast(ex.message); }
        });
      },
    });
  }

  function themeTiles(cur) {
    return `<div class="theme-grid">${R.THEMES.map(([id, name, [bg, accent, bar]]) => `
      <button type="button" class="theme-tile ${id === cur ? 'on' : ''}" data-theme-id="${id}">
        <div class="pv" style="background:${bg}"><div class="b" style="background:${id === 'carmine' ? accent : bg};border-bottom:1px solid ${bar}"></div>
        <div class="c"><i style="background:${accent};width:40%"></i><i style="background:${bar};width:80%"></i><i style="background:${bar};width:60%"></i></div></div>
        <div class="nm">${esc(name)}</div></button>`).join('')}</div>`;
  }
  function themeDialog() {
    R.dialog({
      title: 'Тема оформления', ok: null, cancel: 'Готово', wide: true, html: themeTiles(localStorage.getItem('reslex.theme') || 'system'),
      onOpen: form => form.addEventListener('click', e => {
        const t = e.target.closest('[data-theme-id]'); if (!t) return;
        R.setTheme(t.dataset.themeId);
        $$('.theme-tile', form).forEach(x => x.classList.toggle('on', x === t));
      }),
    });
  }
  R.themeTiles = themeTiles;
  R.changePassword = changePassword;
  R.manageUsers = manageUsers;

  // ================= Рабочее пространство =================
  const MODULES = [
    ['today', 'Сегодня', 'today'], ['calendar', 'Календарь', 'event'], ['tasks', 'Задачи', 'task'], ['notes', 'Заметки', 'note'],
    ['contacts', 'Контакты', 'contact'], ['passwords', 'Пароли', 'password'], ['mindmaps', 'Карты мыслей', 'mindmap'],
  ];
  const EXTRA = [['tags', 'Теги', 'tag'], ['search', 'Поиск', 'search'], ['trash', 'Корзина', 'delete'], ['settings', 'Настройки', 'settings']];

  function showWorkspace() {
    app().innerHTML = `<div class="shell">
      <aside class="side">
        <div class="brand"><img src="logo.png" alt=""><div><b>Reslex PIM</b><div class="small muted">${esc(R.fmtDateLong(Date.now()))}</div></div></div>
        <div class="db-chip" data-a="lib" title="Сменить базу">${ic(S.data.info.encrypted ? 'lock' : 'storage')}
          <div class="grow"><div class="ellipsis" style="font-weight:600">${esc(S.db.name)}</div><div class="small muted">База данных${S.data.info.encrypted ? ' · зашифрована' : ''}</div></div></div>
        <nav class="nav"></nav>
        <div class="side-foot"><div class="avatar" style="background:${R.hashColor(S.user, R.AVATAR_COLORS)};width:28px;height:28px;font-size:12px">${esc(S.user[0].toUpperCase())}</div>
          <div class="grow ellipsis">${esc(S.user)}</div>
          <button class="icon-btn" data-a="user" title="Учётная запись">${ic('more')}</button></div>
      </aside>
      <main class="main">
        <header class="topbar"><button class="icon-btn menu-btn" data-a="drawer" title="Меню">${ic('menu')}</button>
          <div class="grow"><h2 id="mtitle"></h2><div class="sub" id="msub"></div></div>
          <div id="tactions" class="row"></div></header>
        <div class="content" id="content"></div>
      </main></div>`;
    const shell = $('.shell');
    shell.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]');
      if (!b) { if (shell.classList.contains('drawer') && !e.target.closest('.side')) shell.classList.remove('drawer'); return; }
      const a = b.dataset.a;
      if (a === 'drawer') { shell.classList.toggle('drawer'); return; }
      if (a === 'lib') { await R.flushEditor(); try { await api('POST', R.dbsu(S.db.scope, S.db.name) + '/close'); } catch { /* ignore */ } S.db = null; sessionStorage.removeItem('reslex.db'); R.clearImageCache(); return showLibrary(); }
      if (a === 'user') return userMenu(b);
      if (a === 'nav') { shell.classList.remove('drawer'); await R.flushEditor(); S.module = b.dataset.m; S.sel = null; S.query = ''; sessionStorage.setItem('reslex.module', S.module); renderNav(); R.renderModule(); }
    });
    document.onkeydown = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); R.flushEditor().then(() => R.toast('Сохранено')); }
    };
    renderNav();
    R.renderModule();
  }

  function renderNav() {
    const n = $('.nav'); if (!n) return;
    const dueToday = R.alive('task').filter(t => t.status !== 'DONE' && t.due && t.due < R.addDays(R.startOfDay(Date.now()), 1)).length;
    const trash = Object.keys(R.TABLE).reduce((s, t) => s + R.list(t).filter(x => x.deletedAt).length, 0);
    const counts = { tasks: dueToday, notes: R.alive('note').length, contacts: R.alive('contact').length, passwords: R.alive('password').length, tags: R.allTags().length, trash };
    const btn = ([id, name, icon]) => `<button data-a="nav" data-m="${id}" class="${S.module === id ? 'active' : ''}">${ic(icon)}<span>${name}</span>${counts[id] ? `<span class="count">${counts[id]}</span>` : ''}</button>`;
    n.innerHTML = MODULES.map(btn).join('') + '<hr>' + EXTRA.map(btn).join('');
  }
  R.renderNav = renderNav;
  R.showLibrary = showLibrary;
  R.boot = boot;

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if ((localStorage.getItem('reslex.theme') || 'system') === 'system') R.setTheme('system'); });
  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') boot();
})();
