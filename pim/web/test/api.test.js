'use strict';
/* Сквозная проверка API: запуск сервера во временной папке, вход, базы, элементы, вложения, шифрование, безопасность. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'reslex-test-'));
const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}/api`;
let proc;
let token;

async function call(method, url, body, headers = {}) {
  const h = { ...headers };
  if (token) h.Authorization = 'Bearer ' + token;
  let payload = body;
  if (body !== undefined && !(body instanceof Buffer)) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(BASE + url, { method, headers: h, body: payload });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, headers: r.headers, body: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
}

before(async () => {
  proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', RESLEX_DATA: DATA, RESLEX_ADMIN_USER: 'admin', RESLEX_ADMIN_PASSWORD: 'admin-password-1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('сервер не запустился')), 10000);
    proc.stdout.on('data', d => { if (String(d).includes('Reslex PIM Web')) { clearTimeout(t); resolve(); } });
  });
});
after(() => { proc.kill(); fs.rmSync(DATA, { recursive: true, force: true }); });

test('вход: неверный пароль отклоняется, верный — выдаёт токен', async () => {
  assert.equal((await call('GET', '/me')).status, 401);
  assert.equal((await call('POST', '/login', { username: 'admin', password: 'nope' })).status, 401);
  const r = await call('POST', '/login', { username: 'ADMIN', password: 'admin-password-1' });
  assert.equal(r.status, 200);
  token = r.body.token;
  assert.equal((await call('GET', '/me')).body.user, 'admin');
});

test('заголовки безопасности', async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/`);
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
});

test('недопустимые имена баз (обход каталогов) отклоняются', async () => {
  for (const name of ['../x', '..', '.hidden', 'a/b', 'a\\b', 'c:d']) {
    const r = await call('POST', '/dbs', { name });
    assert.equal(r.status, 400, name);
  }
  assert.equal((await call('POST', '/dbs/shared/x/open', {})).status, 404); // общая папка не настроена
});

test('база: создание, элементы, теги, связи, корзина', async () => {
  assert.equal((await call('POST', '/dbs', { name: 'Рабочая' })).status, 200);
  assert.equal((await call('POST', '/dbs', { name: 'Рабочая' })).status, 409);
  const D = '/db/own/' + encodeURIComponent('Рабочая');
  assert.equal((await call('GET', D + '/data')).status, 409); // ещё не открыта
  assert.equal((await call('POST', '/dbs/own/' + encodeURIComponent('Рабочая') + '/open', {})).status, 200);

  const task = (await call('PUT', D + '/items/task', { title: 'Отчёт', priority: 3, tags: ['#Проект', 'проект'] })).body;
  assert.equal(task.title, 'Отчёт');
  assert.deepEqual(task.tags, ['Проект']);
  const note = (await call('PUT', D + '/items/note/n-1', { title: 'План', content: '- [ ] пункт', links: ['T:' + task.id, 'U:https://example.com', 'javascript:alert(1)'] })).body;
  assert.deepEqual(note.links, ['T:' + task.id, 'U:https://example.com']);
  const sub = (await call('PUT', D + '/items/task', { title: 'Подзадача', parentId: task.id })).body;

  // частичное обновление не затирает остальные поля
  const done = (await call('PUT', `${D}/items/task/${task.id}`, { status: 'DONE' })).body;
  assert.equal(done.title, 'Отчёт');
  assert.equal(done.percent, 100);
  assert.ok(done.completedAt > 0);

  // корзина забирает и подзадачи
  assert.equal((await call('POST', `${D}/items/task/${task.id}/trash`, {})).body.count, 2);
  let data = (await call('GET', D + '/data')).body;
  assert.ok(data.tasks.find(t => t.id === sub.id).deletedAt > 0);
  await call('POST', `${D}/items/task/${task.id}/trash`, { restore: true });
  data = (await call('GET', D + '/data')).body;
  assert.equal(data.tasks.filter(t => t.deletedAt).length, 0);
  assert.equal(data.categories.length, 8);

  // переименование тега во всех элементах
  await call('POST', D + '/tags/rename', { from: 'проект', to: 'Альфа' });
  data = (await call('GET', D + '/data')).body;
  assert.deepEqual(data.tasks.find(t => t.id === task.id).tags, ['Альфа']);

  // слишком длинный текст
  const big = await call('PUT', D + '/items/note/n-2', { content: 'x'.repeat(1_000_001) });
  assert.ok(big.status === 400 || big.status === 413 || big.body.content.length <= 1_000_000);
});

test('вложения: загрузка, скачивание, безопасная выдача', async () => {
  const D = '/db/own/' + encodeURIComponent('Рабочая');
  const bytes = Buffer.alloc(700 * 1024, 7); // больше одного блока 256 КБ
  const a = (await call('POST', D + '/attachments?item=N:n-1', bytes, { 'Content-Type': 'text/html', 'X-File-Name': encodeURIComponent('страница.html') })).body;
  assert.equal(a.size, bytes.length);
  const r = await call('GET', `${D}/attachments/${a.id}?inline=1`);
  assert.equal(r.status, 200);
  assert.ok(Buffer.compare(r.body, bytes) === 0);
  assert.equal(r.headers.get('content-type'), 'application/octet-stream'); // HTML не отдаётся как страница
  assert.match(r.headers.get('content-disposition'), /^attachment/);
  assert.match(r.headers.get('content-security-policy'), /sandbox/);
  const note = (await call('GET', D + '/data')).body.notes.find(n => n.id === 'n-1');
  assert.equal(note.attachments.length, 1);
});

test('шифрование: пароль, повторное открытие, снятие', async () => {
  const name = encodeURIComponent('Рабочая');
  const D = '/db/own/' + name;
  assert.equal((await call('POST', D + '/password', { password: '123' })).status, 400);
  assert.equal((await call('POST', D + '/password', { password: 'secret-pw' })).body.encrypted, true);
  const dir = path.join(DATA, 'users');
  const file = fs.readdirSync(dir).map(d => path.join(dir, d, 'Рабочая.rpim')).find(f => fs.existsSync(f));
  assert.notEqual(fs.readFileSync(file).subarray(0, 15).toString(), 'SQLite format 3');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o077, 0, 'файл базы доступен только владельцу');

  await call('POST', `/dbs/own/${name}/close`);
  assert.equal((await call('POST', `/dbs/own/${name}/open`, {})).status, 401);
  assert.equal((await call('POST', `/dbs/own/${name}/open`, { password: 'wrong' })).status, 401);
  assert.equal((await call('POST', `/dbs/own/${name}/open`, { password: 'secret-pw' })).status, 200);
  const data = (await call('GET', D + '/data')).body;
  assert.equal(data.notes.find(n => n.id === 'n-1').attachments.length, 1);
  assert.deepEqual((await call('GET', D + '/check')).body.result, ['ok']);

  assert.equal((await call('POST', D + '/password', { password: '' })).body.encrypted, false);
  assert.equal(fs.readFileSync(file).subarray(0, 15).toString(), 'SQLite format 3');
});

test('загрузка и скачивание файла базы', async () => {
  const name = encodeURIComponent('Рабочая');
  const dl = await call('GET', `/dbs/own/${name}/download`);
  assert.equal(dl.status, 200);
  const up = await call('POST', '/dbs/upload', dl.body, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent('Рабочая.rpim') });
  assert.equal(up.body.name, 'Рабочая (2)');
  const bad = await call('POST', '/dbs/upload', Buffer.from('not a database'), { 'Content-Type': 'application/octet-stream', 'X-File-Name': 'x.rpim' });
  assert.equal(bad.status, 400);
  const list = (await call('GET', '/dbs')).body.map(d => d.name);
  assert.deepEqual(list.sort(), ['Рабочая', 'Рабочая (2)'].sort());
});

test('файлы версий до 2.1: старое расширение и метка формата', async () => {
  const { open } = require('../lib/pimdb');
  const dir = path.join(DATA, 'users');
  const userDirPath = fs.readdirSync(dir).map(d => path.join(dir, d)).find(d => fs.existsSync(path.join(d, 'Рабочая.rpim')));
  const old = path.join(userDirPath, 'Старая.epim');
  const e = open(old, '', { create: true });
  e.setMeta('format', 'EPIM-Mobile');
  e.close();
  const list = (await call('GET', '/dbs')).body.map(d => d.name);
  assert.ok(list.includes('Старая'));
  assert.ok(!fs.existsSync(old));
  assert.ok(fs.existsSync(path.join(userDirPath, 'Старая.rpim')));
  assert.equal((await call('POST', `/dbs/own/${encodeURIComponent('Старая')}/open`, {})).status, 200);
  assert.equal((await call('GET', `/db/own/${encodeURIComponent('Старая')}/info`)).body.format, 'Reslex-PIM');
  await call('POST', `/dbs/own/${encodeURIComponent('Старая')}/close`);
  assert.equal((await call('DELETE', `/dbs/own/${encodeURIComponent('Старая')}`)).status, 200);
});

test('совместимость с телефоном: карты мыслей (K:) и версия схемы', async () => {
  const { open } = require('../lib/pimdb');
  const file = path.join(os.tmpdir(), `reslex-mm-${process.pid}.rpim`);
  const e = open(file, '', { create: true });
  e.db.prepare("INSERT INTO mindmaps (id, title, nodes, modified) VALUES ('m1', 'Проект', ?, 1)")
    .run(JSON.stringify([{ id: 'r', p: '', t: 'Проект' }, { id: 'a', p: 'r', t: 'Цели', c: 2, r: 'T:t1' }, { id: 'b', p: 'r', t: 'Риски', i: '⚠️' }]));
  e.db.prepare("INSERT INTO item_tags (item_ref, tag, pos) VALUES ('K:m1', 'Альфа', 0)").run();
  e.setMeta('schema_version', '5'); // файл от более новой версии приложения
  e.close();
  const up = await call('POST', '/dbs/upload', fs.readFileSync(file), { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent('Телефон.rpim') });
  fs.rmSync(file, { force: true });
  assert.equal(up.status, 200);
  const D = '/db/own/' + encodeURIComponent(up.body.name);
  assert.equal((await call('POST', `/dbs/own/${encodeURIComponent(up.body.name)}/open`, {})).status, 200);
  let data = (await call('GET', D + '/data')).body;
  assert.equal(data.mindmaps.length, 1);
  assert.equal(data.mindmaps[0].nodes.length, 3);
  assert.equal(data.mindmaps[0].nodes[1].ref, 'T:t1');
  assert.deepEqual(data.mindmaps[0].tags, ['Альфа']);
  assert.equal(data.info.counts.mindmaps, 1);
  assert.ok(data.info.schema >= 5, 'версия схемы не понижается');
  // связь задачи с картой сохраняется при редактировании в веб-версии
  const t = (await call('PUT', D + '/items/task/t1', { title: 'Задача', links: ['K:m1', 'X:bad'] })).body;
  assert.deepEqual(t.links, ['K:m1']);
  data = (await call('GET', D + '/data')).body;
  assert.deepEqual(data.tasks.find(x => x.id === 't1').links, ['K:m1']);
});

test('пользователи: изоляция и права', async () => {
  assert.equal((await call('POST', '/users', { username: 'ivan', password: 'short' })).status, 400);
  assert.equal((await call('POST', '/users', { username: 'ivan', password: 'ivan-password' })).status, 200);
  const admin = token;
  token = (await call('POST', '/login', { username: 'ivan', password: 'ivan-password' })).body.token;
  assert.deepEqual((await call('GET', '/dbs')).body, []); // чужие базы не видны
  assert.equal((await call('GET', '/users')).status, 403);
  assert.equal((await call('POST', `/dbs/own/${encodeURIComponent('Рабочая')}/open`, {})).status, 404);
  await call('POST', '/logout');
  assert.equal((await call('GET', '/me')).status, 401);
  token = admin;
});

test('ограничение попыток входа', async () => {
  const saved = token; token = null;
  let last;
  for (let i = 0; i < 12; i++) last = await call('POST', '/login', { username: 'victim', password: 'x' + i });
  assert.equal(last.status, 429);
  token = saved;
});
