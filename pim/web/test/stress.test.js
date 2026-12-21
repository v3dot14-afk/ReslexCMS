'use strict';
/*
 * Нагрузочный тест веб-версии «как пользователь»: тысячи элементов в базе, параллельные запросы,
 * загрузка всей базы, поиск по тегам, теги с произвольными цветами. Печатает замеры времени и памяти.
 * Запуск: npm run stress  (STRESS_N — число элементов каждого типа, по умолчанию 1000)
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const N = +(process.env.STRESS_N || 1000);
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'reslex-stress-'));
const PORT = 3990 + Math.floor(Math.random() * 9);
const BASE = `http://127.0.0.1:${PORT}/api`;
const D = '/db/own/' + encodeURIComponent('Нагрузка');
let proc, token;
const report = {};

async function call(method, url, body) {
  const h = {};
  if (token) h.Authorization = 'Bearer ' + token;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const r = await fetch(BASE + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
}

async function pool(items, size, fn) {
  let i = 0;
  const workers = Array.from({ length: size }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } });
  await Promise.all(workers);
}

const rss = () => {
  try { return Math.round(+fs.readFileSync(`/proc/${proc.pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1] / 1024); } catch { return -1; }
};

before(async () => {
  proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', RESLEX_DATA: DATA, RESLEX_ADMIN_USER: 'admin', RESLEX_ADMIN_PASSWORD: 'admin-password-1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('сервер не запустился')), 10000);
    proc.stdout.on('data', d => { if (String(d).includes('Reslex PIM Web')) { clearTimeout(t); resolve(); } });
  });
  token = (await call('POST', '/login', { username: 'admin', password: 'admin-password-1' })).body.token;
  assert.equal((await call('POST', '/dbs', { name: 'Нагрузка' })).status, 200);
  assert.equal((await call('POST', '/dbs/own/' + encodeURIComponent('Нагрузка') + '/open', {})).status, 200);
});
after(() => {
  console.log('\nНагрузочный тест (' + N + ' элементов каждого типа):');
  for (const [k, v] of Object.entries(report)) console.log(`  ${k}: ${v}`);
  proc.kill(); fs.rmSync(DATA, { recursive: true, force: true });
});

test(`создание ${N} задач, ${N} заметок и ${N} контактов (8 параллельных запросов)`, async () => {
  const mem0 = rss();
  const t0 = Date.now();
  const jobs = [];
  for (let i = 0; i < N; i++) {
    jobs.push(['task', { title: `Задача ${i}`, priority: i % 4, tags: [`проект${i % 20}`], due: Date.now() + i * 3600e3 }]);
    jobs.push(['note', { title: `Заметка ${i}`, content: `# Заголовок ${i}\n\n- [ ] пункт\n- [x] сделано\n\n` + 'Текст '.repeat(50), tags: [`проект${i % 20}`] }]);
    jobs.push(['contact', { firstName: `Имя${i}`, lastName: `Фамилия${i}`, phones: [{ label: 'Мобильный', value: `+7 900 ${String(i).padStart(7, '0')}` }], tags: ['клиенты'] }]);
  }
  let errors = 0;
  await pool(jobs, 8, async ([type, body]) => { const r = await call('PUT', `${D}/items/${type}`, body); if (r.status !== 200) errors++; });
  const ms = Date.now() - t0;
  report['Создание элементов'] = `${jobs.length} за ${ms} мс (${Math.round(jobs.length / (ms / 1000))} в секунду)`;
  report['Память сервера'] = `${mem0} → ${rss()} МБ`;
  assert.equal(errors, 0);
});

test('загрузка всей базы и связи между тысячами элементов', async () => {
  let t0 = Date.now();
  const data = (await call('GET', D + '/data')).body;
  report['GET /data (вся база)'] = `${Date.now() - t0} мс, ${Math.round(JSON.stringify(data).length / 1024)} КБ`;
  assert.equal(data.tasks.length, N); assert.equal(data.notes.length, N); assert.equal(data.contacts.length, N);
  // связываем каждую заметку с задачей
  t0 = Date.now();
  await pool(data.notes.slice(0, 300), 8, async (n, i) => { await call('PUT', `${D}/items/note/${n.id}`, { links: ['T:' + data.tasks[i].id] }); });
  report['300 изменений со связями'] = `${Date.now() - t0} мс`;
  const d2 = (await call('GET', D + '/data')).body;
  assert.ok(d2.tasks.filter(t => t.links.length).length >= 300, 'обратные ссылки проставлены');
});

test('теги: переименование на тысячах элементов и произвольный цвет', async () => {
  const t0 = Date.now();
  assert.equal((await call('POST', D + '/tags/rename', { from: 'проект1', to: 'Альфа' })).status, 200);
  report['Переименование тега'] = `${Date.now() - t0} мс`;
  const color = 0x01000000 | 0x12ab34; // TAG_RGB | #12AB34
  assert.equal((await call('PUT', `${D}/tags/${encodeURIComponent('альфа')}`, { name: 'Альфа', color })).status, 200);
  const data = (await call('GET', D + '/data')).body;
  assert.equal(data.tagInfo['альфа'].color, color);
  assert.equal(data.tasks.filter(t => t.tags.includes('Альфа')).length, N / 20);
});

test('параллельное чтение: 50 одновременных загрузок базы', async () => {
  const t0 = Date.now();
  const rs = await Promise.all(Array.from({ length: 50 }, () => call('GET', D + '/data')));
  report['50 параллельных GET /data'] = `${Date.now() - t0} мс`;
  assert.ok(rs.every(r => r.status === 200));
  report['Память сервера после нагрузки'] = `${rss()} МБ`;
});

test('корзина: удаление и восстановление 500 элементов', async () => {
  const data = (await call('GET', D + '/data')).body;
  const t0 = Date.now();
  await pool(data.contacts.slice(0, 500), 8, async c => { await call('POST', `${D}/items/contact/${c.id}/trash`, {}); });
  await pool(data.contacts.slice(0, 500), 8, async c => { await call('POST', `${D}/items/contact/${c.id}/trash`, { restore: true }); });
  report['Корзина 500 × 2'] = `${Date.now() - t0} мс`;
  const d2 = (await call('GET', D + '/data')).body;
  assert.equal(d2.contacts.filter(c => !c.deletedAt).length, N);
  assert.deepEqual((await call('GET', D + '/check')).body.result, ['ok']);
});
