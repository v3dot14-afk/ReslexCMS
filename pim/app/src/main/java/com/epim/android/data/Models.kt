package com.epim.android.data

import java.util.UUID

fun newId(): String = UUID.randomUUID().toString()
fun now(): Long = System.currentTimeMillis()

/** Пара «метка — значение» (телефоны, e-mail, пользовательские поля). */
data class LV(val label: String = "", val value: String = "")

enum class Recurrence(val title: String) {
    NONE("Не повторять"), DAILY("Ежедневно"), WEEKLY("Еженедельно"), MONTHLY("Ежемесячно"), YEARLY("Ежегодно")
}

enum class TaskStatus(val title: String) {
    NOT_STARTED("Не начата"), IN_PROGRESS("В работе"), WAITING("Ожидание"), DONE("Выполнена")
}

enum class ItemType(val code: String, val title: String) {
    EVENT("E", "Событие"), TASK("T", "Задача"), NOTE("N", "Заметка"),
    CONTACT("C", "Контакт"), PASSWORD("P", "Пароль"),
    /** Карта мыслей. Код «K»: «M» занят устаревшей почтой (миграция удаляет ссылки «M:…»). */
    MINDMAP("K", "Карта мыслей");

    companion object {
        fun of(code: String): ItemType? = entries.firstOrNull { it.code == code }
    }
}

/**
 * Вложение: метаданные хранятся в таблице attachments, содержимое — в attachment_data
 * того же файла базы (поэтому база с вложениями переносится одним файлом и шифруется целиком).
 */
data class Attachment(
    val id: String = newId(),
    val name: String = "",
    val mime: String = "application/octet-stream",
    val size: Long = 0L,
    val created: Long = now(),
    /** Предыдущие версии файла (новые первыми); содержимое каждой хранится в базе под своим id. */
    val versions: List<Attachment> = emptyList(),
) {
    val isImage: Boolean get() = mime.startsWith("image/")
    /** id этого файла и всех его версий. */
    val allIds: List<String> get() = listOf(id) + versions.map { it.id }
}

interface Item {
    val id: String
    val tags: List<String>
    val links: List<String>
    val attachments: List<Attachment>
    val deletedAt: Long
    val modified: Long
    val type: ItemType
    fun displayTitle(): String
    fun searchText(): String
}

val Item.ref: String get() = "${type.code}:$id"
val Item.isAlive: Boolean get() = deletedAt == 0L
fun <T : Item> List<T>.alive(): List<T> = filter { it.deletedAt == 0L }

data class Event(
    override val id: String = newId(),
    val title: String = "",
    val location: String = "",
    val description: String = "",
    val start: Long = 0L,
    val end: Long = 0L,
    val allDay: Boolean = false,
    val category: Int = 0,
    val reminderMin: Int = -1,
    val recurrence: Recurrence = Recurrence.NONE,
    val recurUntil: Long = 0L,
    /** Каждые N дней/недель/месяцев/лет. */
    val recurInterval: Int = 1,
    /** Дни недели для еженедельного повторения: бит (DayOfWeek.value - 1); 0 — день начала. */
    val recurDays: Int = 0,
    /** Ежемесячно/ежегодно: 0 — по числу, 1..4 — N-й день недели, 5 — последний. */
    val recurNth: Int = 0,
    /** Пропущенные вхождения (начало дня, мс). */
    val recurExceptions: List<Long> = emptyList(),
    override val tags: List<String> = emptyList(),
    override val links: List<String> = emptyList(),
    override val attachments: List<Attachment> = emptyList(),
    override val deletedAt: Long = 0L,
    override val modified: Long = now(),
) : Item {
    override val type: ItemType get() = ItemType.EVENT
    override fun displayTitle() = title.ifBlank { "(без названия)" }
    override fun searchText() = "$title $location $description " + attachments.joinToString(" ") { it.name }
}

data class TaskItem(
    override val id: String = newId(),
    val parentId: String = "",
    val title: String = "",
    val notes: String = "",
    val priority: Int = 1,
    val status: TaskStatus = TaskStatus.NOT_STARTED,
    val percent: Int = 0,
    val start: Long = 0L,
    val due: Long = 0L,
    val reminderAt: Long = 0L,
    val category: Int = 0,
    /** Повторяющаяся задача: при выполнении создаётся следующая с перенесённым сроком. */
    val recurrence: Recurrence = Recurrence.NONE,
    val recurUntil: Long = 0L,
    val recurInterval: Int = 1,
    val recurDays: Int = 0,
    val recurNth: Int = 0,
    override val tags: List<String> = emptyList(),
    override val links: List<String> = emptyList(),
    override val attachments: List<Attachment> = emptyList(),
    override val deletedAt: Long = 0L,
    val created: Long = now(),
    override val modified: Long = now(),
    val completedAt: Long = 0L,
) : Item {
    override val type: ItemType get() = ItemType.TASK
    override fun displayTitle() = title.ifBlank { "(без названия)" }
    override fun searchText() = "$title $notes " + attachments.joinToString(" ") { it.name }
    val done: Boolean get() = status == TaskStatus.DONE
}

data class NoteItem(
    override val id: String = newId(),
    val parentId: String = "",
    val title: String = "",
    val content: String = "",
    val color: Int = 0,
    val pinned: Boolean = false,
    override val tags: List<String> = emptyList(),
    override val links: List<String> = emptyList(),
    override val attachments: List<Attachment> = emptyList(),
    override val deletedAt: Long = 0L,
    val created: Long = now(),
    override val modified: Long = now(),
) : Item {
    override val type: ItemType get() = ItemType.NOTE
    override fun displayTitle() = title.ifBlank { content.lineSequence().firstOrNull { it.isNotBlank() }?.trimStart('#', ' ')?.take(60) ?: "(без названия)" }
    override fun searchText() = "$title $content " + attachments.joinToString(" ") { it.name }
}

data class Contact(
    override val id: String = newId(),
    val firstName: String = "",
    val middleName: String = "",
    val lastName: String = "",
    val company: String = "",
    val jobTitle: String = "",
    val phones: List<LV> = emptyList(),
    val emails: List<LV> = emptyList(),
    val address: String = "",
    val website: String = "",
    val birthday: Long = 0L,
    val group: String = "",
    val notes: String = "",
    val custom: List<LV> = emptyList(),
    val favorite: Boolean = false,
    override val tags: List<String> = emptyList(),
    override val links: List<String> = emptyList(),
    override val attachments: List<Attachment> = emptyList(),
    override val deletedAt: Long = 0L,
    override val modified: Long = now(),
) : Item {
    override val type: ItemType get() = ItemType.CONTACT
    val fullName: String get() = listOf(firstName, middleName, lastName).filter { it.isNotBlank() }.joinToString(" ")
    override fun displayTitle() = fullName.ifBlank { company.ifBlank { emails.firstOrNull()?.value ?: phones.firstOrNull()?.value ?: "(без имени)" } }
    override fun searchText() = "$fullName $company $jobTitle $address $notes $group " +
        phones.joinToString(" ") { it.value } + " " + emails.joinToString(" ") { it.value } + " " + custom.joinToString(" ") { it.value } +
        " " + attachments.joinToString(" ") { it.name }
}

data class PasswordEntry(
    override val id: String = newId(),
    val title: String = "",
    val login: String = "",
    val password: String = "",
    val url: String = "",
    val notes: String = "",
    val group: String = "",
    override val tags: List<String> = emptyList(),
    override val links: List<String> = emptyList(),
    override val attachments: List<Attachment> = emptyList(),
    override val deletedAt: Long = 0L,
    override val modified: Long = now(),
) : Item {
    override val type: ItemType get() = ItemType.PASSWORD
    override fun displayTitle() = title.ifBlank { url.ifBlank { "(без названия)" } }
    override fun searchText() = "$title $login $url $notes $group " + attachments.joinToString(" ") { it.name }
}

/** Шаблон элемента (как в EssentialPIM): JSON-снимок полей, хранится в таблице templates. */
data class Template(
    val id: String = newId(),
    val type: ItemType = ItemType.NOTE,
    val name: String = "",
    val data: String = "{}",
    val created: Long = now(),
)

val DefaultCategories = listOf("Без категории", "Личное", "Работа", "Встреча", "Отпуск", "День рождения", "Звонок", "Важное")

data class Db(
    val events: List<Event> = emptyList(),
    val tasks: List<TaskItem> = emptyList(),
    val notes: List<NoteItem> = emptyList(),
    val contacts: List<Contact> = emptyList(),
    val passwords: List<PasswordEntry> = emptyList(),
    /** Словарь тегов: ключ — tagKey(имя), значение — (отображаемое имя, индекс цвета). */
    val tagInfo: Map<String, TagInfo> = emptyMap(),
    val templates: List<Template> = emptyList(),
    /** Названия 8 цветовых категорий календаря и задач (редактируются пользователем). */
    val categories: List<String> = DefaultCategories,
    val mindmaps: List<MindMap> = emptyList(),
    /**
     * «Надгробия» окончательно удалённых элементов: ref → время удаления. Нужны синхронизации:
     * без них элемент, удалённый навсегда на одном устройстве, вернулся бы с другого.
     * Хранятся в meta["purged"] файла базы.
     */
    val purged: Map<String, Long> = emptyMap(),
) {
    // Db неизменяема, поэтому общий список и индекс по ref строятся один раз на снимок (лениво).
    private val allCache: List<Item> by lazy {
        ArrayList<Item>(events.size + tasks.size + notes.size + contacts.size + passwords.size + mindmaps.size).apply {
            addAll(events); addAll(tasks); addAll(notes); addAll(contacts); addAll(passwords); addAll(mindmaps)
        }
    }
    private val refIndex: Map<String, Item> by lazy {
        HashMap<String, Item>(allCache.size * 2 + 16).also { m -> allCache.forEach { m.putIfAbsent(it.ref, it) } }
    }

    fun all(): List<Item> = allCache

    fun categoryName(i: Int): String = categories.getOrNull(i) ?: DefaultCategories.getOrElse(i) { "" }

    fun find(ref: String): Item? = refIndex[ref]

    fun upsert(item: Item): Db = when (item) {
        is Event -> copy(events = events.upsertBy(item))
        is TaskItem -> copy(tasks = tasks.upsertBy(item))
        is NoteItem -> copy(notes = notes.upsertBy(item))
        is Contact -> copy(contacts = contacts.upsertBy(item))
        is PasswordEntry -> copy(passwords = passwords.upsertBy(item))
        is MindMap -> copy(mindmaps = mindmaps.upsertBy(item))
        else -> this
    }

    fun removeForever(ref: String): Db {
        val id = ref.substringAfter(':')
        return when (ItemType.of(ref.substringBefore(':'))) {
            ItemType.EVENT -> copy(events = events.filterNot { it.id == id })
            ItemType.TASK -> copy(tasks = tasks.filterNot { it.id == id })
            ItemType.NOTE -> copy(notes = notes.filterNot { it.id == id })
            ItemType.CONTACT -> copy(contacts = contacts.filterNot { it.id == id })
            ItemType.PASSWORD -> copy(passwords = passwords.filterNot { it.id == id })
            ItemType.MINDMAP -> copy(mindmaps = mindmaps.filterNot { it.id == id })
            null -> this
        }
    }

    /** Пакетная вставка/замена: один проход по спискам вместо O(n) на каждый элемент. */
    fun upsertAll(items: Collection<Item>): Db {
        if (items.isEmpty()) return this
        val byType = items.groupBy { it.type }
        return copy(
            events = events.mergedWith(byType[ItemType.EVENT]),
            tasks = tasks.mergedWith(byType[ItemType.TASK]),
            notes = notes.mergedWith(byType[ItemType.NOTE]),
            contacts = contacts.mergedWith(byType[ItemType.CONTACT]),
            passwords = passwords.mergedWith(byType[ItemType.PASSWORD]),
            mindmaps = mindmaps.mergedWith(byType[ItemType.MINDMAP]),
        )
    }

    /** Окончательно удалить несколько элементов за один проход. */
    fun removeAllForever(refs: Set<String>): Db {
        if (refs.isEmpty()) return this
        return copy(
            events = events.filterNot { it.ref in refs }, tasks = tasks.filterNot { it.ref in refs },
            notes = notes.filterNot { it.ref in refs }, contacts = contacts.filterNot { it.ref in refs },
            passwords = passwords.filterNot { it.ref in refs }, mindmaps = mindmaps.filterNot { it.ref in refs },
        )
    }

    /** Удалить навсегда и оставить «надгробия» для синхронизации. */
    fun purge(refs: Set<String>, ts: Long = now()): Db {
        if (refs.isEmpty()) return this
        val p = HashMap(purged); refs.forEach { p[it] = ts }
        return removeAllForever(refs).copy(purged = prunePurged(p))
    }

    /** Корзина/восстановление меняют время изменения — иначе синхронизация не перенесёт удаление. */
    fun setDeleted(ref: String, ts: Long): Db {
        val it = find(ref) ?: return this
        return upsert(it.copyCommon(deletedAt = ts, modified = now()))
    }

    fun withLinks(ref: String, f: (List<String>) -> List<String>): Db {
        val it = find(ref) ?: return this
        val nl = f(it.links)
        if (nl == it.links) return this
        return upsert(it.copyCommon(links = nl, modified = now()))
    }

    // ---------- Теги ----------

    /** Все теги: словарь + используемые в элементах; значение — число живых элементов. */
    fun allTags(): Map<String, Int> {
        val res = sortedMapOf<String, Int>(String.CASE_INSENSITIVE_ORDER)
        tagInfo.values.forEach { res[it.name] = 0 }
        all().filter { it.isAlive }.flatMap { it.tags }.forEach { t ->
            val name = tagInfo[tagKey(t)]?.name ?: t
            res[name] = (res[name] ?: 0) + 1
        }
        return res
    }

    fun tagColor(tag: String): Int = tagInfo[tagKey(tag)]?.color ?: -1

    fun withTagInfo(name: String, color: Int): Db =
        copy(tagInfo = tagInfo + (tagKey(name) to TagInfo(name.trim(), color)))

    /** Переименование (или слияние, если тег new уже существует) во всех модулях. */
    fun renameTag(old: String, new: String): Db {
        val ok = tagKey(old); val nk = tagKey(new)
        if (nk.isEmpty()) return this
        val ts = now()
        val d = upsertAll(all().filter { i -> i.tags.any { tagKey(it) == ok } }.map { i ->
            i.copyCommon(tags = i.tags.map { if (tagKey(it) == ok) new.trim() else it }.distinctBy { tagKey(it) }, modified = ts)
        })
        val color = tagInfo[nk]?.color ?: tagInfo[ok]?.color ?: -1
        return d.copy(tagInfo = d.tagInfo - ok + (nk to TagInfo(new.trim(), color)))
    }

    /** Удаление тега из словаря и из всех элементов. */
    fun deleteTag(tag: String): Db {
        val k = tagKey(tag)
        val ts = now()
        val d = upsertAll(all().filter { i -> i.tags.any { tagKey(it) == k } }.map { i -> i.copyCommon(tags = i.tags.filterNot { tagKey(it) == k }, modified = ts) })
        return d.copy(tagInfo = d.tagInfo - k)
    }

    /**
     * Объединение с другой базой: новые элементы добавляются, у совпадающих (тот же id)
     * остаётся более свежая версия. Возвращает новую базу и число добавленных/обновлённых.
     */
    fun mergeNewer(other: Db, ignorePurged: Boolean = false): Pair<Db, Int> {
        // «надгробия» обеих баз: свежее время удаления побеждает
        val p = HashMap(purged)
        if (!ignorePurged) other.purged.forEach { (r, t) -> if ((p[r] ?: 0L) < t) p[r] = t }
        val changes = ArrayList<Item>()
        for (o in other.all()) {
            val t = p[o.ref]
            if (t != null) {
                if (ignorePurged) p.remove(o.ref) else if (o.modified <= t) continue
            }
            val mine = find(o.ref)
            if (mine == null || o.modified > mine.modified) changes += o
        }
        var d = upsertAll(changes)
        var n = changes.size
        // удалённые навсегда на другом устройстве (если здесь их с тех пор не меняли)
        val gone = p.entries.filter { (r, t) -> d.find(r)?.let { it.modified <= t } == true }.map { it.key }.toSet()
        if (gone.isNotEmpty()) { d = d.removeAllForever(gone); n += gone.size }
        val tpl = d.templates + other.templates.filter { t -> d.templates.none { it.id == t.id } }
        // словарь тегов: объединение; свой цвет важнее, но «без цвета» уступает цвету с другого устройства
        val tags = HashMap(other.tagInfo)
        tagInfo.forEach { (k, v) -> val o = tags[k]; tags[k] = if (o == null || v.color >= 0 || o.color < 0) v else v.copy(color = o.color) }
        return d.copy(tagInfo = tags, templates = tpl, purged = prunePurged(p)) to n
    }

    /** Объединение без сравнения дат (элементы other заменяют свои). */
    fun merge(other: Db): Db = upsertAll(other.all()).copy(tagInfo = tagInfo + other.tagInfo)

    fun backlinks(ref: String): List<String> = all().filter { it.isAlive && ref in it.links }.map { it.ref }

    fun linkCount(): Int = all().sumOf { it.links.size }
}

/**
 * Цвет тега: -1 — без цвета; 0..99 — индекс палитры TagColors;
 * TAG_RGB or 0xRRGGBB — произвольный цвет (выбор на цветовом круге).
 */
data class TagInfo(val name: String, val color: Int = -1)

const val TAG_RGB = 0x01000000
fun isCustomTagColor(c: Int) = c >= TAG_RGB && c <= (TAG_RGB or 0xFFFFFF)

/** Надгробия хранятся не дольше 400 дней и не больше 50 000 штук. */
fun prunePurged(p: Map<String, Long>): Map<String, Long> {
    val minTs = now() - 400L * 24 * 3600 * 1000
    val alive = p.filterValues { it >= minTs }
    return if (alive.size <= 50_000) alive else alive.entries.sortedByDescending { it.value }.take(50_000).associate { it.key to it.value }
}

fun tagKey(t: String): String = t.trim().removePrefix("#").lowercase()

fun Item.hasTag(tag: String): Boolean = tags.any { tagKey(it) == tagKey(tag) }

/** Копия элемента с изменёнными общими полями (теги, связи, вложения, удаление). */
fun Item.copyCommon(
    tags: List<String> = this.tags,
    links: List<String> = this.links,
    deletedAt: Long = this.deletedAt,
    attachments: List<Attachment> = this.attachments,
    modified: Long = this.modified,
): Item = when (this) {
    is Event -> copy(tags = tags, links = links, deletedAt = deletedAt, attachments = attachments, modified = modified)
    is TaskItem -> copy(tags = tags, links = links, deletedAt = deletedAt, attachments = attachments, modified = modified)
    is NoteItem -> copy(tags = tags, links = links, deletedAt = deletedAt, attachments = attachments, modified = modified)
    is Contact -> copy(tags = tags, links = links, deletedAt = deletedAt, attachments = attachments, modified = modified)
    is PasswordEntry -> copy(tags = tags, links = links, deletedAt = deletedAt, attachments = attachments, modified = modified)
    is MindMap -> copy(tags = tags, links = links, deletedAt = deletedAt, attachments = attachments, modified = modified)
    else -> this
}

/** Копия с новым id (для дублирования и шаблонов). */
fun Item.copyWithId(id: String): Item = when (this) {
    is Event -> copy(id = id)
    is TaskItem -> copy(id = id)
    is NoteItem -> copy(id = id)
    is Contact -> copy(id = id)
    is PasswordEntry -> copy(id = id)
    is MindMap -> copy(id = id)
    else -> this
}

/**
 * Внешние связи: кроме элементов EPIM ("E:id", "T:id"…) элемент может ссылаться
 * на файл ("F:content://…") или веб-адрес ("U:https://…").
 */
object ExtLink {
    const val FILE = "F:"
    const val URL = "U:"
    fun isExternal(ref: String) = ref.startsWith(FILE) || ref.startsWith(URL)
    fun target(ref: String) = ref.substring(2)
}

private fun <T : Item> List<T>.mergedWith(xs: List<Item>?): List<T> {
    if (xs.isNullOrEmpty()) return this
    val m = LinkedHashMap<String, T>(size * 2 + xs.size * 2)
    forEach { m[it.id] = it }
    @Suppress("UNCHECKED_CAST")
    xs.forEach { m[it.id] = it as T }
    return ArrayList(m.values)
}

private fun <T : Item> List<T>.upsertBy(x: T): List<T> {
    val i = indexOfFirst { it.id == x.id }
    return if (i >= 0) toMutableList().also { it[i] = x } else this + x
}

fun parseTags(s: String): List<String> =
    s.split(',', ';').map { it.trim().removePrefix("#") }.filter { it.isNotEmpty() }.distinct()
