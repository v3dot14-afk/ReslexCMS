'use strict';
/**
 * Reslex PIM — веб-версия.
 * Сервер хранит файлы баз .rpim пользователей и открывает их (SQLite / SQLCipher 4) по запросу браузера.
 *
 * Переменные окружения:
 *   PORT (3000), HOST (0.0.0.0), RESLEX_DATA (./data) — папка с пользователями и их базами;
 *   RESLEX_ADMIN_USER / RESLEX_ADMIN_PASSWORD — создать администратора при первом запуске;
 *   RESLEX_SHARED_DIR — папка на сервере с базами, которые администратор может подключать напрямую;
 *   RESLEX_MAX_UPLOAD_MB (1024) — предел размера загружаемой базы; вложение — до 100 МБ, как в приложении;
 *   RESLEX_TRUST_PROXY=1 — сервер за обратным прокси (брать IP из X-Forwarded-For);
 *   RESLEX_FRAME_ANCESTORS — кому разрешено встраивать страницу во фрейм (по умолчанию никому).
 *
 * Пользователи из консоли:  node server.js user add <логин> <пароль> [--admin] | passwd <логин> <пароль> | del <логин> | list
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const pimdb = require('./lib/pimdb');
const { Users, Sessions, RateLimiter } = require('./lib/auth');

process.umask(0o077); // базы, пользователи и временные файлы — только для владельца процесса
const DATA = path.resolve(process.env.RESLEX_DATA || path.join(__dirname, 'data'));
const SHARED = process.env.RESLEX_SHARED_DIR ? path.resolve(process.env.RESLEX_SHARED_DIR) : null;
const MAX_UPLOAD = (Number(process.env.RESLEX_MAX_UPLOAD_MB) || 1024) * 1024 * 1024;
const MAX_ATTACHMENT = 100 * 1024 * 1024;
const NAME_RE = /^[^\\/:*?"<>|\u0000-\u001f]{1,80}$/;

fs.mkdirSync(path.join(DATA, 'users'), { recursive: true, mode: 0o700 });
const users = new Users(DATA);

// ---------------- Консольные команды ----------------
if (process.argv[2] === 'user') {
  (async () => {
    const [cmd, name, pw] = process.argv.slice(3);
    try {
      if (cmd === 'add') console.log('Создан:', await users.create(name, pw, process.argv.includes('--admin')));
      else if (cmd === 'passwd') { await users.setPassword(name, pw); console.log('Пароль изменён'); }
      else if (cmd === 'del') { users.remove(name); console.log('Удалён'); }
      else console.table(users.list());
    } catch (e) { console.error('Ошибка:', e.message); process.exitCode = 1; }
  })();
  return;
}

const sessions = new Sessions(s => { for (const h of s.dbs.values()) h.db.close(); s.dbs.clear(); });
const limiter = new RateLimiter();
let setupCode = null;

async function bootstrap() {
  if (users.count() > 0) return;
  const u = process.env.RESLEX_ADMIN_USER;
  const p = process.env.RESLEX_ADMIN_PASSWORD;
  if (u && p) {
    await users.create(u, p, true);
    console.log(`Создан администратор «${u}»`);
  } else {
    setupCode = crypto.randomBytes(6).toString('hex');
    console.log(`\nПользователей ещё нет. Откройте сайт и создайте администратора; код настройки: ${setupCode}\n`);
  }
}

// ---------------- Вспомогательное ----------------
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function userDir(username) {
  const d = path.join(DATA, 'users', crypto.createHash('sha256').update(username).digest('hex').slice(0, 32));
  fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  return d;
}

function checkName(name) {
  const n = String(name || '').trim();
  if (!NAME_RE.test(n) || n.startsWith('.')) throw new HttpError(400, 'Недопустимое имя базы');
  return n;
}

/** Путь к файлу базы: own — личная папка пользователя, shared — папка сервера (только админ). */
function dbFile(req, scope, name) {
  const n = checkName(name);
  if (scope === 'own') return withOldName(path.join(userDir(req.user), n + pimdb.EXT));
  if (scope === 'shared') {
    if (!req.isAdmin) throw new HttpError(403, 'Только для администратора');
    if (!SHARED) throw new HttpError(404, 'Общая папка не настроена');
    const f = path.resolve(SHARED, n + pimdb.EXT);
    if (path.dirname(f) !== SHARED) throw new HttpError(400, 'Недопустимое имя базы');
    return withOldName(f);
  }
  throw new HttpError(400, 'Неизвестное расположение');
}

/** Файл версии до 2.1 (старое расширение) получает новое имя, если файла с новым именем ещё нет. */
function withOldName(f) {
  const old = f.slice(0, -pimdb.EXT.length) + pimdb.OLD_EXT;
  if (!fs.existsSync(f) && fs.existsSync(old)) {
    try { fs.renameSync(old, f); } catch { /* останется под старым именем до следующей попытки */ }
  }
  return f;
}

function listDir(dir, scope, session) {
  if (!dir || !fs.existsSync(dir)) return [];
  fs.readdirSync(dir).filter(f => f.endsWith(pimdb.OLD_EXT) && !f.startsWith('.'))
    .forEach(f => withOldName(path.join(dir, f.slice(0, -pimdb.OLD_EXT.length) + pimdb.EXT)));
  return fs.readdirSync(dir).filter(f => f.endsWith(pimdb.EXT) && !f.startsWith('.')).map(f => {
    const full = path.join(dir, f);
    const st = fs.statSync(full);
    const name = f.slice(0, -pimdb.EXT.length);
    return { scope, name, size: st.size, modified: st.mtimeMs, encrypted: !pimdb.isPlainSqlite(full), open: session.dbs.has(scope + '/' + name) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

/** Открытая в сеансе база по параметрам маршрута. */
function openDb(req) {
  const key = req.params.scope + '/' + checkName(req.params.name);
  const h = req.session.dbs.get(key);
  if (!h) throw new HttpError(409, 'База не открыта');
  return h.db;
}

function typeOf(t) {
  if (!pimdb.TYPES[t]) throw new HttpError(400, 'Неизвестный модуль');
  return t;
}

/** Принять тело запроса потоком в файл, с пределом размера. */
async function receiveToFile(req, file, max) {
  const len = Number(req.headers['content-length'] || 0);
  if (len > max) throw new HttpError(413, `Файл больше ${Math.round(max / 1048576)} МБ`);
  const tmp = file + '.upload-' + crypto.randomBytes(4).toString('hex');
  const out = fs.createWriteStream(tmp, { mode: 0o600 });
  let total = 0;
  try {
    for await (const chunk of req) {
      total += chunk.length;
      if (total > max) throw new HttpError(413, `Файл больше ${Math.round(max / 1048576)} МБ`);
      if (!out.write(chunk)) await new Promise(r => out.once('drain', r));
    }
    await new Promise((resolve, reject) => out.end(err => (err ? reject(err) : resolve())));
    return { tmp, size: total };
  } catch (e) {
    out.destroy();
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}

function headerName(req, fallback) {
  try { return decodeURIComponent(String(req.headers['x-file-name'] || '')) || fallback; } catch { return fallback; }
}

// ---------------- Приложение ----------------
const app = express();
app.disable('x-powered-by');
if (process.env.RESLEX_TRUST_PROXY === '1') app.set('trust proxy', true);

const frameAncestors = process.env.RESLEX_FRAME_ANCESTORS || "'none'";
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy',
    `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; ` +
    `connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors ${frameAncestors}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  if (frameAncestors === "'none'") res.setHeader('X-Frame-Options', 'DENY');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html', maxAge: '1h' }));

const api = express.Router();
api.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
const json = express.json({ limit: '8mb' });

// --- вход ---
api.get('/status', (req, res) => res.json({ setup: users.count() === 0, version: require('./package.json').version }));

api.post('/setup', json, wrap(async (req, res) => {
  if (users.count() > 0 || !setupCode) throw new HttpError(403, 'Настройка уже выполнена');
  const ip = req.ip;
  const wait = limiter.check(ip, '#setup');
  if (wait) throw new HttpError(429, `Слишком много попыток. Подождите ${wait} с`);
  const code = String(req.body.code || '');
  if (code.length !== setupCode.length || !crypto.timingSafeEqual(Buffer.from(code), Buffer.from(setupCode))) {
    limiter.fail(ip, '#setup');
    throw new HttpError(403, 'Неверный код настройки (он выведен в консоли сервера)');
  }
  const name = await users.create(req.body.username, req.body.password, true);
  setupCode = null;
  const { token } = sessions.create(name);
  res.json({ token, user: name, admin: true });
}));

api.post('/login', json, wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const ip = req.ip;
  const wait = limiter.check(ip, username);
  if (wait) throw new HttpError(429, `Слишком много попыток входа. Подождите ${wait} с`);
  const name = await users.verify(username, password);
  if (!name) {
    limiter.fail(ip, username);
    throw new HttpError(401, 'Неверный логин или пароль');
  }
  limiter.success(ip, username);
  const { token } = sessions.create(name);
  res.json({ token, user: name, admin: !!users.get(name).admin });
}));

// --- всё остальное — только с токеном сеанса ---
api.use((req, res, next) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const s = m && sessions.get(m[1]);
  if (!s || !users.get(s.username)) return next(new HttpError(401, 'Требуется вход'));
  req.session = s;
  req.token = m[1];
  req.user = s.username;
  req.isAdmin = !!users.get(s.username).admin;
  next();
});

api.get('/me', (req, res) => res.json({ user: req.user, admin: req.isAdmin, shared: !!SHARED && req.isAdmin }));

api.post('/logout', (req, res) => { sessions.destroy(req.token); res.json({ ok: true }); });

api.post('/password', json, wrap(async (req, res) => {
  if (!(await users.verify(req.user, req.body.current))) throw new HttpError(403, 'Текущий пароль неверен');
  await users.setPassword(req.user, req.body.password);
  sessions.destroyUser(req.user, req.session); // остальные устройства выходят
  res.json({ ok: true });
}));

// --- администрирование ---
const adminOnly = (req, res, next) => (req.isAdmin ? next() : next(new HttpError(403, 'Только для администратора')));
api.get('/users', adminOnly, (req, res) => res.json(users.list()));
api.post('/users', adminOnly, json, wrap(async (req, res) => {
  res.json({ username: await users.create(req.body.username, req.body.password, !!req.body.admin) });
}));
api.post('/users/:name/password', adminOnly, json, wrap(async (req, res) => {
  await users.setPassword(req.params.name, req.body.password);
  sessions.destroyUser(req.params.name.toLowerCase());
  res.json({ ok: true });
}));
api.delete('/users/:name', adminOnly, (req, res) => {
  const n = req.params.name.toLowerCase();
  if (n === req.user) throw new HttpError(400, 'Нельзя удалить себя');
  users.remove(n);
  sessions.destroyUser(n);
  res.json({ ok: true });
});

// --- файлы баз ---
api.get('/dbs', (req, res) => {
  res.json([...listDir(userDir(req.user), 'own', req.session), ...(req.isAdmin ? listDir(SHARED, 'shared', req.session) : [])]);
});

api.post('/dbs', json, wrap(async (req, res) => {
  const f = dbFile(req, 'own', req.body.name);
  if (fs.existsSync(f)) throw new HttpError(409, 'База с таким именем уже есть');
  const pw = String(req.body.password || '');
  if (pw && pw.length < 4) throw new HttpError(400, 'Пароль базы — не короче 4 символов');
  const db = pimdb.open(f, pw, { create: true });
  db.setMeta('categories', JSON.stringify(pimdb.DEFAULT_CATEGORIES));
  db.close();
  res.json({ ok: true });
}));

api.post('/dbs/upload', wrap(async (req, res) => {
  const raw = headerName(req, 'База').replace(/\.[re]pim$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 80) || 'База';
  let name = raw;
  const dir = userDir(req.user);
  for (let i = 2; fs.existsSync(path.join(dir, name + pimdb.EXT)); i++) name = `${raw} (${i})`;
  const f = dbFile(req, 'own', name);
  const { tmp, size } = await receiveToFile(req, f, MAX_UPLOAD);
  try {
    if (pimdb.isPlainSqlite(tmp)) pimdb.open(tmp, '', {}).close(); // проверка: это база Reslex PIM
    else if (size < 1024 || size % 512 !== 0) throw new HttpError(400, 'Файл не является базой Reslex PIM');
    fs.renameSync(tmp, f);
  } finally {
    for (const ext of ['', '-journal']) fs.rmSync(tmp + ext, { force: true });
  }
  res.json({ name, scope: 'own' });
}));

api.post('/dbs/:scope/:name/open', json, wrap(async (req, res) => {
  const f = dbFile(req, req.params.scope, req.params.name);
  const key = req.params.scope + '/' + checkName(req.params.name);
  const ip = req.ip;
  const wait = limiter.check(ip, '#db:' + key);
  if (wait) throw new HttpError(429, `Слишком много попыток. Подождите ${wait} с`);
  const old = req.session.dbs.get(key);
  if (old) { old.db.close(); req.session.dbs.delete(key); }
  let db;
  try {
    db = pimdb.open(f, String(req.body.password || ''), {});
  } catch (e) {
    if (e.status === 401 && req.body.password) limiter.fail(ip, '#db:' + key);
    throw e;
  }
  limiter.success(ip, '#db:' + key);
  req.session.dbs.set(key, { db, opened: Date.now() });
  res.json({ ok: true, info: db.info() });
}));

api.post('/dbs/:scope/:name/close', (req, res) => {
  const key = req.params.scope + '/' + checkName(req.params.name);
  const h = req.session.dbs.get(key);
  if (h) { h.db.close(); req.session.dbs.delete(key); }
  res.json({ ok: true });
});

api.get('/dbs/:scope/:name/download', (req, res) => {
  const f = dbFile(req, req.params.scope, req.params.name);
  if (!fs.existsSync(f)) throw new HttpError(404, 'Файл не найден');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(f))}`);
  fs.createReadStream(f).pipe(res);
});

api.post('/dbs/:scope/:name/rename', json, (req, res) => {
  if (req.params.scope !== 'own') throw new HttpError(400, 'Переименовать можно только свою базу');
  const from = dbFile(req, 'own', req.params.name);
  const to = dbFile(req, 'own', req.body.name);
  if (fs.existsSync(to)) throw new HttpError(409, 'База с таким именем уже есть');
  const key = 'own/' + req.params.name;
  const h = req.session.dbs.get(key);
  if (h) { h.db.close(); req.session.dbs.delete(key); }
  fs.renameSync(from, to);
  res.json({ ok: true });
});

api.delete('/dbs/:scope/:name', (req, res) => {
  if (req.params.scope !== 'own') throw new HttpError(400, 'Удалить можно только свою базу');
  const f = dbFile(req, 'own', req.params.name);
  const key = 'own/' + req.params.name;
  const h = req.session.dbs.get(key);
  if (h) { h.db.close(); req.session.dbs.delete(key); }
  // не удаляем сразу: переносим в «корзину» папки пользователя
  const trash = path.join(userDir(req.user), '.deleted');
  fs.mkdirSync(trash, { recursive: true });
  fs.renameSync(f, path.join(trash, `${req.params.name}-${Date.now()}${pimdb.EXT}`));
  res.json({ ok: true });
});

// --- содержимое открытой базы ---
api.get('/db/:scope/:name/data', (req, res) => res.json(openDb(req).load()));
api.get('/db/:scope/:name/info', (req, res) => res.json(openDb(req).info()));

api.put('/db/:scope/:name/items/:type', json, (req, res) => {
  res.json(openDb(req).saveItem(typeOf(req.params.type), req.body || {}));
});
api.put('/db/:scope/:name/items/:type/:id', json, (req, res) => {
  res.json(openDb(req).saveItem(typeOf(req.params.type), { ...(req.body || {}), id: req.params.id }));
});
api.post('/db/:scope/:name/items/:type/:id/trash', json, (req, res) => {
  res.json({ count: openDb(req).setDeleted(typeOf(req.params.type), req.params.id, req.body.restore !== true) });
});
api.delete('/db/:scope/:name/items/:type/:id', (req, res) => {
  openDb(req).purge(typeOf(req.params.type), req.params.id);
  res.json({ ok: true });
});
api.post('/db/:scope/:name/trash/empty', (req, res) => res.json({ count: openDb(req).emptyTrash() }));

api.put('/db/:scope/:name/tags/:key', json, (req, res) => {
  openDb(req).setTag(req.params.key, req.body.name, req.body.color);
  res.json({ ok: true });
});
api.post('/db/:scope/:name/tags/rename', json, (req, res) => {
  res.json({ count: openDb(req).renameTag(req.body.from, req.body.to) });
});
api.put('/db/:scope/:name/categories', json, (req, res) => { openDb(req).setCategories(req.body.categories); res.json({ ok: true }); });

api.post('/db/:scope/:name/attachments', wrap(async (req, res) => {
  const db = openDb(req);
  const a = await db.writeAttachmentStream(String(req.query.item || ''), headerName(req, 'файл'),
    String(req.headers['content-type'] || 'application/octet-stream'), req, MAX_ATTACHMENT);
  res.json(a);
}));

api.get('/db/:scope/:name/attachments/:id', (req, res) => {
  const db = openDb(req);
  const a = db.attachmentInfo(req.params.id);
  if (!a) throw new HttpError(404, 'Вложение не найдено');
  const safeImage = /^image\/(png|jpeg|gif|webp|bmp)$/i.test(a.mime);
  res.setHeader('Content-Type', safeImage ? a.mime : 'application/octet-stream');
  res.setHeader('Content-Length', String(a.size));
  res.setHeader('Content-Disposition', `${safeImage && req.query.inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(a.name)}`);
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  for (const chunk of db.attachmentChunks(a.id)) res.write(chunk);
  res.end();
});

api.delete('/db/:scope/:name/attachments/:id', (req, res) => { openDb(req).deleteAttachment(req.params.id); res.json({ ok: true }); });

api.post('/db/:scope/:name/password', json, (req, res) => {
  const db = openDb(req);
  const pw = String(req.body.password || '');
  if (pw && pw.length < 4) throw new HttpError(400, 'Пароль базы — не короче 4 символов');
  db.rekey(pw);
  res.json({ ok: true, encrypted: db.encrypted });
});

api.get('/db/:scope/:name/check', (req, res) => res.json({ result: openDb(req).integrityCheck() }));

api.use((req, res) => res.status(404).json({ error: 'Не найдено' }));
app.use('/api', api);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || (err.type === 'entity.too.large' ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Внутренняя ошибка сервера' : err.message });
});

bootstrap().then(() => {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  app.listen(port, host, () => console.log(`Reslex PIM Web: http://${host}:${port}`));
});

module.exports = app;
