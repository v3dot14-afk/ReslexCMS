'use strict';
/**
 * Пользователи веб-версии и сеансы.
 *  • пароли — scrypt (N=2^15, r=8, p=1, соль 16 байт), сравнение за постоянное время;
 *  • сеанс — случайный токен 256 бит в заголовке Authorization (не cookie: нет CSRF,
 *    работает и во встроенном окне); на сервере хранится только SHA-256 токена;
 *  • простой сеанс истекает через 30 минут бездействия и через 12 часов в любом случае;
 *  • защита от перебора: после 5 неудачных попыток вход для пары IP+логин замедляется
 *    экспоненциально (до 15 минут), на IP — не больше 30 попыток за 10 минут.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;
const IDLE_MS = 30 * 60 * 1000;
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;
const USERNAME_RE = /^[A-Za-z0-9._@-]{3,40}$/;

function scrypt(password, salt) {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password.normalize('NFC'), salt, KEYLEN, SCRYPT, (err, key) => (err ? reject(err) : resolve(key))));
}

function checkPasswordStrength(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Пароль должен быть не короче 8 символов';
  if (pw.length > 256) return 'Пароль слишком длинный';
  return null;
}

class Users {
  constructor(dataDir) {
    this.file = path.join(dataDir, 'users.json');
    this.users = {};
    if (fs.existsSync(this.file)) this.users = JSON.parse(fs.readFileSync(this.file, 'utf8')).users || {};
    // фиктивный хеш — чтобы проверка несуществующего логина занимала столько же времени
    this.dummy = { salt: crypto.randomBytes(16).toString('base64'), hash: crypto.randomBytes(KEYLEN).toString('base64') };
  }

  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ users: this.users }, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }

  count() { return Object.keys(this.users).length; }

  list() {
    return Object.entries(this.users).map(([name, u]) => ({ username: name, admin: !!u.admin, created: u.created, lastLogin: u.lastLogin || 0 }));
  }

  get(name) { return this.users[String(name).toLowerCase()] || null; }

  async create(username, password, admin = false) {
    const name = String(username || '').trim().toLowerCase();
    if (!USERNAME_RE.test(name)) throw Object.assign(new Error('Логин: 3–40 символов, латиница, цифры, . _ @ -'), { status: 400 });
    if (this.users[name]) throw Object.assign(new Error('Такой пользователь уже есть'), { status: 409 });
    const weak = checkPasswordStrength(password);
    if (weak) throw Object.assign(new Error(weak), { status: 400 });
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(password, salt);
    this.users[name] = { salt: salt.toString('base64'), hash: hash.toString('base64'), admin: !!admin, created: Date.now() };
    this.save();
    return name;
  }

  async setPassword(username, password) {
    const u = this.get(username);
    if (!u) throw Object.assign(new Error('Пользователь не найден'), { status: 404 });
    const weak = checkPasswordStrength(password);
    if (weak) throw Object.assign(new Error(weak), { status: 400 });
    const salt = crypto.randomBytes(16);
    u.salt = salt.toString('base64');
    u.hash = (await scrypt(password, salt)).toString('base64');
    u.passwordChanged = Date.now();
    this.save();
  }

  remove(username) {
    const name = String(username).toLowerCase();
    if (!this.users[name]) throw Object.assign(new Error('Пользователь не найден'), { status: 404 });
    delete this.users[name];
    this.save();
  }

  /** Проверка пароля; null — неверно. */
  async verify(username, password) {
    const name = String(username || '').trim().toLowerCase();
    const u = this.users[name];
    const rec = u || this.dummy;
    const key = await scrypt(String(password || ''), Buffer.from(rec.salt, 'base64'));
    const ok = crypto.timingSafeEqual(key, Buffer.from(rec.hash, 'base64'));
    if (!u || !ok) return null;
    u.lastLogin = Date.now();
    this.save();
    return name;
  }
}

class RateLimiter {
  constructor() {
    this.fails = new Map(); // ip|user → {count, until}
    this.ipHits = new Map(); // ip → [timestamps]
    setInterval(() => this.cleanup(), 60_000).unref();
  }

  key(ip, user) { return ip + '|' + String(user || '').toLowerCase(); }

  /** Сколько секунд ждать до следующей попытки (0 — можно). */
  check(ip, user) {
    const t = Date.now();
    const hits = (this.ipHits.get(ip) || []).filter(x => t - x < 10 * 60_000);
    hits.push(t);
    this.ipHits.set(ip, hits);
    if (hits.length > 30) return Math.ceil((hits[0] + 10 * 60_000 - t) / 1000);
    const f = this.fails.get(this.key(ip, user));
    if (f && f.until > t) return Math.ceil((f.until - t) / 1000);
    return 0;
  }

  fail(ip, user) {
    const k = this.key(ip, user);
    const f = this.fails.get(k) || { count: 0, until: 0 };
    f.count++;
    if (f.count >= 5) f.until = Date.now() + Math.min(15 * 60_000, 1000 * 2 ** (f.count - 4));
    this.fails.set(k, f);
  }

  success(ip, user) { this.fails.delete(this.key(ip, user)); }

  cleanup() {
    const t = Date.now();
    for (const [k, f] of this.fails) if (f.until < t - 60 * 60_000) this.fails.delete(k);
    for (const [k, h] of this.ipHits) if (!h.length || t - h[h.length - 1] > 10 * 60_000) this.ipHits.delete(k);
  }
}

class Sessions {
  constructor(onExpire) {
    this.map = new Map(); // sha256(token) → session
    this.onExpire = onExpire;
    setInterval(() => this.sweep(), 60_000).unref();
  }

  static hash(token) { return crypto.createHash('sha256').update(token).digest('hex'); }

  create(username) {
    const token = crypto.randomBytes(32).toString('base64url');
    const t = Date.now();
    const s = { username, created: t, seen: t, dbs: new Map() };
    this.map.set(Sessions.hash(token), s);
    return { token, session: s };
  }

  get(token) {
    if (!token || token.length > 100) return null;
    const h = Sessions.hash(token);
    const s = this.map.get(h);
    if (!s) return null;
    const t = Date.now();
    if (t - s.seen > IDLE_MS || t - s.created > ABSOLUTE_MS) { this.destroyHash(h); return null; }
    s.seen = t;
    return s;
  }

  destroy(token) { if (token) this.destroyHash(Sessions.hash(token)); }

  destroyHash(h) {
    const s = this.map.get(h);
    if (!s) return;
    this.map.delete(h);
    this.onExpire && this.onExpire(s);
  }

  /** Завершить все сеансы пользователя (смена пароля, удаление). */
  destroyUser(username, exceptSession) {
    for (const [h, s] of this.map) if (s.username === username && s !== exceptSession) this.destroyHash(h);
  }

  sweep() {
    const t = Date.now();
    for (const [h, s] of this.map) if (t - s.seen > IDLE_MS || t - s.created > ABSOLUTE_MS) this.destroyHash(h);
  }
}

module.exports = { Users, Sessions, RateLimiter, checkPasswordStrength, USERNAME_RE };
