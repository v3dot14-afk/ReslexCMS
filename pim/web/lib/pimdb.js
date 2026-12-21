'use strict';
/**
 * Файл базы Reslex PIM (*.rpim) — та же схема, что в Android-приложении (PimDatabase.kt, схема v4).
 * Незашифрованный файл — SQLite 3; с паролем — SQLCipher 4 (AES-256, PBKDF2-HMAC-SHA512, 256 000 итераций,
 * страница 4096) — совместим с sqlcipher-android 4.6.
 */
const fs = require('fs');
const crypto = require('crypto');
const Database = require('better-sqlite3-multiple-ciphers');

const FORMAT = 'Reslex-PIM'; // значение meta.format: по нему приложение узнаёт свои файлы
const EXT = '.rpim';
// Расширение и метка формата версий до 2.1: такие файлы открываются, метка заменяется на FORMAT.
const OLD_EXT = '.epim';
const OLD_FORMAT = 'EPIM-Mobile';
const SCHEMA_VERSION = 4;
const CHUNK = 256 * 1024;
const MAX_TEXT_CHARS = 1_000_000; // как Repo.MAX_TEXT_CHARS в приложении
const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'latin1');
const DEFAULT_CATEGORIES = ['Без категории', 'Личное', 'Работа', 'Встреча', 'Отпуск', 'День рождения', 'Звонок', 'Важное'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '', start_time INTEGER NOT NULL DEFAULT 0, end_time INTEGER NOT NULL DEFAULT 0,
    all_day INTEGER NOT NULL DEFAULT 0, category INTEGER NOT NULL DEFAULT 0, reminder_min INTEGER NOT NULL DEFAULT -1,
    recurrence TEXT NOT NULL DEFAULT 'NONE', recur_until INTEGER NOT NULL DEFAULT 0,
    modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY, parent_id TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
    priority INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'NOT_STARTED', percent INTEGER NOT NULL DEFAULT 0,
    start_time INTEGER NOT NULL DEFAULT 0, due_time INTEGER NOT NULL DEFAULT 0, reminder_at INTEGER NOT NULL DEFAULT 0,
    category INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0, modified INTEGER NOT NULL DEFAULT 0,
    completed_at INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY, parent_id TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '',
    color INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0,
    modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY, first_name TEXT NOT NULL DEFAULT '', middle_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '', job_title TEXT NOT NULL DEFAULT '', phones TEXT NOT NULL DEFAULT '[]', emails TEXT NOT NULL DEFAULT '[]',
    address TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', birthday INTEGER NOT NULL DEFAULT 0,
    group_path TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', custom_fields TEXT NOT NULL DEFAULT '[]',
    favorite INTEGER NOT NULL DEFAULT 0, modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS passwords (
    id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', login TEXT NOT NULL DEFAULT '', password TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', group_path TEXT NOT NULL DEFAULT '',
    modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY, item_ref TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', mime TEXT NOT NULL DEFAULT '',
    size INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0, pos INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS attachment_chunks (att_id TEXT NOT NULL, seq INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (att_id, seq))`,
  `CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS tags (key TEXT PRIMARY KEY, name TEXT NOT NULL, color INTEGER NOT NULL DEFAULT -1)`,
  `CREATE TABLE IF NOT EXISTS item_tags (item_ref TEXT NOT NULL, tag TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (item_ref, tag))`,
  `CREATE TABLE IF NOT EXISTS links (src_ref TEXT NOT NULL, dst_ref TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (src_ref, dst_ref))`,
  `CREATE INDEX IF NOT EXISTS idx_item_tags_tag ON item_tags (tag COLLATE NOCASE)`,
  `CREATE INDEX IF NOT EXISTS idx_links_dst ON links (dst_ref)`,
  `CREATE INDEX IF NOT EXISTS idx_events_start ON events (start_time)`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks (parent_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notes_parent ON notes (parent_id)`,
  `CREATE INDEX IF NOT EXISTS idx_attachments_item ON attachments (item_ref)`,
  `CREATE TABLE IF NOT EXISTS mindmaps (
    id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', nodes TEXT NOT NULL DEFAULT '[]',
    layout INTEGER NOT NULL DEFAULT 0, style INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL DEFAULT 0, modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)`,
];

/** Описание модулей: код ссылки, таблица, поля (имя в API → столбец, тип). */
const TYPES = {
  event: {
    code: 'E', table: 'events', fields: {
      title: ['title', 's'], location: ['location', 's'], description: ['description', 's'],
      start: ['start_time', 'i'], end: ['end_time', 'i'], allDay: ['all_day', 'b'], category: ['category', 'i'],
      reminderMin: ['reminder_min', 'i'], recurrence: ['recurrence', 'e'], recurUntil: ['recur_until', 'i'],
      recurInterval: ['recur_interval', 'i'], recurDays: ['recur_days', 'i'], recurNth: ['recur_nth', 'i'],
      recurExceptions: ['recur_except', 'jl'], modified: ['modified', 'i'], deletedAt: ['deleted_at', 'i'],
    },
  },
  task: {
    code: 'T', table: 'tasks', fields: {
      parentId: ['parent_id', 's'], title: ['title', 's'], notes: ['notes', 's'], priority: ['priority', 'i'],
      status: ['status', 'st'], percent: ['percent', 'i'], start: ['start_time', 'i'], due: ['due_time', 'i'],
      reminderAt: ['reminder_at', 'i'], category: ['category', 'i'], created: ['created', 'i'], modified: ['modified', 'i'],
      completedAt: ['completed_at', 'i'], deletedAt: ['deleted_at', 'i'], recurrence: ['recurrence', 'e'],
      recurUntil: ['recur_until', 'i'], recurInterval: ['recur_interval', 'i'], recurDays: ['recur_days', 'i'], recurNth: ['recur_nth', 'i'],
    },
  },
  note: {
    code: 'N', table: 'notes', fields: {
      parentId: ['parent_id', 's'], title: ['title', 's'], content: ['content', 's'], color: ['color', 'i'],
      pinned: ['pinned', 'b'], created: ['created', 'i'], modified: ['modified', 'i'], deletedAt: ['deleted_at', 'i'],
    },
  },
  contact: {
    code: 'C', table: 'contacts', fields: {
      firstName: ['first_name', 's'], middleName: ['middle_name', 's'], lastName: ['last_name', 's'],
      company: ['company', 's'], jobTitle: ['job_title', 's'], phones: ['phones', 'lv'], emails: ['emails', 'lv'],
      address: ['address', 's'], website: ['website', 's'], birthday: ['birthday', 'i'], group: ['group_path', 's'],
      notes: ['notes', 's'], custom: ['custom_fields', 'lv'], favorite: ['favorite', 'b'],
      modified: ['modified', 'i'], deletedAt: ['deleted_at', 'i'],
    },
  },
  password: {
    code: 'P', table: 'passwords', fields: {
      title: ['title', 's'], login: ['login', 's'], password: ['password', 's'], url: ['url', 's'],
      notes: ['notes', 's'], group: ['group_path', 's'], modified: ['modified', 'i'], deletedAt: ['deleted_at', 'i'],
    },
  },
};
const CODE_TO_TYPE = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v.code, k]));
const RECURRENCES = ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'];
const STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'WAITING', 'DONE'];
/** Теги без повторов без учёта регистра (как tagKey в приложении): первый вариант написания сохраняется. */
function uniqueTags(list) {
  const seen = new Set();
  const out = [];
  for (const x of list) {
    const t = cleanStr(x).trim().replace(/^#/, '').trim();
    const k = t.toLowerCase();
    if (t && !seen.has(k)) { seen.add(k); out.push(t); }
  }
  return out;
}
const ID_RE = /^[A-Za-z0-9._:-]{1,80}$/;

class PimError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function isPlainSqlite(file) {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const b = Buffer.alloc(16);
      return fs.readSync(fd, b, 0, 16, 0) === 16 && b.equals(SQLITE_HEADER);
    } finally { fs.closeSync(fd); }
  } catch { return false; }
}

function quote(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }

function applyKey(db, password) {
  db.pragma("cipher='sqlcipher'");
  db.pragma('legacy=4');
  db.pragma('key=' + quote(password));
}

/** Открытие файла. password = '' — без шифрования. create — создать новый пустой файл. */
function open(file, password = '', { create = false } = {}) {
  const exists = fs.existsSync(file);
  if (!exists && !create) throw new PimError('Файл базы не найден', 404);
  if (exists && !create && !isPlainSqlite(file) && !password) throw new PimError('База зашифрована — введите пароль', 401);
  const db = new Database(file, { fileMustExist: !create });
  try {
    if (password) applyKey(db, password);
    try {
      db.prepare('SELECT count(*) FROM sqlite_master').get();
    } catch (e) {
      throw new PimError(password ? 'Неверный пароль или файл повреждён' : 'Файл не является базой SQLite', 401);
    }
    db.pragma('journal_mode = DELETE'); // как на телефоне: файл переносится одним куском, без -wal
    db.pragma('foreign_keys = OFF');
    const e = new PimDb(file, db, password);
    if (!create && !e.isPimFile()) throw new PimError('Файл не является базой Reslex PIM');
    e.createSchema();
    return e;
  } catch (e) {
    try { db.close(); } catch { /* ignore */ }
    throw e;
  }
}

function now() { return Date.now(); }
function newId() { return crypto.randomUUID(); }

function cleanStr(v) {
  const s = v == null ? '' : String(v);
  if (s.length > MAX_TEXT_CHARS) throw new PimError(`Слишком длинный текст: не больше ${MAX_TEXT_CHARS / 1000} тыс. символов в поле`);
  return s;
}
function cleanInt(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}
function cleanLv(v) {
  if (!Array.isArray(v)) return '[]';
  return JSON.stringify(v.slice(0, 200).map(o => ({ l: cleanStr(o && o.l).slice(0, 200), v: cleanStr(o && o.v).slice(0, 2000) })));
}

class PimDb {
  constructor(file, db, password) {
    this.file = file;
    this.db = db;
    this.encrypted = !!password;
  }

  close() { try { this.db.close(); } catch { /* ignore */ } }

  tableExists(name) {
    return !!this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  }

  isPimFile() { const f = this.tableExists('meta') ? this.meta('format') : null; return f === FORMAT || f === OLD_FORMAT; }

  columns(table) { return new Set(this.db.prepare(`PRAGMA table_info(${table})`).all().map(r => r.name)); }

  createSchema() {
    const tx = this.db.transaction(() => {
      SCHEMA.forEach(s => this.db.exec(s));
      this.migrate();
      const format = this.meta('format');
      if (format == null) {
        this.setMeta('format', FORMAT);
        this.setMeta('created', String(now()));
      } else if (format === OLD_FORMAT) this.setMeta('format', FORMAT);
      // никогда не понижаем версию (файл мог создать более новый телефон)
      this.setMeta('schema_version', String(Math.max(SCHEMA_VERSION, Number(this.meta('schema_version')) || 0)));
    });
    tx();
  }

  /** Те же шаги обновления схемы, что и в приложении. */
  migrate() {
    const cols = this.columns('tasks');
    if (!cols.has('recurrence')) this.db.exec("ALTER TABLE tasks ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'NONE'");
    if (!cols.has('recur_until')) this.db.exec('ALTER TABLE tasks ADD COLUMN recur_until INTEGER NOT NULL DEFAULT 0');
    for (const t of ['events', 'tasks']) {
      const c = this.columns(t);
      if (!c.has('recur_interval')) this.db.exec(`ALTER TABLE ${t} ADD COLUMN recur_interval INTEGER NOT NULL DEFAULT 1`);
      if (!c.has('recur_days')) this.db.exec(`ALTER TABLE ${t} ADD COLUMN recur_days INTEGER NOT NULL DEFAULT 0`);
      if (!c.has('recur_nth')) this.db.exec(`ALTER TABLE ${t} ADD COLUMN recur_nth INTEGER NOT NULL DEFAULT 0`);
    }
    if (!this.columns('events').has('recur_except')) this.db.exec("ALTER TABLE events ADD COLUMN recur_except TEXT NOT NULL DEFAULT '[]'");
    if (!this.columns('attachments').has('version_of')) this.db.exec("ALTER TABLE attachments ADD COLUMN version_of TEXT NOT NULL DEFAULT ''");
  }

  meta(key) {
    const r = this.db.prepare('SELECT value FROM meta WHERE key=?').get(key);
    return r ? r.value : null;
  }

  setMeta(key, value) { this.db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(key, value); }

  touch() { this.setMeta('modified', String(now())); }

  categories() {
    try {
      const a = JSON.parse(this.meta('categories') || '');
      if (Array.isArray(a) && a.length === DEFAULT_CATEGORIES.length) return a.map(String);
    } catch { /* ignore */ }
    return DEFAULT_CATEGORIES.slice();
  }

  setCategories(list) {
    if (!Array.isArray(list) || list.length !== DEFAULT_CATEGORIES.length) throw new PimError('Нужно 8 категорий');
    this.setMeta('categories', JSON.stringify(list.map((n, i) => cleanStr(n).trim().slice(0, 60) || DEFAULT_CATEGORIES[i])));
    this.touch();
  }

  // ---------------- Чтение ----------------

  refMap(sql) {
    const m = new Map();
    for (const r of this.db.prepare(sql).raw().iterate()) {
      if (!m.has(r[0])) m.set(r[0], []);
      m.get(r[0]).push(r[1]);
    }
    return m;
  }

  attachmentsMap() {
    const atts = new Map();
    const versions = new Map();
    for (const r of this.db.prepare('SELECT id, item_ref, name, mime, size, created, version_of FROM attachments ORDER BY item_ref, pos').iterate()) {
      const a = { id: r.id, name: r.name || '', mime: r.mime || '', size: r.size, created: r.created };
      if (!r.version_of) {
        if (!atts.has(r.item_ref)) atts.set(r.item_ref, []);
        atts.get(r.item_ref).push(a);
      } else {
        if (!versions.has(r.version_of)) versions.set(r.version_of, []);
        versions.get(r.version_of).push(a);
      }
    }
    for (const list of atts.values()) for (const a of list) a.versions = versions.get(a.id) || [];
    return atts;
  }

  rowToItem(type, r, tags, links, atts) {
    const def = TYPES[type];
    const o = { id: r.id, type };
    for (const [k, [col, kind]] of Object.entries(def.fields)) {
      const v = r[col];
      switch (kind) {
        case 'b': o[k] = !!v; break;
        case 'i': o[k] = v == null ? 0 : Number(v); break;
        case 'lv': try { o[k] = JSON.parse(v || '[]'); } catch { o[k] = []; } break;
        case 'jl': try { o[k] = JSON.parse(v || '[]').map(Number); } catch { o[k] = []; } break;
        default: o[k] = v == null ? '' : String(v);
      }
    }
    if (type === 'event' || type === 'task') o.recurInterval = Math.max(1, o.recurInterval || 1);
    const ref = def.code + ':' + r.id;
    o.ref = ref;
    o.tags = tags.get(ref) || [];
    o.links = links.get(ref) || [];
    o.attachments = atts.get(ref) || [];
    return o;
  }

  /** Всё содержимое базы (как Repo.load на телефоне). */
  load() {
    const tags = this.refMap('SELECT item_ref, tag FROM item_tags ORDER BY item_ref, pos');
    const links = this.refMap('SELECT src_ref, dst_ref FROM links ORDER BY src_ref, pos');
    const atts = this.attachmentsMap();
    const out = {};
    for (const [type, def] of Object.entries(TYPES)) {
      out[def.table] = this.db.prepare(`SELECT * FROM ${def.table}`).all().map(r => this.rowToItem(type, r, tags, links, atts));
    }
    out.mindmaps = this.loadMindMaps(tags, links, atts);
    out.tagInfo = Object.fromEntries(this.db.prepare('SELECT key, name, color FROM tags').all().map(r => [r.key, { name: r.name, color: r.color }]));
    out.templates = this.db.prepare('SELECT id, type, name, data, created FROM templates ORDER BY name COLLATE NOCASE').all();
    out.categories = this.categories();
    out.info = this.info();
    return out;
  }

  /** Карты мыслей (создаются в Android-приложении; в веб-версии — только просмотр). */
  loadMindMaps(tags, links, atts) {
    if (!this.tableExists('mindmaps')) return [];
    return this.db.prepare('SELECT * FROM mindmaps').all().map(r => {
      let nodes = [];
      try {
        nodes = JSON.parse(r.nodes || '[]').filter(n => n && typeof n === 'object').slice(0, 5000).map(n => ({
          id: String(n.id || ''), parentId: String(n.p || ''), text: String(n.t || ''), icon: String(n.i || ''),
          color: Number.isInteger(n.c) ? n.c : -1, ref: String(n.r || ''), note: String(n.n || ''),
        }));
      } catch { nodes = []; }
      const ref = 'K:' + r.id;
      return {
        id: r.id, type: 'mindmap', ref, title: r.title || '', nodes, layout: r.layout | 0, style: r.style | 0,
        created: Number(r.created) || 0, modified: Number(r.modified) || 0, deletedAt: Number(r.deleted_at) || 0,
        tags: tags.get(ref) || [], links: links.get(ref) || [], attachments: atts.get(ref) || [],
      };
    });
  }

  getItem(type, id) {
    const def = TYPES[type];
    const r = this.db.prepare(`SELECT * FROM ${def.table} WHERE id=?`).get(id);
    if (!r) return null;
    const ref = def.code + ':' + id;
    const tags = new Map([[ref, this.db.prepare('SELECT tag FROM item_tags WHERE item_ref=? ORDER BY pos').pluck().all(ref)]]);
    const links = new Map([[ref, this.db.prepare('SELECT dst_ref FROM links WHERE src_ref=? ORDER BY pos').pluck().all(ref)]]);
    const all = this.attachmentsMap();
    return this.rowToItem(type, r, tags, links, new Map([[ref, all.get(ref) || []]]));
  }

  info() {
    const count = t => this.db.prepare(`SELECT count(*) FROM ${t} WHERE deleted_at=0`).pluck().get();
    const attBytes = this.db.prepare('SELECT coalesce(sum(length(data)), 0) FROM attachment_chunks').pluck().get();
    let size = 0;
    try { size = fs.statSync(this.file).size; } catch { /* ignore */ }
    return {
      format: this.meta('format'), schema: Number(this.meta('schema_version') || 0),
      created: Number(this.meta('created') || 0), modified: Number(this.meta('modified') || 0),
      encrypted: this.encrypted, size, attachmentBytes: attBytes,
      counts: { events: count('events'), tasks: count('tasks'), notes: count('notes'), contacts: count('contacts'), passwords: count('passwords'),
        mindmaps: this.tableExists('mindmaps') ? count('mindmaps') : 0 },
    };
  }

  // ---------------- Запись ----------------

  /** Создать или обновить элемент вместе с тегами, ссылками и порядком вложений. */
  saveItem(type, input) {
    const def = TYPES[type];
    if (!def) throw new PimError('Неизвестный тип элемента');
    const id = input.id ? String(input.id) : newId();
    if (!ID_RE.test(id)) throw new PimError('Некорректный id');
    const existing = this.db.prepare(`SELECT * FROM ${def.table} WHERE id=?`).get(id);
    const cols = ['id'];
    const vals = [id];
    for (const [k, [col, kind]] of Object.entries(def.fields)) {
      let v = input[k];
      if (v === undefined) {
        if (existing) v = existing[col];
        else v = undefined;
        if (v !== undefined && v !== null) { cols.push(col); vals.push(v); }
        continue;
      }
      switch (kind) {
        case 'b': v = v ? 1 : 0; break;
        case 'i': v = cleanInt(v); break;
        case 'lv': v = cleanLv(v); break;
        case 'jl': v = JSON.stringify(Array.isArray(v) ? v.slice(0, 5000).map(cleanInt) : []); break;
        case 'e': v = RECURRENCES.includes(v) ? v : 'NONE'; break;
        case 'st': v = STATUSES.includes(v) ? v : 'NOT_STARTED'; break;
        default: v = cleanStr(v);
      }
      cols.push(col); vals.push(v);
    }
    const t = now();
    const setCol = (c, v) => { const i = cols.indexOf(c); if (i >= 0) vals[i] = v; else { cols.push(c); vals.push(v); } };
    setCol('modified', t);
    if ((type === 'task' || type === 'note') && !existing && !input.created) setCol('created', t);
    if (type === 'task') {
      const st = vals[cols.indexOf('status')];
      const was = existing ? existing.status : '';
      if (st === 'DONE' && was !== 'DONE') { setCol('completed_at', t); setCol('percent', 100); }
      if (st && st !== 'DONE' && was === 'DONE') setCol('completed_at', 0);
    }
    const ref = def.code + ':' + id;
    const tx = this.db.transaction(() => {
      this.db.prepare(`INSERT OR REPLACE INTO ${def.table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...vals);
      if (Array.isArray(input.tags)) {
        this.db.prepare('DELETE FROM item_tags WHERE item_ref=?').run(ref);
        const ins = this.db.prepare('INSERT OR IGNORE INTO item_tags (item_ref, tag, pos) VALUES (?, ?, ?)');
        uniqueTags(input.tags).slice(0, 100)
          .forEach((tg, i) => ins.run(ref, tg.slice(0, 100), i));
      }
      if (Array.isArray(input.links)) {
        const old = this.db.prepare('SELECT dst_ref FROM links WHERE src_ref=?').pluck().all(ref);
        this.db.prepare('DELETE FROM links WHERE src_ref=?').run(ref);
        const ins = this.db.prepare('INSERT OR IGNORE INTO links (src_ref, dst_ref, pos) VALUES (?, ?, ?)');
        const next = [...new Set(input.links.map(x => cleanStr(x).trim()).filter(x => /^[ETNCPK]:[A-Za-z0-9._-]+$|^[FU]:.+/.test(x)))].slice(0, 500)
          .filter(l => l !== ref);
        next.forEach((l, i) => ins.run(ref, l.slice(0, 2000), i));
        // связи двусторонние, как в приложении Android: у связанного элемента появляется обратная ссылка
        this.syncBacklinks(ref, old, next, t);
      }
      if (Array.isArray(input.attachmentOrder)) {
        const upd = this.db.prepare("UPDATE attachments SET pos=? WHERE id=? AND item_ref=? AND version_of=''");
        input.attachmentOrder.forEach((aid, i) => upd.run(i, String(aid), ref));
      }
      this.touch();
    });
    tx();
    return this.getItem(type, id);
  }

  /** Таблица элемента по ссылке «X:id» (только внутренние элементы базы). */
  refTable(r) {
    const code = String(r).slice(0, 2);
    if (code === 'K:') return 'mindmaps';
    const def = Object.values(TYPES).find(d => d.code + ':' === code);
    return def ? def.table : null;
  }

  /** Обратные ссылки: добавить у новых связанных элементов, убрать у отвязанных (modified обновляется для синхронизации). */
  syncBacklinks(ref, oldLinks, newLinks, t) {
    const internal = l => /^[ETNCPK]:/.test(l);
    const before = new Set(oldLinks.filter(internal));
    const after = new Set(newLinks.filter(internal));
    const bump = r => { const tb = this.refTable(r); if (tb) this.db.prepare(`UPDATE ${tb} SET modified=? WHERE id=?`).run(t, r.slice(2)); };
    const exists = r => { const tb = this.refTable(r); return !!(tb && this.db.prepare(`SELECT 1 FROM ${tb} WHERE id=?`).get(r.slice(2))); };
    for (const r of after) {
      if (before.has(r) || !exists(r)) continue;
      const has = this.db.prepare('SELECT 1 FROM links WHERE src_ref=? AND dst_ref=?').get(r, ref);
      if (has) continue;
      const pos = this.db.prepare('SELECT COALESCE(MAX(pos), -1) + 1 FROM links WHERE src_ref=?').pluck().get(r);
      this.db.prepare('INSERT OR IGNORE INTO links (src_ref, dst_ref, pos) VALUES (?, ?, ?)').run(r, ref, pos);
      bump(r);
    }
    for (const r of before) {
      if (after.has(r)) continue;
      if (this.db.prepare('DELETE FROM links WHERE src_ref=? AND dst_ref=?').run(r, ref).changes) bump(r);
    }
  }

  /** В корзину (deletedAt) или восстановить. Для заметок/задач — вместе с вложенными. */
  setDeleted(type, id, deleted) {
    const def = TYPES[type];
    const t = deleted ? now() : 0;
    const ids = [id, ...this.descendants(type, id)];
    const tx = this.db.transaction(() => {
      const upd = this.db.prepare(`UPDATE ${def.table} SET deleted_at=?, modified=? WHERE id=?`);
      ids.forEach(x => upd.run(t, now(), x));
      this.touch();
    });
    tx();
    return ids.length;
  }

  descendants(type, id) {
    if (type !== 'task' && type !== 'note') return [];
    const table = TYPES[type].table;
    const children = new Map();
    for (const [cid, pid] of this.db.prepare(`SELECT id, parent_id FROM ${table}`).raw().iterate()) {
      if (!children.has(pid)) children.set(pid, []);
      children.get(pid).push(cid);
    }
    const res = new Set();
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop();
      for (const c of children.get(cur) || []) if (!res.has(c)) { res.add(c); stack.push(c); }
    }
    return [...res];
  }

  /** Удалить навсегда (из корзины). */
  purge(type, id) {
    const def = TYPES[type];
    const ids = [id, ...this.descendants(type, id)];
    const tx = this.db.transaction(() => {
      for (const x of ids) {
        const ref = def.code + ':' + x;
        this.db.prepare(`DELETE FROM ${def.table} WHERE id=?`).run(x);
        this.db.prepare('DELETE FROM item_tags WHERE item_ref=?').run(ref);
        this.db.prepare('DELETE FROM links WHERE src_ref=?').run(ref);
        // ссылки на удалённый навсегда элемент из других элементов
        for (const src of this.db.prepare('SELECT src_ref FROM links WHERE dst_ref=?').pluck().all(ref)) {
          this.db.prepare('DELETE FROM links WHERE src_ref=? AND dst_ref=?').run(src, ref);
          const tb = this.refTable(src); if (tb) this.db.prepare(`UPDATE ${tb} SET modified=? WHERE id=?`).run(now(), src.slice(2));
        }
        this.db.prepare('DELETE FROM attachment_chunks WHERE att_id IN (SELECT id FROM attachments WHERE item_ref=?)').run(ref);
        this.db.prepare('DELETE FROM attachments WHERE item_ref=?').run(ref);
      }
      this.touch();
    });
    tx();
  }

  emptyTrash() {
    let n = 0;
    for (const [type, def] of Object.entries(TYPES)) {
      for (const id of this.db.prepare(`SELECT id FROM ${def.table} WHERE deleted_at<>0`).pluck().all()) {
        if (this.db.prepare(`SELECT 1 FROM ${def.table} WHERE id=?`).get(id)) { this.purge(type, id); n++; }
      }
    }
    return n;
  }

  setTag(key, name, color) {
    const k = cleanStr(key).trim().replace(/^#/, '').toLowerCase();
    if (!k) throw new PimError('Пустой тег');
    this.db.prepare('INSERT OR REPLACE INTO tags (key, name, color) VALUES (?, ?, ?)').run(k, cleanStr(name || key).slice(0, 100), cleanInt(color ?? -1));
    this.touch();
  }

  /** Переименовать тег во всех элементах. */
  renameTag(oldName, newName) {
    const from = cleanStr(oldName).trim().replace(/^#/, '');
    const to = cleanStr(newName).trim().replace(/^#/, '');
    if (!from || !to) throw new PimError('Пустой тег');
    const tx = this.db.transaction(() => {
      // NOCASE в SQLite сравнивает только латиницу, поэтому регистр приводим в JS (кириллица!)
      const fk = from.toLowerCase(), tk = to.toLowerCase();
      const all = this.db.prepare('SELECT item_ref, tag, pos FROM item_tags').all();
      const rows = all.filter(r => r.tag.toLowerCase() === fk);
      const hasTarget = new Set(all.filter(r => r.tag.toLowerCase() === tk).map(r => r.item_ref));
      const del = this.db.prepare('DELETE FROM item_tags WHERE item_ref=? AND tag=?');
      const ins = this.db.prepare('INSERT OR IGNORE INTO item_tags (item_ref, tag, pos) VALUES (?, ?, ?)');
      for (const r of rows) {
        del.run(r.item_ref, r.tag);
        if (!hasTarget.has(r.item_ref) || fk === tk) ins.run(r.item_ref, to, r.pos);
      }
      const info = this.db.prepare('SELECT color FROM tags WHERE key=?').get(from.toLowerCase());
      this.db.prepare('DELETE FROM tags WHERE key=?').run(from.toLowerCase());
      if (info) this.db.prepare('INSERT OR REPLACE INTO tags (key, name, color) VALUES (?, ?, ?)').run(to.toLowerCase(), to, info.color);
      this.touch();
      return rows.length;
    });
    return tx();
  }

  // ---------------- Вложения ----------------

  /** Записать вложение из асинхронного потока (частями по 256 КБ, как на телефоне). */
  async writeAttachmentStream(itemRef, name, mime, stream, maxBytes) {
    if (!/^[ETNCP]:[A-Za-z0-9._-]+$/.test(itemRef)) throw new PimError('Некорректная ссылка на элемент');
    const [code, iid] = itemRef.split(':');
    const def = TYPES[CODE_TO_TYPE[code]];
    if (!this.db.prepare(`SELECT 1 FROM ${def.table} WHERE id=?`).get(iid)) throw new PimError('Элемент не найден', 404);
    const id = newId();
    const ins = this.db.prepare('INSERT INTO attachment_chunks (att_id, seq, data) VALUES (?, ?, ?)');
    let buf = Buffer.alloc(0);
    let seq = 0;
    let total = 0;
    try {
      for await (const part of stream) {
        total += part.length;
        if (total > maxBytes) throw new PimError(`Файл больше ${Math.round(maxBytes / 1048576)} МБ`, 413);
        buf = buf.length ? Buffer.concat([buf, part]) : Buffer.from(part);
        while (buf.length >= CHUNK) {
          ins.run(id, seq++, buf.subarray(0, CHUNK));
          buf = buf.subarray(CHUNK);
        }
      }
      if (buf.length || seq === 0) ins.run(id, seq++, buf);
      const pos = this.db.prepare("SELECT coalesce(max(pos), -1) + 1 FROM attachments WHERE item_ref=? AND version_of=''").pluck().get(itemRef);
      this.db.prepare("INSERT INTO attachments (id, item_ref, name, mime, size, created, pos, version_of) VALUES (?, ?, ?, ?, ?, ?, ?, '')")
        .run(id, itemRef, cleanStr(name).replace(/[\\/]/g, '_').slice(0, 255) || 'файл', cleanStr(mime).slice(0, 100) || 'application/octet-stream', total, now(), pos);
      this.db.prepare(`UPDATE ${def.table} SET modified=? WHERE id=?`).run(now(), iid);
      this.touch();
    } catch (e) {
      this.db.prepare('DELETE FROM attachment_chunks WHERE att_id=?').run(id);
      throw e;
    }
    return { id, name, mime, size: total, created: now(), versions: [] };
  }

  attachmentInfo(id) {
    return this.db.prepare('SELECT id, item_ref, name, mime, size, created, version_of FROM attachments WHERE id=?').get(id) || null;
  }

  /** Части содержимого вложения по очереди — без загрузки файла целиком в память. */
  *attachmentChunks(id) {
    const n = this.db.prepare('SELECT count(*) FROM attachment_chunks WHERE att_id=?').pluck().get(id);
    const q = this.db.prepare('SELECT data FROM attachment_chunks WHERE att_id=? AND seq=?').pluck();
    for (let seq = 0; seq < n; seq++) {
      const d = q.get(id, seq);
      if (d) yield d;
    }
  }

  deleteAttachment(id) {
    const a = this.attachmentInfo(id);
    if (!a) throw new PimError('Вложение не найдено', 404);
    const tx = this.db.transaction(() => {
      const ids = [id, ...this.db.prepare('SELECT id FROM attachments WHERE version_of=?').pluck().all(id)];
      for (const x of ids) {
        this.db.prepare('DELETE FROM attachment_chunks WHERE att_id=?').run(x);
        this.db.prepare('DELETE FROM attachments WHERE id=?').run(x);
      }
      this.touch();
    });
    tx();
  }

  // ---------------- Пароль файла ----------------

  /** Установить, сменить ('' — снять) пароль файла. Шифрование совместимо с SQLCipher 4 на телефоне. */
  rekey(newPassword) {
    if (!this.encrypted && newPassword) {
      this.db.pragma("cipher='sqlcipher'");
      this.db.pragma('legacy=4');
    }
    this.db.pragma('rekey=' + quote(newPassword || ''));
    this.encrypted = !!newPassword;
  }

  integrityCheck() {
    return this.db.pragma('integrity_check').map(r => Object.values(r)[0]);
  }
}

module.exports = { open, isPlainSqlite, PimDb, PimError, TYPES, CODE_TO_TYPE, FORMAT, EXT, OLD_EXT, SCHEMA_VERSION, MAX_TEXT_CHARS, DEFAULT_CATEGORIES, newId };
