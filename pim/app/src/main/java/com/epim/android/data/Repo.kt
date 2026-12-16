package com.epim.android.data

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.epim.android.reminders.Reminders
import com.epim.android.widget.Widgets
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Единое хранилище данных — аналог файла базы EssentialPIM.
 *
 * Данные всех модулей лежат в одном файле базы SQLite «<имя>.epim» (см. [EpimDatabase]).
 * На устройстве может быть несколько баз (личная, рабочая…), открыта всегда одна.
 * В памяти держится снимок [Db] для интерфейса; изменения записываются в файл
 * пакетами (транзакция с разницей между снимками) через 300 мс после правки.
 */
object Repo {
    const val DEFAULT_NAME = "Моя база"
    private const val LEGACY_MAGIC = "EPIMENC1"

    private lateinit var app: Context
    val dbDir: File get() = File(app.filesDir, "databases").apply { mkdirs() }
    private val backupDir: File get() = File(app.filesDir, "backups").apply { mkdirs() }
    private val legacyFile: File get() = File(app.filesDir, "epim.db")

    val db = MutableStateFlow(Db())
    val locked = MutableStateFlow(false)
    val encrypted = MutableStateFlow(false)
    /** Имя открытой базы (имя файла без .epim). */
    val currentName = MutableStateFlow(DEFAULT_NAME)
    /** Счётчик операций с файлами — для обновления экрана «База данных». */
    val fileOps = MutableStateFlow(0)

    private var store: EpimDatabase? = null
    private var saved: Db? = null
    private var password: String = ""
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var saveJob: Job? = null
    private val lock = Any()

    val currentFile: File get() = fileOf(currentName.value)
    fun fileOf(name: String) = File(dbDir, name + EpimDatabase.EXT)

    fun init(ctx: Context) {
        app = ctx.applicationContext
        clearExportCache()
        migrateLegacyPlain()
        var name = Prefs.currentDb
        if (name.isBlank() || (!fileOf(name).exists() && !legacyEncryptedPending(name))) {
            name = listDatabases().firstOrNull() ?: DEFAULT_NAME.also { n ->
                if (!legacyEncryptedPending(n)) createFile(n, SampleData.create(), "")
            }
        }
        try {
            openByName(name)
        } catch (e: Exception) {
            // файл повреждён: откладываем его в сторону и начинаем с пустой базы
            val f = fileOf(name)
            f.renameTo(File(f.parentFile, f.name + ".broken-" + now()))
            createFile(name, Db(), "")
            openByName(name)
        }
    }

    // ---------------- Открытие / блокировка ----------------

    private fun openByName(name: String, pass: String? = null): Boolean {
        closeStore()
        currentName.value = name
        Prefs.currentDb = name
        val f = fileOf(name)
        val enc = EpimDatabase.isEncrypted(f) || legacyEncryptedPending(name)
        encrypted.value = enc
        fileOps.value++
        if (!enc) {
            val s = EpimDatabase.open(f, "", create = true)
            attach(s, "")
            return true
        }
        if (pass != null && runCatching { attach(EpimDatabase.open(f, pass, create = false), pass) }.isSuccess) return true
        db.value = Db(); locked.value = true
        Widgets.updateAll(app)
        return false
    }

    private fun attach(s: EpimDatabase, pass: String) {
        runCatching { s.purgeOrphanAttachments(pendingAttachments) }
        val d = s.load()
        synchronized(lock) { store = s; saved = d; password = pass }
        db.value = d
        locked.value = false
        afterOpen()
    }

    private fun closeStore() {
        saveJob?.cancel()
        synchronized(lock) {
            val s = store
            if (s != null && !locked.value) runCatching { s.applyDiff(saved, db.value) }
            s?.close()
            store = null; saved = null; password = ""
        }
    }

    val hasKey: Boolean get() = store != null && encrypted.value

    suspend fun unlock(pass: String): Boolean = withContext(Dispatchers.Default) {
        try {
            if (legacyEncryptedPending(currentName.value)) migrateLegacyEncrypted(pass)
            val s = EpimDatabase.open(currentFile, pass, create = false)
            withContext(Dispatchers.Main) { attach(s, pass) }
            true
        } catch (e: Exception) {
            false
        }
    }

    fun lock() {
        if (!hasKey) return
        closeStore()
        clearExportCache()
        db.value = Db()
        locked.value = true
        Widgets.updateAll(app)
    }

    private fun afterOpen() {
        scope.launch {
            val d = db.value
            synchronized(sideLock) { sideEffectsFor = d }
            Reminders.reschedule(app, d)
            Widgets.updateAll(app, force = true)
            autoBackupIfNeeded()
        }
    }

    // ---------------- Изменения ----------------

    fun update(f: (Db) -> Db) {
        db.value = f(db.value)
        scheduleSave()
    }

    /** Сохранить элемент с двусторонней синхронизацией перекрёстных ссылок. */
    fun save(item0: Item) = update { d ->
        var item = item0
        val old = d.find(item.ref)
        // повторяющаяся задача: при выполнении создаётся следующая, а выполненная остаётся в истории
        var next: TaskItem? = null
        if (item is TaskItem && item.done && item.recurrence != Recurrence.NONE && (old as? TaskItem)?.done != true) {
            next = nextOccurrence(item)
            item = item.copy(recurrence = Recurrence.NONE, recurUntil = 0L, recurInterval = 1, recurDays = 0, recurNth = 0)
        }
        // выполненный экземпляр остаётся без повторения, даже если редактор сохранит старое значение
        if (item is TaskItem && item.done && old is TaskItem && old.done && old.recurrence == Recurrence.NONE && item.recurrence != Recurrence.NONE) {
            item = item.copy(recurrence = Recurrence.NONE, recurUntil = 0L)
        }
        val oldLinks = old?.links ?: emptyList()
        var nd = d.upsert(item)
        (item.links - oldLinks.toSet()).forEach { r -> nd = nd.withLinks(r) { if (item.ref in it) it else it + item.ref } }
        (oldLinks - item.links.toSet()).forEach { r -> nd = nd.withLinks(r) { it - item.ref } }
        // новые теги попадают в словарь
        item.tags.filter { tagKey(it) !in nd.tagInfo }.forEach { nd = nd.withTagInfo(it, -1) }
        next?.let { n -> nd = nd.upsert(n) }
        nd
    }

    /** Следующий экземпляр повторяющейся задачи (null — повторения закончились). */
    fun nextOccurrence(t: TaskItem): TaskItem? {
        val anchor = if (t.due > 0) t.due else if (t.start > 0) t.start else Fmt.today()
        val nextAnchor = Recur.next(anchor, t.recurSpec, anchor) ?: return null
        val delta = nextAnchor - anchor
        fun shift(ms: Long): Long = if (ms == 0L) 0L else ms + delta
        return t.copy(
            id = newId(), status = TaskStatus.NOT_STARTED, percent = 0, completedAt = 0L,
            start = shift(t.start), due = if (t.due > 0) nextAnchor else if (t.start == 0L) nextAnchor else 0L,
            reminderAt = shift(t.reminderAt).takeIf { it > now() } ?: 0L,
            links = emptyList(), attachments = cloneAttachments(t.attachments), created = now(), modified = now(),
        )
    }

    /** Связать два элемента в обе стороны. */
    fun link(a: String, b: String) = update { d ->
        d.withLinks(a) { if (b in it) it else it + b }.withLinks(b) { if (a in it) it else it + a }
    }

    fun delete(ref: String) = update { d ->
        var nd = d.setDeleted(ref, now())
        // подзадачи / вложенные заметки удаляются вместе с родителем
        val id = ref.substringAfter(':')
        if (ref.startsWith("T:")) descendants(d.tasks.map { it.id to it.parentId }, id).forEach { nd = nd.setDeleted("T:$it", now()) }
        if (ref.startsWith("N:")) descendants(d.notes.map { it.id to it.parentId }, id).forEach { nd = nd.setDeleted("N:$it", now()) }
        nd
    }

    fun restore(ref: String) = update { it.setDeleted(ref, 0L) }

    /**
     * Пакетное удаление в корзину (режим выбора): один проход по спискам вместо копии на каждый элемент.
     * Подзадачи и вложенные заметки удаляются вместе с родителями. Возвращает фактически удалённые ссылки
     * (для отмены).
     */
    fun deleteMany(refs: Collection<String>): Set<String> {
        var done: Set<String> = emptySet()
        update { d ->
            val all = LinkedHashSet(refs)
            val taskRoots = refs.filter { it.startsWith("T:") }.map { it.substringAfter(':') }
            val noteRoots = refs.filter { it.startsWith("N:") }.map { it.substringAfter(':') }
            if (taskRoots.isNotEmpty()) descendantsOf(d.tasks.map { it.id to it.parentId }, taskRoots).forEach { all += "T:$it" }
            if (noteRoots.isNotEmpty()) descendantsOf(d.notes.map { it.id to it.parentId }, noteRoots).forEach { all += "N:$it" }
            val ts = now()
            val changed = all.mapNotNull { d.find(it) }.filter { it.deletedAt == 0L }.map { it.copyCommon(deletedAt = ts, modified = ts) }
            done = changed.mapTo(LinkedHashSet()) { it.ref }
            d.upsertAll(changed)
        }
        return done
    }

    /** Пакетное восстановление из корзины. */
    fun restoreMany(refs: Collection<String>) = update { d ->
        val ts = now()
        d.upsertAll(refs.mapNotNull { d.find(it) }.filter { it.deletedAt != 0L }.map { it.copyCommon(deletedAt = 0L, modified = ts) })
    }

    /** Пакетное окончательное удаление (из корзины). */
    fun deleteForeverMany(refs: Collection<String>) = update { d ->
        val set = refs.toSet()
        purgeLinks(d.purge(set), set)
    }
    fun deleteForever(ref: String) = update { d -> purgeLinks(d.purge(setOf(ref)), setOf(ref)) }
    fun emptyTrash() = update { d ->
        val refs = d.all().filter { it.deletedAt != 0L }.map { it.ref }.toSet()
        purgeLinks(d.purge(refs), refs)
    }

    /** Убрать ссылки на окончательно удалённые элементы. */
    private fun purgeLinks(d: Db, refs: Set<String>): Db {
        if (refs.isEmpty()) return d
        val ts = now()
        return d.upsertAll(d.all().filter { i -> i.links.any { it in refs } }.map { i -> i.copyCommon(links = i.links.filterNot { it in refs }, modified = ts) })
    }

    // ---------- Шаблоны и категории ----------
    fun saveTemplate(item: Item, name: String) = update { d ->
        // пароль в шаблон не сохраняется
        val base = if (item is PasswordEntry) item.copy(password = "") else item
        val o = JsonCodec.encodeItem(base.copyCommon(links = emptyList(), attachments = emptyList(), deletedAt = 0L))
        d.copy(templates = d.templates.filterNot { it.type == item.type && it.name.equals(name.trim(), true) } +
            Template(type = item.type, name = name.trim(), data = o.toString()))
    }

    fun deleteTemplate(id: String) = update { d -> d.copy(templates = d.templates.filterNot { it.id == id }) }

    /** Новый (ещё не сохранённый) элемент по шаблону. */
    fun fromTemplate(t: Template): Item {
        val item = JsonCodec.decodeItem(t.type, org.json.JSONObject(t.data)).copyWithId(newId())
        val ts = now()
        return when (item) {
            is TaskItem -> item.copy(created = ts, modified = ts, status = TaskStatus.NOT_STARTED, percent = 0, completedAt = 0L)
            is NoteItem -> item.copy(created = ts, modified = ts)
            is Event -> {
                // время события переносится на ближайший час, длительность сохраняется
                val dur = (item.end - item.start).coerceAtLeast(0L)
                val start = if (item.allDay) Fmt.today() else (ts / Fmt.HOUR + 1) * Fmt.HOUR
                item.copy(start = start, end = start + dur, modified = ts)
            }
            is Contact -> item.copy(modified = ts)
            is PasswordEntry -> item.copy(modified = ts)
            is MindMap -> item.copy(created = ts, modified = ts)
            else -> item
        }
    }

    fun setCategories(names: List<String>) = update { d -> d.copy(categories = names.mapIndexed { i, n -> n.trim().ifEmpty { DefaultCategories[i] } }) }

    // ---------- Вложения ----------
    const val MAX_ATTACHMENT = 100L * 1024 * 1024
    /**
     * Предел длины одного текстового поля (символов). Строка таблицы читается через CursorWindow
     * SQLCipher (8 МБ): 1 млн символов — не больше 3–4 МБ в UTF-8, база всегда откроется.
     */
    const val MAX_TEXT_CHARS = 1_000_000
    /** Запас свободного места, который оставляем при импорте/объединении баз. */
    private const val FREE_SPACE_RESERVE = 64L * 1024 * 1024

    /** Скопировать поток во временный файл, не заполняя память устройства до конца. */
    private fun copyToTemp(uri: Uri, tmp: File) {
        val limit = (tmp.parentFile ?: app.cacheDir).usableSpace - FREE_SPACE_RESERVE
        if (limit <= 0) throw IllegalStateException("Недостаточно места на устройстве")
        val inp = app.contentResolver.openInputStream(uri) ?: throw IllegalStateException("Не удалось прочитать файл")
        try {
            inp.use { i ->
                tmp.outputStream().use { o ->
                    val buf = ByteArray(256 * 1024)
                    var total = 0L
                    while (true) {
                        val n = i.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > limit) throw IllegalStateException("Недостаточно места на устройстве для файла")
                        o.write(buf, 0, n)
                    }
                }
            }
        } catch (e: Throwable) {
            EpimDatabase.deleteFiles(tmp)
            throw e
        }
    }
    /** Вложения, добавленные в ещё не сохранённые элементы, — не удалять при очистке. */
    private val pendingAttachments: MutableSet<String> = java.util.Collections.synchronizedSet(HashSet())
    private val exportDir: File get() = File(app.cacheDir, "export").apply { mkdirs() }

    /** Временные файлы для открытия/отправки вложений удаляются при блокировке и запуске. */
    fun clearExportCache() { runCatching { File(app.cacheDir, "export").deleteRecursively() } }

    private fun mimeOf(name: String, given: String?): String =
        given?.takeIf { it.isNotBlank() && it != "application/octet-stream" }
            ?: android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
            ?: "application/octet-stream"

    /** Скопировать файл в базу. Выполнять не в главном потоке. */
    fun addAttachment(uri: Uri, nameHint: String? = null): Attachment {
        val name = (nameHint ?: displayName(uri) ?: uri.lastPathSegment ?: "файл").substringAfterLast('/').ifBlank { "файл" }
        val mime = mimeOf(name, runCatching { app.contentResolver.getType(uri) }.getOrNull())
        val a = Attachment(name = name, mime = mime)
        val size = app.contentResolver.openInputStream(uri)?.use { inp ->
            synchronized(lock) { (store ?: throw IllegalStateException("База закрыта")).writeAttachment(a.id, inp, MAX_ATTACHMENT) }
        } ?: throw IllegalStateException("Не удалось прочитать файл")
        pendingAttachments += a.id
        return a.copy(size = size)
    }

    fun addAttachment(name: String, mime: String, bytes: ByteArray): Attachment {
        val a = Attachment(name = name, mime = mimeOf(name, mime), size = bytes.size.toLong())
        synchronized(lock) { (store ?: throw IllegalStateException("База закрыта")).writeAttachment(a.id, bytes.inputStream(), MAX_ATTACHMENT) }
        pendingAttachments += a.id
        return a
    }

    /** Копии вложений с новыми id (для дублирования элементов). Копируется внутри SQLite — без загрузки файла в память. */
    fun cloneAttachments(list: List<Attachment>): List<Attachment> = list.mapNotNull { a ->
        runCatching {
            val c = Attachment(name = a.name, mime = a.mime, size = a.size, created = a.created)
            val ok = synchronized(lock) { store?.copyAttachment(a.id, c.id) ?: false }
            if (!ok) null else { pendingAttachments += c.id; c }
        }.getOrNull()
    }

    /** Выгрузить вложение во временный файл (для просмотра, отправки). Выполнять не в главном потоке. */
    fun attachmentFile(a: Attachment): File {
        val safe = a.name.replace(Regex("[/\\\\:*?\"<>|]"), "_").ifBlank { "файл" }
        val f = File(File(exportDir, a.id + "-" + a.created + "-" + a.size).apply { mkdirs() }, safe)
        if (f.exists() && f.length() == a.size) return f
        val ok = f.outputStream().use { out -> synchronized(lock) { store?.readAttachment(a.id, out) ?: false } }
        if (!ok) { f.delete(); throw IllegalStateException("Содержимое вложения не найдено") }
        return f
    }

    fun saveAttachmentTo(a: Attachment, uri: Uri) {
        app.contentResolver.openOutputStream(uri, "wt")?.use { out ->
            synchronized(lock) { store?.readAttachment(a.id, out) }
        } ?: throw IllegalStateException("Не удалось записать файл")
    }

    /**
     * Заменить файл новой версией; прежнее содержимое уходит в историю (хранится до 20 версий).
     * id текущего файла не меняется — ссылки на него (например, картинки в заметках) продолжают работать.
     */
    fun addVersion(cur: Attachment, uri: Uri): Attachment {
        val fresh = addAttachment(uri) // временно под новым id
        val oldId = newId()
        synchronized(lock) {
            val st = store ?: throw IllegalStateException("База закрыта")
            st.rekeyAttachment(cur.id, oldId)
            st.rekeyAttachment(fresh.id, cur.id)
        }
        pendingAttachments += oldId
        val hist = (listOf(cur.copy(id = oldId, versions = emptyList())) + cur.versions).take(20)
        return fresh.copy(id = cur.id, versions = hist)
    }

    /** Сделать одну из прежних версий текущей (текущее содержимое уходит в историю). id текущего файла сохраняется. */
    fun restoreVersion(cur: Attachment, v: Attachment): Attachment {
        val tmp = newId()
        val oldId = newId()
        synchronized(lock) {
            val st = store ?: throw IllegalStateException("База закрыта")
            st.rekeyAttachment(cur.id, tmp)
            st.rekeyAttachment(v.id, cur.id)
            st.rekeyAttachment(tmp, oldId)
        }
        pendingAttachments += oldId
        return v.copy(id = cur.id, created = now(), versions = listOf(cur.copy(id = oldId, versions = emptyList())) + cur.versions.filterNot { it.id == v.id })
    }

    fun dropVersion(cur: Attachment, v: Attachment): Attachment = cur.copy(versions = cur.versions.filterNot { it.id == v.id })

    fun attachmentBytes(): Long = synchronized(lock) { runCatching { store?.attachmentBytes() ?: 0L }.getOrDefault(0L) }

    // ---------- Теги ----------
    fun setTagColor(tag: String, color: Int) = update { it.withTagInfo(it.tagInfo[tagKey(tag)]?.name ?: tag, color) }
    fun createTag(tag: String, color: Int) = update { it.withTagInfo(tag.trim().removePrefix("#"), color) }
    fun renameTag(old: String, new: String) = update { it.renameTag(old, new.trim().removePrefix("#")) }
    fun deleteTag(tag: String) = update { it.deleteTag(tag) }

    /** Потомки сразу нескольких корней за один проход. */
    fun descendantsOf(pairs: List<Pair<String, String>>, roots: Collection<String>): Set<String> {
        val children = HashMap<String, MutableList<String>>()
        pairs.forEach { (child, parent) -> children.getOrPut(parent) { ArrayList() }.add(child) }
        val res = HashSet<String>()
        val stack = ArrayDeque(roots)
        while (stack.isNotEmpty()) {
            val cur = stack.removeLast()
            children[cur]?.forEach { c -> if (res.add(c)) stack.addLast(c) }
        }
        return res
    }

    fun descendants(pairs: List<Pair<String, String>>, id: String): Set<String> {
        // индекс «родитель → дети»: O(n) вместо O(n²) на больших деревьях заметок/задач
        val children = HashMap<String, MutableList<String>>()
        pairs.forEach { (child, parent) -> children.getOrPut(parent) { ArrayList() }.add(child) }
        val res = HashSet<String>()
        val stack = ArrayDeque(listOf(id))
        while (stack.isNotEmpty()) {
            val cur = stack.removeLast()
            children[cur]?.forEach { c -> if (res.add(c)) stack.addLast(c) }
        }
        return res
    }

    /** Снимок, для которого последний раз обновлялись напоминания и виджеты. */
    @Volatile private var sideEffectsFor: Db? = null

    private val sideLock = Any()

    /**
     * Напоминания и виджеты пересчитываются, только если изменились нужные им разделы.
     * Виджеты, пока приложение на экране, обновляются отложенно и один раз ([Widgets.requestUpdateAll]).
     */
    private fun sideEffects(d: Db) {
        val prev: Db? = synchronized(sideLock) {
            val p = sideEffectsFor
            if (p === d) return
            sideEffectsFor = d
            p
        }
        val calChanged = prev == null || prev.events !== d.events || prev.tasks !== d.tasks
        if (calChanged) Reminders.reschedule(app, d)
        if (calChanged || prev?.notes !== d.notes || prev?.mindmaps !== d.mindmaps || prev?.tagInfo !== d.tagInfo) Widgets.requestUpdateAll(app)
    }

    private fun scheduleSave() {
        saveJob?.cancel()
        saveJob = scope.launch {
            delay(300)
            val d = db.value
            write(d)
            sideEffects(d)
        }
    }

    fun saveNow() {
        if (locked.value) return
        saveJob?.cancel()
        val d = db.value
        write(d)
        // раньше отменённое отложенное сохранение уносило с собой и обновление напоминаний/виджетов
        scope.launch { sideEffects(d) }
    }

    private fun write(d: Db) = synchronized(lock) {
        val s = store ?: return
        if (saved === d) return
        s.applyDiff(saved, d)
        saved = d
    }

    fun replaceAll(newDb: Db) { db.value = newDb; scheduleSave() }

    /** Установить/сменить (pass != null) или снять (pass == null) мастер-пароль. */
    suspend fun setMasterPassword(pass: String?) = withContext(Dispatchers.IO) {
        saveJob?.cancel()
        synchronized(lock) {
            val s = store ?: return@withContext
            write(db.value)
            s.rekey(pass ?: "")
            password = pass ?: ""
        }
        encrypted.value = !pass.isNullOrEmpty()
        fileOps.value++
        Widgets.updateAll(app)
    }

    /** Полный сброс текущей базы (если мастер-пароль забыт). */
    fun wipe() {
        closeStore()
        EpimDatabase.deleteFiles(currentFile)
        if (legacyEncryptedPending(currentName.value)) legacyFile.delete()
        createFile(currentName.value, Db(), "")
        openByName(currentName.value)
    }

    // ---------------- Файлы баз данных ----------------

    fun listDatabases(): List<String> =
        (dbDir.listFiles()?.toList() ?: emptyList())
            .filter { it.isFile && it.name.endsWith(EpimDatabase.EXT) }
            .map { it.name.removeSuffix(EpimDatabase.EXT) }
            .sortedWith(String.CASE_INSENSITIVE_ORDER)

    fun isEncryptedDb(name: String) = EpimDatabase.isEncrypted(fileOf(name))

    /** Проверка имени файла базы; null — имя допустимо. */
    fun nameError(name: String, except: String? = null): String? {
        val n = name.trim()
        return when {
            n.isEmpty() -> "Введите имя"
            n.any { it in "/\\:*?\"<>|" } || n.startsWith(".") -> "Недопустимые символы"
            n.length > 60 -> "Слишком длинное имя"
            !n.equals(except, true) && listDatabases().any { it.equals(n, true) } -> "База с таким именем уже есть"
            else -> null
        }
    }

    private fun createFile(name: String, data: Db, pass: String) {
        val s = EpimDatabase.open(fileOf(name), pass, create = true)
        try { s.applyDiff(null, data); s.setMeta("name", name) } finally { s.close() }
    }

    /** Создать новую базу и открыть её. */
    fun createDatabase(name: String, withSamples: Boolean, pass: String?) {
        val n = name.trim()
        createFile(n, if (withSamples) SampleData.create() else Db(), pass ?: "")
        openByName(n, pass)
    }

    /** Открыть другую базу. Для зашифрованной без пароля — экран блокировки. */
    fun switchTo(name: String, pass: String? = null): Boolean {
        if (name == currentName.value && !locked.value) return true
        return openByName(name, pass)
    }

    fun renameDatabase(old: String, new: String) {
        val n = new.trim()
        val isCurrent = old == currentName.value
        val pass = password
        val wasLocked = locked.value
        if (isCurrent) closeStore()
        File(fileOf(old).path + "-journal").delete()
        if (!fileOf(old).renameTo(fileOf(n))) throw IllegalStateException("Не удалось переименовать файл")
        backups().filter { it.name.startsWith("$old~") }.forEach { it.renameTo(File(it.parentFile, n + it.name.removePrefix(old))) }
        if (isCurrent) openByName(n, if (wasLocked) null else pass) else fileOps.value++
    }

    fun deleteDatabase(name: String) {
        require(name != currentName.value) { "Нельзя удалить открытую базу" }
        EpimDatabase.deleteFiles(fileOf(name))
        fileOps.value++
    }

    fun displayName(uri: Uri): String? = runCatching {
        app.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        }
    }.getOrNull()

    /**
     * Скопировать внешний файл базы (.epim) в хранилище приложения.
     * Возвращает имя новой базы. Незашифрованный файл проверяется сразу,
     * зашифрованный — при вводе пароля.
     */
    fun importDatabase(uri: Uri): String {
        val tmp = File(app.cacheDir, "import.epim")
        EpimDatabase.deleteFiles(tmp)
        copyToTemp(uri, tmp)
        try {
            if (EpimDatabase.isPlainSqlite(tmp)) {
                EpimDatabase.open(tmp, "", create = false).close()
            } else if (tmp.length() < 1024 || tmp.length() % 512 != 0L) {
                throw NotEpimFileException()
            }
        } catch (e: Throwable) {
            EpimDatabase.deleteFiles(tmp)
            throw e
        }
        var base = (displayName(uri) ?: "Импорт").substringBeforeLast('.').replace(Regex("[/\\\\:*?\"<>|]"), "_").trim().ifEmpty { "Импорт" }.take(50)
        val names = listDatabases().map { it.lowercase() }.toSet()
        if (base.lowercase() in names) {
            var i = 2
            while ("$base ($i)".lowercase() in names) i++
            base = "$base ($i)"
        }
        File(tmp.path + "-journal").delete()
        tmp.copyTo(fileOf(base), overwrite = false)
        tmp.delete()
        fileOps.value++
        return base
    }

    /** Сохранить копию открытой базы во внешний файл (файл остаётся зашифрованным, если задан пароль). */
    fun exportDatabase(uri: Uri) {
        saveNow()
        synchronized(lock) {
            app.contentResolver.openOutputStream(uri, "wt")?.use { out -> currentFile.inputStream().use { it.copyTo(out) } }
                ?: throw IllegalStateException("Не удалось записать файл")
        }
    }

    /** Копия файла открытой базы во временной папке — для отправки на другое устройство. */
    fun shareableCopy(): File {
        saveNow()
        val f = File(exportDir, currentName.value + EpimDatabase.EXT)
        synchronized(lock) { currentFile.copyTo(f, overwrite = true) }
        return f
    }

    /**
     * Объединить открытую базу с файлом с другого устройства: новые элементы добавляются,
     * совпадающие обновляются, если в файле версия свежее. Вложения копируются.
     * Возвращает число добавленных/обновлённых элементов. Неверный пароль — исключение.
     */
    suspend fun mergeFromFile(uri: Uri, pass: String): Int = withContext(Dispatchers.IO) {
        val tmp = File(app.cacheDir, "merge.epim")
        EpimDatabase.deleteFiles(tmp)
        copyToTemp(uri, tmp)
        try {
            mergeLocal(tmp, pass)
        } finally {
            EpimDatabase.deleteFiles(tmp)
        }
    }

    private suspend fun mergeLocal(f: File, pass: String): Int {
        val other = EpimDatabase.open(f, pass, create = false)
        val (od, isArchive) = try { other.load() to (other.meta("name")?.endsWith(" — архив") == true) } finally { other.close() }
        saveNow()
        synchronized(lock) { store?.copyAttachmentsFrom(f, pass) }
        var n = 0
        withContext(Dispatchers.Main) {
            update { d ->
                // из архивной базы элементы возвращаются, даже если здесь они были перенесены в архив
                val (m, cnt) = d.mergeNewer(od, ignorePurged = isArchive)
                n = cnt
                val before = d.all().mapTo(HashSet()) { it.ref }
                m.all().forEach { before.remove(it.ref) }
                purgeLinks(m, before)
            }
        }
        saveNow()
        return n
    }

    /** Объединить базу, полученную по Wi-Fi: зашифрованная должна иметь тот же мастер-пароль. */
    suspend fun mergeReceived(f: File): Int = withContext(Dispatchers.IO) {
        val plain = EpimDatabase.isPlainSqlite(f)
        val pass = if (plain) "" else synchronized(lock) { password }
        try {
            mergeLocal(f, pass)
        } catch (e: NotEpimFileException) {
            throw e
        } catch (e: Exception) {
            if (!plain) throw IllegalStateException("Базы защищены разными мастер-паролями. Установите одинаковый пароль на обоих телефонах.")
            throw e
        }
    }

    /** Имя архивной базы для открытой базы. */
    fun archiveName(): String = currentName.value + " — архив"

    /**
     * Архиватор (как EPIM Archiver): события, закончившиеся до [before], и задачи, выполненные до [before],
     * переносятся в базу «<имя> — архив» (создаётся с тем же паролем) и удаляются из текущей.
     * Возвращает число перенесённых элементов.
     */
    suspend fun archiveOld(before: Long, events: Boolean, tasks: Boolean, trash: Boolean): Int = withContext(Dispatchers.IO) {
        val d = db.value
        val evs = if (!events) emptyList() else d.events.filter { e ->
            e.isAlive && if (e.recurrence == Recurrence.NONE) maxOf(e.end, e.start) < before else e.recurUntil in 1 until before
        }
        val doneOld = if (!tasks) emptySet() else d.tasks.filter { it.isAlive && it.done && it.completedAt in 1 until before }.map { it.id }.toSet()
        // задача архивируется только вместе со всеми подзадачами (и если все они выполнены давно)
        val tks = d.tasks.filter { t -> t.id in doneOld && descendants(d.tasks.map { it.id to it.parentId }, t.id).all { it in doneOld } }
        val trashed = if (!trash) emptyList() else d.all().filter { !it.isAlive }
        val items: List<Item> = (evs + tks + trashed).distinctBy { it.ref }
        if (items.isEmpty()) return@withContext 0
        saveNow()
        val pass = synchronized(lock) { password }
        val target = fileOf(archiveName())
        val arch = EpimDatabase.open(target, pass, create = true)
        try {
            if (arch.meta("name") == null) arch.setMeta("name", archiveName())
            val ad = arch.load()
            var nd = ad
            items.forEach { nd = nd.upsert(it) }
            nd = nd.copy(tagInfo = d.tagInfo + nd.tagInfo)
            arch.applyDiff(ad, nd)
            arch.copyAttachmentsFrom(currentFile, pass, items.flatMap { i -> i.attachments.flatMap { it.allIds } })
        } finally {
            arch.close()
        }
        val refs = items.map { it.ref }.toSet()
        withContext(Dispatchers.Main) {
            update { cur -> purgeLinks(cur.purge(refs), refs) }
        }
        saveNow()
        fileOps.value++
        items.size
    }

    suspend fun compact(): Long = withContext(Dispatchers.IO) {
        saveNow()
        val before = currentFile.length()
        synchronized(lock) { store?.purgeOrphanAttachments(db.value.all().flatMap { i -> i.attachments.flatMap { it.allIds } }.toSet() + pendingAttachments); store?.vacuum() }
        fileOps.value++
        before - currentFile.length()
    }

    suspend fun integrityCheck(): String = withContext(Dispatchers.IO) {
        saveNow()
        synchronized(lock) { store?.integrityCheck() ?: "база закрыта" }
    }

    suspend fun fileInfo(): EpimDatabase.Info? = withContext(Dispatchers.IO) {
        saveNow()
        synchronized(lock) { runCatching { store?.info() }.getOrNull() }
    }

    // ---------------- Резервные копии ----------------
    // Имя копии: «<база>~yyyyMMdd-HHmmss.epim» — точная копия файла (с тем же шифрованием).

    private fun autoBackupIfNeeded() {
        if (!Prefs.autoBackup) return
        if (now() - Prefs.lastBackup < Fmt.DAY) return
        runCatching { backupNow() }
    }

    fun backupNow(): File? {
        if (locked.value) return null
        saveNow()
        return synchronized(lock) {
            if (!currentFile.exists()) return null
            val stamp = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())
            val f = File(backupDir, "${currentName.value}~$stamp${EpimDatabase.EXT}")
            currentFile.copyTo(f, overwrite = true)
            Prefs.lastBackup = now()
            backups().filter { it.name.startsWith(currentName.value + "~") }.drop(10).forEach { it.delete() }
            fileOps.value++
            f
        }
    }

    fun backups(): List<File> = (backupDir.listFiles()?.toList() ?: emptyList())
        .filter { it.name.endsWith(EpimDatabase.EXT) }.sortedByDescending { it.lastModified() }

    fun backupDbName(f: File) = f.name.substringBefore('~')

    /** Восстановить текущую базу из копии. Возвращает true, если нужен пароль копии. */
    fun restoreBackup(f: File): Boolean {
        val pass = password
        closeStore()
        File(currentFile.path + "-journal").delete()
        f.copyTo(currentFile, overwrite = true)
        val ok = openByName(currentName.value, pass)
        return !ok
    }

    // ---------------- Перенос со старого формата (JSON-файл epim.db, версия 1.0) ----------------

    private fun isLegacyEncrypted(): Boolean = legacyFile.exists() && legacyFile.inputStream().use {
        val b = ByteArray(8); it.read(b) == 8 && String(b, Charsets.US_ASCII) == LEGACY_MAGIC
    }

    private fun legacyEncryptedPending(name: String) = name == DEFAULT_NAME && !fileOf(name).exists() && isLegacyEncrypted()

    private fun migrateLegacyPlain() {
        if (!legacyFile.exists() || isLegacyEncrypted() || fileOf(DEFAULT_NAME).exists()) return
        val d = runCatching { JsonCodec.decode(legacyFile.readText()) }.getOrNull() ?: return
        createFile(DEFAULT_NAME, d, "")
        legacyFile.renameTo(File(app.filesDir, "epim.db.migrated"))
        Prefs.currentDb = DEFAULT_NAME
    }

    private fun migrateLegacyEncrypted(pass: String) {
        val bytes = legacyFile.readBytes()
        val k = Crypto.deriveKey(pass.toCharArray(), bytes.copyOfRange(8, 24))
        val d = JsonCodec.decode(String(Crypto.decrypt(bytes.copyOfRange(24, bytes.size), k), Charsets.UTF_8))
        createFile(DEFAULT_NAME, d, pass)
        legacyFile.renameTo(File(app.filesDir, "epim.db.migrated"))
    }
}
