package io.github.reslex.pim.data

import org.json.JSONArray
import org.json.JSONObject

object JsonCodec {

    fun encode(db: Db): String = JSONObject().apply {
        put("format", "reslex-pim")
        put("version", 1)
        put("events", JSONArray(db.events.map { ev(it) }))
        put("tasks", JSONArray(db.tasks.map { task(it) }))
        put("notes", JSONArray(db.notes.map { note(it) }))
        put("contacts", JSONArray(db.contacts.map { contact(it) }))
        put("passwords", JSONArray(db.passwords.map { pass(it) }))
        put("mindmaps", JSONArray(db.mindmaps.map { mind(it) }))
        put("templates", JSONArray(db.templates.map { JSONObject().put("id", it.id).put("type", it.type.code).put("name", it.name).put("data", it.data).put("created", it.created) }))
        put("categories", JSONArray(db.categories))
        put("tagInfo", JSONArray(db.tagInfo.values.map { JSONObject().put("name", it.name).put("color", it.color) }))
        if (db.purged.isNotEmpty()) put("purged", JSONObject().apply { db.purged.forEach { (k, v) -> put(k, v) } })
    }.toString()

    fun decode(s: String): Db {
        val o = JSONObject(s)
        val mailNotes = o.objs("mails").map { mailAsNote(it) }
        return Db(
            events = o.objs("events").map { evOf(it) },
            tasks = o.objs("tasks").map { taskOf(it) },
            notes = o.objs("notes").map { noteOf(it) } + (if (mailNotes.isEmpty()) emptyList() else listOf(LegacyMail.archiveNote()) + mailNotes),
            contacts = o.objs("contacts").map { contactOf(it) },
            passwords = o.objs("passwords").map { passOf(it) },
            mindmaps = o.objs("mindmaps").map { mindOf(it) },
            tagInfo = o.objs("tagInfo").map { TagInfo(it.optString("name"), it.optInt("color", -1)) }
                .filter { it.name.isNotBlank() }.associateBy { tagKey(it.name) },
            templates = o.objs("templates").mapNotNull { t ->
                val type = ItemType.of(t.s("type")) ?: return@mapNotNull null
                Template(t.s("id").ifBlank { newId() }, type, t.s("name"), t.optString("data", "{}"), t.optLong("created", now()))
            },
            categories = o.strs("categories").takeIf { it.size == DefaultCategories.size } ?: DefaultCategories,
            purged = o.optJSONObject("purged")?.let { p -> p.keys().asSequence().associateWith { p.optLong(it) } } ?: emptyMap(),
        )
    }

    // ---------- helpers ----------
    private fun JSONObject.objs(k: String): List<JSONObject> {
        val a = optJSONArray(k) ?: return emptyList()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }
    }

    private fun JSONObject.strs(k: String): List<String> {
        val a = optJSONArray(k) ?: return emptyList()
        return (0 until a.length()).map { a.optString(it) }
    }

    private fun JSONObject.lvs(k: String): List<LV> = objs(k).map { LV(it.optString("l"), it.optString("v")) }
    private fun lvArr(l: List<LV>) = JSONArray(l.map { JSONObject().put("l", it.label).put("v", it.value) })
    private fun JSONObject.common(i: Item): JSONObject = apply {
        put("id", i.id)
        put("tags", JSONArray(i.tags))
        put("links", JSONArray(i.links))
        put("deletedAt", i.deletedAt)
        put("attachments", attArr(i.attachments))
    }

    private fun JSONObject.s(k: String) = optString(k, "")

    // ---------- Event ----------
    private fun ev(e: Event) = JSONObject().common(e).apply {
        put("title", e.title); put("location", e.location); put("description", e.description)
        put("start", e.start); put("end", e.end); put("allDay", e.allDay); put("category", e.category)
        put("reminderMin", e.reminderMin); put("recurrence", e.recurrence.name); put("recurUntil", e.recurUntil)
        put("recurInterval", e.recurInterval); put("recurDays", e.recurDays); put("recurNth", e.recurNth)
        put("recurExceptions", JSONArray(e.recurExceptions))
        put("modified", e.modified)
    }

    private fun evOf(o: JSONObject) = Event(
        id = o.s("id").ifBlank { newId() }, title = o.s("title"), location = o.s("location"), description = o.s("description"),
        start = o.optLong("start"), end = o.optLong("end"), allDay = o.optBoolean("allDay"), category = o.optInt("category"),
        reminderMin = o.optInt("reminderMin", -1),
        recurrence = Recurrence.entries.firstOrNull { it.name == o.s("recurrence") } ?: Recurrence.NONE,
        recurUntil = o.optLong("recurUntil"), tags = o.strs("tags"), links = o.strs("links"),
        recurInterval = o.optInt("recurInterval", 1).coerceAtLeast(1), recurDays = o.optInt("recurDays"), recurNth = o.optInt("recurNth"),
        recurExceptions = o.optJSONArray("recurExceptions")?.let { a -> (0 until a.length()).map { a.getLong(it) } } ?: emptyList(),
        deletedAt = o.optLong("deletedAt"), modified = o.optLong("modified", now()),
        attachments = o.atts(),
    )

    // ---------- Task ----------
    private fun task(t: TaskItem) = JSONObject().common(t).apply {
        put("parentId", t.parentId); put("title", t.title); put("notes", t.notes); put("priority", t.priority)
        put("status", t.status.name); put("percent", t.percent); put("start", t.start); put("due", t.due)
        put("reminderAt", t.reminderAt); put("category", t.category); put("created", t.created)
        put("modified", t.modified); put("completedAt", t.completedAt)
        put("recurrence", t.recurrence.name); put("recurUntil", t.recurUntil)
        put("recurInterval", t.recurInterval); put("recurDays", t.recurDays); put("recurNth", t.recurNth)
    }

    private fun taskOf(o: JSONObject) = TaskItem(
        id = o.s("id").ifBlank { newId() }, parentId = o.s("parentId"), title = o.s("title"), notes = o.s("notes"),
        priority = o.optInt("priority", 1),
        status = TaskStatus.entries.firstOrNull { it.name == o.s("status") } ?: TaskStatus.NOT_STARTED,
        recurrence = Recurrence.entries.firstOrNull { it.name == o.s("recurrence") } ?: Recurrence.NONE,
        recurUntil = o.optLong("recurUntil"),
        recurInterval = o.optInt("recurInterval", 1).coerceAtLeast(1), recurDays = o.optInt("recurDays"), recurNth = o.optInt("recurNth"),
        percent = o.optInt("percent"), start = o.optLong("start"), due = o.optLong("due"),
        reminderAt = o.optLong("reminderAt"), category = o.optInt("category"), tags = o.strs("tags"),
        links = o.strs("links"), deletedAt = o.optLong("deletedAt"), created = o.optLong("created", now()),
        modified = o.optLong("modified", now()), completedAt = o.optLong("completedAt"),
        attachments = o.atts(),
    )

    // ---------- Note ----------
    private fun note(n: NoteItem) = JSONObject().common(n).apply {
        put("parentId", n.parentId); put("title", n.title); put("content", n.content); put("color", n.color)
        put("pinned", n.pinned); put("created", n.created); put("modified", n.modified)
    }

    private fun noteOf(o: JSONObject) = NoteItem(
        id = o.s("id").ifBlank { newId() }, parentId = o.s("parentId"), title = o.s("title"), content = o.s("content"),
        color = o.optInt("color"), pinned = o.optBoolean("pinned"), tags = o.strs("tags"), links = o.strs("links"),
        deletedAt = o.optLong("deletedAt"), created = o.optLong("created", now()), modified = o.optLong("modified", now()),
        attachments = o.atts(),
    )

    // ---------- Contact ----------
    private fun contact(c: Contact) = JSONObject().common(c).apply {
        put("firstName", c.firstName); put("middleName", c.middleName); put("lastName", c.lastName)
        put("company", c.company); put("jobTitle", c.jobTitle); put("phones", lvArr(c.phones)); put("emails", lvArr(c.emails))
        put("address", c.address); put("website", c.website); put("birthday", c.birthday); put("group", c.group)
        put("notes", c.notes); put("custom", lvArr(c.custom)); put("favorite", c.favorite); put("modified", c.modified)
    }

    private fun contactOf(o: JSONObject) = Contact(
        id = o.s("id").ifBlank { newId() }, firstName = o.s("firstName"), middleName = o.s("middleName"),
        lastName = o.s("lastName"), company = o.s("company"), jobTitle = o.s("jobTitle"), phones = o.lvs("phones"),
        emails = o.lvs("emails"), address = o.s("address"), website = o.s("website"), birthday = o.optLong("birthday"),
        group = o.s("group"), notes = o.s("notes"), custom = o.lvs("custom"), favorite = o.optBoolean("favorite"),
        tags = o.strs("tags"), links = o.strs("links"), deletedAt = o.optLong("deletedAt"), modified = o.optLong("modified", now()),
        attachments = o.atts(),
    )

    // ---------- Password ----------
    private fun pass(p: PasswordEntry) = JSONObject().common(p).apply {
        put("title", p.title); put("login", p.login); put("password", p.password); put("url", p.url)
        put("notes", p.notes); put("group", p.group); put("modified", p.modified)
    }

    private fun passOf(o: JSONObject) = PasswordEntry(
        id = o.s("id").ifBlank { newId() }, title = o.s("title"), login = o.s("login"), password = o.s("password"),
        url = o.s("url"), notes = o.s("notes"), group = o.s("group"), tags = o.strs("tags"), links = o.strs("links"),
        deletedAt = o.optLong("deletedAt"), modified = o.optLong("modified", now()),
        attachments = o.atts(),
    )

    // ---------- Mind map ----------
    private fun mind(m: MindMap) = JSONObject().common(m).apply {
        put("title", m.title); put("nodes", JSONArray(MindOps.nodesToJson(m.nodes))); put("layout", m.layout); put("style", m.style)
        put("created", m.created); put("modified", m.modified)
    }

    private fun mindOf(o: JSONObject) = MindMap(
        id = o.s("id").ifBlank { newId() }, title = o.s("title"),
        nodes = MindOps.nodesFromJson(o.optJSONArray("nodes")?.toString() ?: o.optString("nodes", "[]")),
        layout = o.optInt("layout"), style = o.optInt("style"), tags = o.strs("tags"), links = o.strs("links"),
        deletedAt = o.optLong("deletedAt"), created = o.optLong("created", now()), modified = o.optLong("modified", now()),
        attachments = o.atts(),
    )

    // ---------- Mail (устаревший модуль) ----------
    /** Письма из старых копий превращаются в заметки, чтобы ничего не потерять. */
    private fun mailAsNote(o: JSONObject) = LegacyMail.toNote(
        id = o.s("id").ifBlank { newId() }, from = o.s("from"), to = o.s("to"), subject = o.s("subject"),
        body = o.s("body"), date = o.optLong("date", now()), tags = o.strs("tags"), links = o.strs("links"),
        deletedAt = o.optLong("deletedAt"),
    )

    // ---------- Вложения (только метаданные; содержимое хранится в файле базы) ----------
    private fun attArr(l: List<Attachment>) = JSONArray(l.map {
        JSONObject().put("id", it.id).put("name", it.name).put("mime", it.mime).put("size", it.size).put("created", it.created)
    })
    private fun JSONObject.atts(): List<Attachment> = objs("attachments").map {
        Attachment(it.s("id").ifBlank { newId() }, it.s("name"), it.s("mime").ifBlank { "application/octet-stream" }, it.optLong("size"), it.optLong("created", now()))
    }

    // ---------- Отдельные элементы (шаблоны, копирование) ----------
    fun encodeItem(i: Item): JSONObject = when (i) {
        is Event -> ev(i)
        is TaskItem -> task(i)
        is NoteItem -> note(i)
        is Contact -> contact(i)
        is PasswordEntry -> pass(i)
        is MindMap -> mind(i)
        else -> JSONObject()
    }

    fun decodeItem(type: ItemType, o: JSONObject): Item = when (type) {
        ItemType.EVENT -> evOf(o)
        ItemType.TASK -> taskOf(o)
        ItemType.NOTE -> noteOf(o)
        ItemType.CONTACT -> contactOf(o)
        ItemType.PASSWORD -> passOf(o)
        ItemType.MINDMAP -> mindOf(o)
    }
}

/** Преобразование писем из удалённого модуля «Почта» в заметки. */
object LegacyMail {
    const val ARCHIVE_ID = "mail-archive"
    fun archiveNote() = NoteItem(id = ARCHIVE_ID, title = "Архив почты", content = "Письма из прежней версии приложения (модуль «Почта» удалён).")
    fun toNote(id: String, from: String, to: String, subject: String, body: String, date: Long, tags: List<String>, links: List<String>, deletedAt: Long) =
        NoteItem(
            id = id, parentId = ARCHIVE_ID, title = subject.ifBlank { "(без темы)" },
            content = buildString {
                if (from.isNotBlank()) append("**От:** ").append(from).append("  \n")
                if (to.isNotBlank()) append("**Кому:** ").append(to).append("  \n")
                append("**Дата:** ").append(Fmt.dateTime(date)).append("\n\n").append(body)
            },
            tags = tags, links = links, deletedAt = deletedAt, created = date, modified = date,
        )
}
