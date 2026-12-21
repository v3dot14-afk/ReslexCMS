package io.github.reslex.pim.data

import android.content.ContentValues
import android.database.Cursor
import net.zetetic.database.DatabaseErrorHandler
import net.zetetic.database.sqlcipher.SQLiteDatabase
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class NotPimFileException : Exception("Файл не является базой Reslex PIM")

/**
 * Файл базы данных Reslex PIM (*.rpim) — реляционная база SQLite 3.
 * Если задан мастер-пароль, весь файл (данные, индексы, служебные таблицы)
 * шифруется SQLCipher: AES-256, ключ из пароля через PBKDF2-HMAC-SHA512.
 *
 * Таблицы: events, tasks, notes, contacts, passwords, mindmaps — модули;
 * tags — словарь тегов (цвет), item_tags — теги элементов любого модуля,
 * links — перекрёстные ссылки «элемент → элемент / файл / URL»,
 * attachments + attachment_chunks — вложенные файлы (содержимое хранится в самом файле базы
 * частями по 256 КБ, поэтому база переносится на другое устройство одним файлом),
 * templates — шаблоны элементов, meta — сведения о файле и названия категорий.
 * Ссылка на элемент имеет вид «<код модуля>:<id>», например «T:1f2e…» для задачи.
 */
class PimDatabase private constructor(val file: File, private var db: SQLiteDatabase) {

    companion object {
        const val EXT = ".rpim"
        const val FORMAT = "Reslex-PIM"
        /**
         * Расширение и метка формата файлов, созданных версиями до 2.1. Такие файлы открываются как обычно,
         * метка формата при открытии заменяется на [FORMAT], локальные файлы переименовываются (Repo.init).
         */
        const val OLD_EXT = ".epim"
        private const val OLD_FORMAT = "EPIM-Mobile"

        /** Имя файла базы: новое или старое расширение. */
        fun isDbFileName(name: String): Boolean = name.endsWith(EXT, true) || name.endsWith(OLD_EXT, true)
        const val SCHEMA_VERSION = 4
        const val CHUNK = 256 * 1024
        private val SQLITE_HEADER = "SQLite format 3\u0000".toByteArray(Charsets.US_ASCII)
        @Volatile private var libLoaded = false

        /** Не удаляем файл при «повреждении»: так SQLite сообщает и о неверном пароле. */
        private val keepFile = DatabaseErrorHandler { }

        private fun loadLib() {
            if (!libLoaded) synchronized(this) { if (!libLoaded) { System.loadLibrary("sqlcipher"); libLoaded = true } }
        }

        /** Незашифрованный файл SQLite начинается с «SQLite format 3». */
        fun isPlainSqlite(f: File): Boolean = f.exists() && f.length() >= 16 && f.inputStream().use {
            val b = ByteArray(16); it.read(b) == 16 && b.contentEquals(SQLITE_HEADER)
        }

        /** Файл существует, но не читается как обычный SQLite — значит зашифрован. */
        fun isEncrypted(f: File): Boolean = f.exists() && f.length() > 0 && !isPlainSqlite(f)

        /**
         * Открыть базу. password = "" — без шифрования.
         * create = false: файл должен уже быть базой Reslex PIM, иначе NotPimFileException.
         * Неверный пароль — SQLiteException.
         */
        fun open(f: File, password: String, create: Boolean): PimDatabase {
            loadLib()
            if (!create && !f.exists()) throw java.io.FileNotFoundException(f.path)
            val raw = SQLiteDatabase.openOrCreateDatabase(f, password, null, keepFile, null)
            try {
                // первое обращение к данным проверяет ключ
                raw.rawQuery("SELECT count(*) FROM sqlite_master", emptyArray<String>()).use { it.moveToFirst() }
                val e = PimDatabase(f, raw)
                if (!create && !e.isPimFile()) throw NotPimFileException()
                e.createSchema()
                return e
            } catch (ex: Exception) {
                raw.close()
                throw ex
            }
        }

        fun deleteFiles(f: File) {
            f.delete()
            File(f.path + "-journal").delete()
            File(f.path + "-wal").delete()
            File(f.path + "-shm").delete()
        }

        private val SCHEMA = listOf(
            """CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)""",
            """CREATE TABLE IF NOT EXISTS events (
                id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT '', start_time INTEGER NOT NULL DEFAULT 0, end_time INTEGER NOT NULL DEFAULT 0,
                all_day INTEGER NOT NULL DEFAULT 0, category INTEGER NOT NULL DEFAULT 0, reminder_min INTEGER NOT NULL DEFAULT -1,
                recurrence TEXT NOT NULL DEFAULT 'NONE', recur_until INTEGER NOT NULL DEFAULT 0,
                modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY, parent_id TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
                priority INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'NOT_STARTED', percent INTEGER NOT NULL DEFAULT 0,
                start_time INTEGER NOT NULL DEFAULT 0, due_time INTEGER NOT NULL DEFAULT 0, reminder_at INTEGER NOT NULL DEFAULT 0,
                category INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0, modified INTEGER NOT NULL DEFAULT 0,
                completed_at INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY, parent_id TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '',
                color INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0,
                modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS contacts (
                id TEXT PRIMARY KEY, first_name TEXT NOT NULL DEFAULT '', middle_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '',
                company TEXT NOT NULL DEFAULT '', job_title TEXT NOT NULL DEFAULT '', phones TEXT NOT NULL DEFAULT '[]', emails TEXT NOT NULL DEFAULT '[]',
                address TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', birthday INTEGER NOT NULL DEFAULT 0,
                group_path TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', custom_fields TEXT NOT NULL DEFAULT '[]',
                favorite INTEGER NOT NULL DEFAULT 0, modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS passwords (
                id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', login TEXT NOT NULL DEFAULT '', password TEXT NOT NULL DEFAULT '',
                url TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', group_path TEXT NOT NULL DEFAULT '',
                modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)""",
            // 1.5: карты мыслей; узлы — JSON-массив [{id, p(родитель), t(текст), c(цвет), i(значок), x(свёрнут), r(связь), n(заметка)}]
            """CREATE TABLE IF NOT EXISTS mindmaps (
                id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', nodes TEXT NOT NULL DEFAULT '[]',
                layout INTEGER NOT NULL DEFAULT 0, style INTEGER NOT NULL DEFAULT 0,
                created INTEGER NOT NULL DEFAULT 0, modified INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS attachments (
                id TEXT PRIMARY KEY, item_ref TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', mime TEXT NOT NULL DEFAULT '',
                size INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0, pos INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS attachment_chunks (att_id TEXT NOT NULL, seq INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (att_id, seq))""",
            """CREATE TABLE IF NOT EXISTS templates (
                id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL DEFAULT 0)""",
            """CREATE TABLE IF NOT EXISTS tags (key TEXT PRIMARY KEY, name TEXT NOT NULL, color INTEGER NOT NULL DEFAULT -1)""",
            """CREATE TABLE IF NOT EXISTS item_tags (item_ref TEXT NOT NULL, tag TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (item_ref, tag))""",
            """CREATE TABLE IF NOT EXISTS links (src_ref TEXT NOT NULL, dst_ref TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (src_ref, dst_ref))""",
            "CREATE INDEX IF NOT EXISTS idx_item_tags_tag ON item_tags (tag COLLATE NOCASE)",
            "CREATE INDEX IF NOT EXISTS idx_links_dst ON links (dst_ref)",
            "CREATE INDEX IF NOT EXISTS idx_events_start ON events (start_time)",
            "CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks (parent_id)",
            "CREATE INDEX IF NOT EXISTS idx_notes_parent ON notes (parent_id)",
            "CREATE INDEX IF NOT EXISTS idx_attachments_item ON attachments (item_ref)",
        )

        private val ITEM_TABLES = listOf("events", "tasks", "notes", "contacts", "passwords", "mindmaps")
        private val AUX_TABLES = listOf("tags", "item_tags", "links", "attachments", "templates")
    }

    // ---------------- Схема и метаданные ----------------

    private fun tableExists(name: String): Boolean =
        db.rawQuery("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", arrayOf(name)).use { it.moveToFirst() }

    private fun isPimFile(): Boolean = tableExists("meta") && meta("format").let { it == FORMAT || it == OLD_FORMAT }

    private fun createSchema() {
        db.beginTransaction()
        try {
            SCHEMA.forEach { db.execSQL(it) }
            migrate()
            when (meta("format")) {
                null -> { setMeta("format", FORMAT); setMeta("created", now().toString()) }
                OLD_FORMAT -> setMeta("format", FORMAT)
            }
            setMeta("schema_version", SCHEMA_VERSION.toString())
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    private fun columns(table: String): Set<String> =
        db.rawQuery("PRAGMA table_info($table)", emptyArray<String>()).use { c ->
            val res = HashSet<String>()
            while (c.moveToNext()) res += c.getString(c.getColumnIndexOrThrow("name"))
            res
        }

    /** Обновление схемы файлов прежних версий (выполняется внутри транзакции createSchema). */
    private fun migrate() {
        val cols = columns("tasks")
        if ("recurrence" !in cols) db.execSQL("ALTER TABLE tasks ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'NONE'")
        if ("recur_until" !in cols) db.execSQL("ALTER TABLE tasks ADD COLUMN recur_until INTEGER NOT NULL DEFAULT 0")
        // 1.3: расширенные повторения, исключения, версии вложений
        for (t in listOf("events", "tasks")) {
            val c = columns(t)
            if ("recur_interval" !in c) db.execSQL("ALTER TABLE $t ADD COLUMN recur_interval INTEGER NOT NULL DEFAULT 1")
            if ("recur_days" !in c) db.execSQL("ALTER TABLE $t ADD COLUMN recur_days INTEGER NOT NULL DEFAULT 0")
            if ("recur_nth" !in c) db.execSQL("ALTER TABLE $t ADD COLUMN recur_nth INTEGER NOT NULL DEFAULT 0")
        }
        if ("recur_except" !in columns("events")) db.execSQL("ALTER TABLE events ADD COLUMN recur_except TEXT NOT NULL DEFAULT '[]'")
        if ("version_of" !in columns("attachments")) db.execSQL("ALTER TABLE attachments ADD COLUMN version_of TEXT NOT NULL DEFAULT ''")
        if (tableExists("mails")) migrateMails()
    }

    /** Модуль «Почта» удалён в 1.2: письма превращаются в заметки в папке «Архив почты». */
    private fun migrateMails() {
        data class M(val id: String, val from: String, val to: String, val subject: String, val body: String, val date: Long, val deleted: Long)
        val mails = ArrayList<M>()
        db.rawQuery("SELECT * FROM mails", emptyArray<String>()).use { c ->
            while (c.moveToNext()) mails += M(c.s("id"), c.s("sender"), c.s("recipients"), c.s("subject"), c.s("body"), c.l("date"), c.l("deleted_at"))
        }
        if (mails.isNotEmpty()) {
            val archive = LegacyMail.archiveNote()
            db.replace("notes", null, noteValues(archive))
            for (m in mails) {
                val n = LegacyMail.toNote(m.id, m.from, m.to, m.subject, m.body, m.date, emptyList(), emptyList(), m.deleted)
                db.replace("notes", null, noteValues(n))
                db.execSQL("UPDATE OR IGNORE item_tags SET item_ref=? WHERE item_ref=?", arrayOf<Any?>("N:${m.id}", "M:${m.id}"))
                db.execSQL("UPDATE OR IGNORE links SET src_ref=? WHERE src_ref=?", arrayOf<Any?>("N:${m.id}", "M:${m.id}"))
                db.execSQL("UPDATE OR IGNORE links SET dst_ref=? WHERE dst_ref=?", arrayOf<Any?>("N:${m.id}", "M:${m.id}"))
            }
        }
        db.execSQL("DELETE FROM item_tags WHERE item_ref LIKE 'M:%'")
        db.execSQL("DELETE FROM links WHERE src_ref LIKE 'M:%' OR dst_ref LIKE 'M:%'")
        db.execSQL("DROP INDEX IF EXISTS idx_mails_folder")
        db.execSQL("DROP TABLE mails")
    }

    fun meta(key: String): String? =
        db.rawQuery("SELECT value FROM meta WHERE key=?", arrayOf(key)).use { if (it.moveToFirst()) it.getString(0) else null }

    fun setMeta(key: String, value: String) {
        db.execSQL("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", arrayOf<Any?>(key, value))
    }

    fun close() = runCatching { db.close() }

    // ---------------- Чтение ----------------

    fun load(): Db {
        val tags = refMap("SELECT item_ref, tag FROM item_tags ORDER BY item_ref, pos")
        val links = refMap("SELECT src_ref, dst_ref FROM links ORDER BY src_ref, pos")
        fun tagsOf(ref: String) = tags[ref] ?: emptyList()
        fun linksOf(ref: String) = links[ref] ?: emptyList()
        val atts = HashMap<String, MutableList<Attachment>>()
        val versions = HashMap<String, MutableList<Attachment>>()
        db.rawQuery("SELECT id, item_ref, name, mime, size, created, version_of FROM attachments ORDER BY item_ref, pos", emptyArray<String>()).use { c ->
            while (c.moveToNext()) {
                val a = Attachment(c.getString(0), c.getString(2) ?: "", c.getString(3) ?: "", c.getLong(4), c.getLong(5))
                val of = c.getString(6) ?: ""
                if (of.isEmpty()) atts.getOrPut(c.getString(1)) { ArrayList() }.add(a) else versions.getOrPut(of) { ArrayList() }.add(a)
            }
        }
        fun attsOf(ref: String): List<Attachment> = atts[ref]?.map { a -> versions[a.id]?.let { a.copy(versions = it) } ?: a } ?: emptyList()

        val events = rows("events") { c ->
            val id = c.s("id")
            Event(
                id = id, title = c.s("title"), location = c.s("location"), description = c.s("description"),
                start = c.l("start_time"), end = c.l("end_time"), allDay = c.b("all_day"), category = c.i("category"),
                reminderMin = c.i("reminder_min"),
                recurrence = runCatching { Recurrence.valueOf(c.s("recurrence")) }.getOrDefault(Recurrence.NONE),
                recurUntil = c.l("recur_until"), recurInterval = c.i("recur_interval").coerceAtLeast(1), recurDays = c.i("recur_days"),
                recurNth = c.i("recur_nth"), recurExceptions = longList(c.s("recur_except")), tags = tagsOf("E:$id"), links = linksOf("E:$id"), attachments = attsOf("E:$id"),
                deletedAt = c.l("deleted_at"), modified = c.l("modified"),
            )
        }
        val tasks = rows("tasks") { c ->
            val id = c.s("id")
            TaskItem(
                id = id, parentId = c.s("parent_id"), title = c.s("title"), notes = c.s("notes"), priority = c.i("priority"),
                status = runCatching { TaskStatus.valueOf(c.s("status")) }.getOrDefault(TaskStatus.NOT_STARTED),
                percent = c.i("percent"), start = c.l("start_time"), due = c.l("due_time"), reminderAt = c.l("reminder_at"),
                category = c.i("category"), tags = tagsOf("T:$id"), links = linksOf("T:$id"), attachments = attsOf("T:$id"),
                recurrence = runCatching { Recurrence.valueOf(c.s("recurrence")) }.getOrDefault(Recurrence.NONE), recurUntil = c.l("recur_until"),
                recurInterval = c.i("recur_interval").coerceAtLeast(1), recurDays = c.i("recur_days"), recurNth = c.i("recur_nth"),
                deletedAt = c.l("deleted_at"),
                created = c.l("created"), modified = c.l("modified"), completedAt = c.l("completed_at"),
            )
        }
        val notes = rows("notes") { c ->
            val id = c.s("id")
            NoteItem(
                id = id, parentId = c.s("parent_id"), title = c.s("title"), content = c.s("content"), color = c.i("color"),
                pinned = c.b("pinned"), tags = tagsOf("N:$id"), links = linksOf("N:$id"), attachments = attsOf("N:$id"), deletedAt = c.l("deleted_at"),
                created = c.l("created"), modified = c.l("modified"),
            )
        }
        val contacts = rows("contacts") { c ->
            val id = c.s("id")
            Contact(
                id = id, firstName = c.s("first_name"), middleName = c.s("middle_name"), lastName = c.s("last_name"),
                company = c.s("company"), jobTitle = c.s("job_title"), phones = lvList(c.s("phones")), emails = lvList(c.s("emails")),
                address = c.s("address"), website = c.s("website"), birthday = c.l("birthday"), group = c.s("group_path"),
                notes = c.s("notes"), custom = lvList(c.s("custom_fields")), favorite = c.b("favorite"),
                tags = tagsOf("C:$id"), links = linksOf("C:$id"), attachments = attsOf("C:$id"), deletedAt = c.l("deleted_at"), modified = c.l("modified"),
            )
        }
        val passwords = rows("passwords") { c ->
            val id = c.s("id")
            PasswordEntry(
                id = id, title = c.s("title"), login = c.s("login"), password = c.s("password"), url = c.s("url"),
                notes = c.s("notes"), group = c.s("group_path"), tags = tagsOf("P:$id"), links = linksOf("P:$id"), attachments = attsOf("P:$id"),
                deletedAt = c.l("deleted_at"), modified = c.l("modified"),
            )
        }
        val mindmaps = rows("mindmaps") { c ->
            val id = c.s("id")
            MindMap(
                id = id, title = c.s("title"), nodes = MindOps.nodesFromJson(c.s("nodes")), layout = c.i("layout"), style = c.i("style"),
                tags = tagsOf("K:$id"), links = linksOf("K:$id"), attachments = attsOf("K:$id"),
                deletedAt = c.l("deleted_at"), created = c.l("created"), modified = c.l("modified"),
            )
        }
        val tagInfo = HashMap<String, TagInfo>()
        db.rawQuery("SELECT key, name, color FROM tags", emptyArray<String>()).use { c ->
            while (c.moveToNext()) tagInfo[c.getString(0)] = TagInfo(c.getString(1) ?: "", c.getInt(2))
        }
        val templates = rows("templates") { c ->
            Template(c.s("id"), ItemType.of(c.s("type")) ?: ItemType.NOTE, c.s("name"), c.s("data"), c.l("created"))
        }.sortedBy { it.name.lowercase() }
        val categories = runCatching {
            val a = JSONArray(meta("categories") ?: "")
            (0 until a.length()).map { a.getString(it) }
        }.getOrNull()?.takeIf { it.size == DefaultCategories.size } ?: DefaultCategories
        val purged = runCatching {
            val o = JSONObject(meta("purged") ?: "{}")
            o.keys().asSequence().associateWith { o.getLong(it) }
        }.getOrDefault(emptyMap())
        return Db(events, tasks, notes, contacts, passwords, tagInfo, templates, categories, mindmaps = mindmaps, purged = purged)
    }

    private fun refMap(sql: String): Map<String, List<String>> {
        val m = HashMap<String, MutableList<String>>()
        db.rawQuery(sql, emptyArray<String>()).use { c ->
            while (c.moveToNext()) m.getOrPut(c.getString(0)) { ArrayList() }.add(c.getString(1))
        }
        return m
    }

    private fun <T> rows(table: String, map: (Cursor) -> T): List<T> {
        val res = ArrayList<T>()
        db.rawQuery("SELECT * FROM $table", emptyArray<String>()).use { c -> while (c.moveToNext()) res.add(map(c)) }
        return res
    }

    private fun Cursor.s(n: String): String = getString(getColumnIndexOrThrow(n)) ?: ""
    private fun Cursor.l(n: String): Long = getLong(getColumnIndexOrThrow(n))
    private fun Cursor.i(n: String): Int = getInt(getColumnIndexOrThrow(n))
    private fun Cursor.b(n: String): Boolean = getInt(getColumnIndexOrThrow(n)) != 0

    private fun lvList(s: String): List<LV> = runCatching {
        val a = JSONArray(s)
        (0 until a.length()).map { a.getJSONObject(it).let { o -> LV(o.optString("l"), o.optString("v")) } }
    }.getOrDefault(emptyList())

    private fun longList(s: String): List<Long> = runCatching {
        val a = JSONArray(s)
        (0 until a.length()).map { a.getLong(it) }
    }.getOrDefault(emptyList())

    private fun lvJson(l: List<LV>): String = JSONArray(l.map { JSONObject().put("l", it.label).put("v", it.value) }).toString()

    // ---------------- Запись ----------------

    /**
     * Записать изменения между old (последнее сохранённое состояние) и new одной транзакцией.
     * old = null — полная перезапись содержимого.
     */
    fun applyDiff(old: Db?, new: Db) {
        db.beginTransaction()
        try {
            if (old == null) {
                (ITEM_TABLES + AUX_TABLES).forEach { db.execSQL("DELETE FROM $it") }
            }
            sync(old?.events, new.events, "events", this::eventValues)
            sync(old?.tasks, new.tasks, "tasks", this::taskValues)
            sync(old?.notes, new.notes, "notes", this::noteValues)
            sync(old?.contacts, new.contacts, "contacts", this::contactValues)
            sync(old?.passwords, new.passwords, "passwords", this::passwordValues)
            sync(old?.mindmaps, new.mindmaps, "mindmaps", this::mindmapValues)
            if (old == null || old.templates != new.templates) {
                db.execSQL("DELETE FROM templates")
                new.templates.forEach { t ->
                    db.execSQL("INSERT OR REPLACE INTO templates (id, type, name, data, created) VALUES (?, ?, ?, ?, ?)",
                        arrayOf<Any?>(t.id, t.type.code, t.name, t.data, t.created))
                }
            }
            if (old == null || old.categories != new.categories) setMeta("categories", JSONArray(new.categories).toString())
            if ((old == null && new.purged.isNotEmpty()) || (old != null && old.purged != new.purged)) {
                setMeta("purged", JSONObject().apply { new.purged.forEach { (k, v) -> put(k, v) } }.toString())
            }
            if (old == null || old.tagInfo != new.tagInfo) {
                db.execSQL("DELETE FROM tags")
                new.tagInfo.forEach { (k, v) ->
                    db.execSQL("INSERT OR REPLACE INTO tags (key, name, color) VALUES (?, ?, ?)", arrayOf<Any?>(k, v.name, v.color))
                }
            }
            setMeta("modified", now().toString())
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    private fun <T : Item> sync(old: List<T>?, new: List<T>, table: String, values: (T) -> ContentValues) {
        if (old === new) return // раздел не менялся — не сравниваем тысячи записей при каждом сохранении
        val oldMap = old?.associateBy { it.id } ?: emptyMap()
        val ids = HashSet<String>(new.size * 2)
        for (x in new) {
            ids += x.id
            val o = oldMap[x.id]
            if (o == x) continue
            db.replace(table, null, values(x))
            val ref = x.ref
            if (o == null || o.tags != x.tags) {
                db.execSQL("DELETE FROM item_tags WHERE item_ref=?", arrayOf<Any?>(ref))
                x.tags.distinct().forEachIndexed { i, t ->
                    db.execSQL("INSERT OR IGNORE INTO item_tags (item_ref, tag, pos) VALUES (?, ?, ?)", arrayOf<Any?>(ref, t, i))
                }
            }
            if (o == null || o.links != x.links) {
                db.execSQL("DELETE FROM links WHERE src_ref=?", arrayOf<Any?>(ref))
                x.links.distinct().forEachIndexed { i, r ->
                    db.execSQL("INSERT OR IGNORE INTO links (src_ref, dst_ref, pos) VALUES (?, ?, ?)", arrayOf<Any?>(ref, r, i))
                }
            }
            if (o == null || o.attachments != x.attachments) {
                db.execSQL("DELETE FROM attachments WHERE item_ref=?", arrayOf<Any?>(ref))
                x.attachments.distinctBy { it.id }.forEachIndexed { i, a ->
                    db.execSQL("INSERT OR REPLACE INTO attachments (id, item_ref, name, mime, size, created, pos, version_of) VALUES (?, ?, ?, ?, ?, ?, ?, '')",
                        arrayOf<Any?>(a.id, ref, a.name, a.mime, a.size, a.created, i))
                    a.versions.forEachIndexed { j, v ->
                        db.execSQL("INSERT OR REPLACE INTO attachments (id, item_ref, name, mime, size, created, pos, version_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                            arrayOf<Any?>(v.id, ref, v.name, v.mime, v.size, v.created, j, a.id))
                    }
                }
            }
        }
        for ((id, o) in oldMap) if (id !in ids) {
            db.execSQL("DELETE FROM $table WHERE id=?", arrayOf<Any?>(id))
            db.execSQL("DELETE FROM item_tags WHERE item_ref=?", arrayOf<Any?>(o.ref))
            db.execSQL("DELETE FROM links WHERE src_ref=?", arrayOf<Any?>(o.ref))
            db.execSQL("DELETE FROM attachment_chunks WHERE att_id IN (SELECT id FROM attachments WHERE item_ref=?)", arrayOf<Any?>(o.ref))
            db.execSQL("DELETE FROM attachments WHERE item_ref=?", arrayOf<Any?>(o.ref))
        }
    }

    private fun eventValues(e: Event) = ContentValues().apply {
        put("id", e.id); put("title", e.title); put("location", e.location); put("description", e.description)
        put("start_time", e.start); put("end_time", e.end); put("all_day", if (e.allDay) 1 else 0); put("category", e.category)
        put("reminder_min", e.reminderMin); put("recurrence", e.recurrence.name); put("recur_until", e.recurUntil)
        put("recur_interval", e.recurInterval); put("recur_days", e.recurDays); put("recur_nth", e.recurNth)
        put("recur_except", JSONArray(e.recurExceptions).toString())
        put("modified", e.modified); put("deleted_at", e.deletedAt)
    }

    private fun taskValues(t: TaskItem) = ContentValues().apply {
        put("id", t.id); put("parent_id", t.parentId); put("title", t.title); put("notes", t.notes); put("priority", t.priority)
        put("status", t.status.name); put("percent", t.percent); put("start_time", t.start); put("due_time", t.due)
        put("reminder_at", t.reminderAt); put("category", t.category); put("created", t.created); put("modified", t.modified)
        put("completed_at", t.completedAt); put("deleted_at", t.deletedAt)
        put("recurrence", t.recurrence.name); put("recur_until", t.recurUntil)
        put("recur_interval", t.recurInterval); put("recur_days", t.recurDays); put("recur_nth", t.recurNth)
    }

    private fun noteValues(n: NoteItem) = ContentValues().apply {
        put("id", n.id); put("parent_id", n.parentId); put("title", n.title); put("content", n.content); put("color", n.color)
        put("pinned", if (n.pinned) 1 else 0); put("created", n.created); put("modified", n.modified); put("deleted_at", n.deletedAt)
    }

    private fun contactValues(c: Contact) = ContentValues().apply {
        put("id", c.id); put("first_name", c.firstName); put("middle_name", c.middleName); put("last_name", c.lastName)
        put("company", c.company); put("job_title", c.jobTitle); put("phones", lvJson(c.phones)); put("emails", lvJson(c.emails))
        put("address", c.address); put("website", c.website); put("birthday", c.birthday); put("group_path", c.group)
        put("notes", c.notes); put("custom_fields", lvJson(c.custom)); put("favorite", if (c.favorite) 1 else 0)
        put("modified", c.modified); put("deleted_at", c.deletedAt)
    }

    private fun passwordValues(p: PasswordEntry) = ContentValues().apply {
        put("id", p.id); put("title", p.title); put("login", p.login); put("password", p.password); put("url", p.url)
        put("notes", p.notes); put("group_path", p.group); put("modified", p.modified); put("deleted_at", p.deletedAt)
    }

    private fun mindmapValues(m: MindMap) = ContentValues().apply {
        put("id", m.id); put("title", m.title); put("nodes", MindOps.nodesToJson(m.nodes)); put("layout", m.layout); put("style", m.style)
        put("created", m.created); put("modified", m.modified); put("deleted_at", m.deletedAt)
    }

    // ---------------- Содержимое вложений ----------------

    /**
     * Записать содержимое вложения из потока частями по [CHUNK] байт.
     * Возвращает размер. maxBytes — ограничение размера (иначе IllegalArgumentException).
     */
    fun writeAttachment(id: String, input: java.io.InputStream, maxBytes: Long): Long {
        var total = 0L
        db.beginTransaction()
        try {
            db.execSQL("DELETE FROM attachment_chunks WHERE att_id=?", arrayOf<Any?>(id))
            val buf = ByteArray(CHUNK)
            var seq = 0
            while (true) {
                var n = 0
                while (n < CHUNK) {
                    val r = input.read(buf, n, CHUNK - n)
                    if (r < 0) break
                    n += r
                }
                if (n == 0) break
                total += n
                if (total > maxBytes) throw IllegalArgumentException("Файл больше ${maxBytes / (1024 * 1024)} МБ")
                db.insertOrThrow("attachment_chunks", null, ContentValues().apply {
                    put("att_id", id); put("seq", seq++); put("data", if (n == CHUNK) buf.copyOf() else buf.copyOf(n))
                })
                if (n < CHUNK) break
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return total
    }

    /** Выгрузить содержимое вложения в поток. false — содержимого нет. */
    fun readAttachment(id: String, out: java.io.OutputStream): Boolean {
        val count = db.rawQuery("SELECT count(*) FROM attachment_chunks WHERE att_id=?", arrayOf(id)).use { if (it.moveToFirst()) it.getInt(0) else 0 }
        if (count == 0) return false
        for (seq in 0 until count) {
            db.rawQuery("SELECT data FROM attachment_chunks WHERE att_id=? AND seq=?", arrayOf(id, seq.toString())).use { c ->
                if (c.moveToFirst()) out.write(c.getBlob(0))
            }
        }
        return true
    }

    /** Копия содержимого вложения под новым id — целиком внутри SQLite, без чтения в память. */
    fun copyAttachment(from: String, to: String): Boolean {
        db.beginTransaction()
        try {
            db.execSQL("DELETE FROM attachment_chunks WHERE att_id=?", arrayOf<Any?>(to))
            db.execSQL("INSERT INTO attachment_chunks(att_id, seq, data) SELECT ?, seq, data FROM attachment_chunks WHERE att_id=?", arrayOf<Any?>(to, from))
            val n = db.rawQuery("SELECT count(*) FROM attachment_chunks WHERE att_id=?", arrayOf(to)).use { if (it.moveToFirst()) it.getInt(0) else 0 }
            db.setTransactionSuccessful()
            return n > 0
        } finally {
            db.endTransaction()
        }
    }

    /** Переименовать содержимое вложения (from → to). Используется для версий: текущий файл сохраняет свой id. */
    fun rekeyAttachment(from: String, to: String) {
        db.execSQL("DELETE FROM attachment_chunks WHERE att_id=?", arrayOf<Any?>(to))
        db.execSQL("UPDATE attachment_chunks SET att_id=? WHERE att_id=?", arrayOf<Any?>(to, from))
    }

    /** Удалить содержимое вложений, на которые больше не ссылается ни один элемент. */
    fun purgeOrphanAttachments(keep: Set<String>): Int {
        val ids = ArrayList<String>()
        db.rawQuery("SELECT DISTINCT att_id FROM attachment_chunks WHERE att_id NOT IN (SELECT id FROM attachments)", emptyArray<String>()).use { c ->
            while (c.moveToNext()) ids += c.getString(0)
        }
        val drop = ids.filter { it !in keep }
        drop.forEach { db.execSQL("DELETE FROM attachment_chunks WHERE att_id=?", arrayOf<Any?>(it)) }
        return drop.size
    }

    fun attachmentBytes(): Long =
        db.rawQuery("SELECT coalesce(sum(length(data)), 0) FROM attachment_chunks", emptyArray<String>()).use { if (it.moveToFirst()) it.getLong(0) else 0L }

    /**
     * Скопировать содержимое вложений из другого файла базы (при объединении баз).
     * Копируются только части вложений, которых ещё нет в этой базе.
     */
    fun copyAttachmentsFrom(other: File, password: String, ids: Collection<String>? = null) {
        db.execSQL("ATTACH DATABASE ? AS other KEY ?", arrayOf<Any?>(other.absolutePath, password))
        try {
            if (ids == null) {
                db.execSQL("INSERT OR IGNORE INTO main.attachment_chunks (att_id, seq, data) SELECT att_id, seq, data FROM other.attachment_chunks " +
                    "WHERE att_id NOT IN (SELECT DISTINCT att_id FROM main.attachment_chunks)")
            } else {
                db.beginTransaction()
                try {
                    ids.forEach { id ->
                        db.execSQL("INSERT OR IGNORE INTO main.attachment_chunks (att_id, seq, data) SELECT att_id, seq, data FROM other.attachment_chunks WHERE att_id=?", arrayOf<Any?>(id))
                    }
                    db.setTransactionSuccessful()
                } finally {
                    db.endTransaction()
                }
            }
        } finally {
            db.execSQL("DETACH DATABASE other")
        }
    }

    // ---------------- Обслуживание ----------------

    /**
     * Сменить пароль: password = "" снимает шифрование.
     * Содержимое экспортируется в новый файл с новым ключом (sqlcipher_export), затем файлы меняются местами.
     */
    fun rekey(password: String) {
        val tmp = File(file.parentFile, file.name + ".rekey")
        deleteFiles(tmp)
        db.execSQL("ATTACH DATABASE ? AS rekeyed KEY ?", arrayOf<Any?>(tmp.absolutePath, password))
        try {
            db.rawQuery("SELECT sqlcipher_export('rekeyed')", emptyArray<String>()).use { it.moveToFirst() }
        } finally {
            db.execSQL("DETACH DATABASE rekeyed")
        }
        db.close()
        val old = File(file.parentFile, file.name + ".old")
        deleteFiles(old)
        if (!file.renameTo(old)) throw IllegalStateException("Не удалось заменить файл базы")
        File(file.path + "-journal").delete()
        if (!tmp.renameTo(file)) { old.renameTo(file); throw IllegalStateException("Не удалось заменить файл базы") }
        deleteFiles(old)
        File(tmp.path + "-journal").delete()
        db = SQLiteDatabase.openOrCreateDatabase(file, password, null, keepFile, null)
        db.rawQuery("SELECT count(*) FROM sqlite_master", emptyArray<String>()).use { it.moveToFirst() }
    }

    fun vacuum() = db.execSQL("VACUUM")

    fun integrityCheck(): String =
        db.rawQuery("PRAGMA integrity_check", emptyArray<String>()).use { c ->
            val res = ArrayList<String>()
            while (c.moveToNext()) res += c.getString(0)
            res.joinToString("\n")
        }

    data class Info(
        val sqliteVersion: String,
        val cipherVersion: String,
        val pageSize: Long,
        val pageCount: Long,
        val freePages: Long,
        val created: Long,
        val modified: Long,
        val schema: Int,
        val rows: Map<String, Long>,
    )

    fun info(): Info {
        fun q(sql: String): String = runCatching {
            db.rawQuery(sql, emptyArray<String>()).use { if (it.moveToFirst()) it.getString(0) ?: "" else "" }
        }.getOrDefault("")
        val rows = LinkedHashMap<String, Long>()
        (ITEM_TABLES + AUX_TABLES).forEach { rows[it] = q("SELECT count(*) FROM $it").toLongOrNull() ?: 0 }
        return Info(
            sqliteVersion = q("SELECT sqlite_version()"),
            cipherVersion = q("PRAGMA cipher_version"),
            pageSize = q("PRAGMA page_size").toLongOrNull() ?: 0,
            pageCount = q("PRAGMA page_count").toLongOrNull() ?: 0,
            freePages = q("PRAGMA freelist_count").toLongOrNull() ?: 0,
            created = meta("created")?.toLongOrNull() ?: 0,
            modified = meta("modified")?.toLongOrNull() ?: 0,
            schema = meta("schema_version")?.toIntOrNull() ?: 0,
            rows = rows,
        )
    }
}
