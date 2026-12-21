package io.github.reslex.pim.data

/**
 * Применение импортированных данных к базе без дубликатов.
 *
 * Контакты сопоставляются по телефону (последние 10 цифр), e-mail или id (UID vCard);
 * совпавшие дополняются недостающими полями. События и задачи с тем же id (UID iCalendar)
 * обновляются, точные копии пропускаются. Повторный импорт того же файла ничего не дублирует.
 */
object ImportMerge {
    data class Result(val db: Db, val added: Int, val updated: Int, val skipped: Int) {
        fun summary(what: String): String = buildString {
            append("$what: добавлено $added")
            if (updated > 0) append(", обновлено $updated")
            if (skipped > 0) append(", уже были $skipped")
        }
    }

    private fun phoneKey(v: String): String? = v.filter { it.isDigit() }.takeLast(10).takeIf { it.length >= 6 }

    private fun keysOf(c: Contact): List<String> {
        val k = ArrayList<String>()
        c.phones.forEach { p -> phoneKey(p.value)?.let { k += "p:$it" } }
        c.emails.forEach { e -> e.value.trim().lowercase().takeIf { it.contains('@') }?.let { k += "e:$it" } }
        // без телефонов и почты — по полному имени (только из двух и более слов, чтобы не склеить «Иванов» с «Ивановым»)
        if (k.isEmpty()) c.fullName.trim().lowercase().takeIf { it.contains(' ') }?.let { k += "n:$it|${c.company.lowercase()}" }
        return k
    }

    private fun fx(s: String) = Encodings.repairMojibake(s)
    private fun fx(l: List<LV>) = l.map { LV(fx(it.label), fx(it.value)) }

    /** Контакт с исправленными «кракозябрами» (UTF-8, прочитанный как Windows-1251); без изменений — тот же объект. */
    fun repairContact(c: Contact): Contact {
        val r = c.copy(
            firstName = fx(c.firstName), middleName = fx(c.middleName), lastName = fx(c.lastName), company = fx(c.company),
            jobTitle = fx(c.jobTitle), phones = fx(c.phones), emails = fx(c.emails), address = fx(c.address),
            group = fx(c.group), notes = fx(c.notes), custom = fx(c.custom),
        )
        return if (r == c) c else r.copy(modified = now())
    }

    fun repairEvent(e: Event): Event {
        val r = e.copy(title = fx(e.title), location = fx(e.location), description = fx(e.description))
        return if (r == e) e else r.copy(modified = now())
    }

    fun repairTask(t: TaskItem): TaskItem {
        val r = t.copy(title = fx(t.title), notes = fx(t.notes))
        return if (r == t) t else r.copy(modified = now())
    }

    /** Исправить «кракозябры» во всей базе (контакты, события, задачи). Возвращает базу и число исправленных элементов. */
    fun repairDb(d: Db): Pair<Db, Int> {
        var n = 0
        val cs = d.contacts.map { c -> repairContact(c).also { if (it !== c) n++ } }
        val es = d.events.map { e -> repairEvent(e).also { if (it !== e) n++ } }
        val ts = d.tasks.map { t -> repairTask(t).also { if (it !== t) n++ } }
        return (if (n == 0) d else d.copy(contacts = cs, events = es, tasks = ts)) to n
    }

    /** Дополнить контакт old данными new (ничего не стирается; ранее испорченная кодировка исправляется). */
    fun mergeContact(old0: Contact, new: Contact): Contact {
        val old = repairContact(old0)
        val phones = old.phones + new.phones.filter { n -> old.phones.none { phoneKey(it.value) != null && phoneKey(it.value) == phoneKey(n.value) || it.value == n.value } }
        val emails = old.emails + new.emails.filter { n -> old.emails.none { it.value.equals(n.value, true) } }
        val custom = old.custom + new.custom.filter { n -> old.custom.none { it.label.equals(n.label, true) && it.value == n.value } }
        val notes = when {
            new.notes.isBlank() || old.notes.contains(new.notes.trim()) -> old.notes
            old.notes.isBlank() -> new.notes
            else -> old.notes + "\n" + new.notes
        }
        val m = old.copy(
            firstName = old.firstName.ifBlank { new.firstName }, middleName = old.middleName.ifBlank { new.middleName },
            lastName = old.lastName.ifBlank { new.lastName }, company = old.company.ifBlank { new.company },
            jobTitle = old.jobTitle.ifBlank { new.jobTitle }, phones = phones, emails = emails,
            address = old.address.ifBlank { new.address }, website = old.website.ifBlank { new.website },
            birthday = if (old.birthday > 0) old.birthday else new.birthday, notes = notes, custom = custom,
            favorite = old.favorite || new.favorite,
            tags = (old.tags + new.tags).distinctBy { tagKey(it) },
        )
        return if (m == old0) old0 else m.copy(modified = now())
    }

    fun contacts(d: Db, incoming: List<Contact>): Result {
        val index = HashMap<String, String>() // ключ → id контакта
        val byId = LinkedHashMap<String, Contact>()
        d.contacts.forEach { c -> byId[c.id] = c; if (c.isAlive) keysOf(c).forEach { index.putIfAbsent(it, c.id) } }
        val origIds = byId.keys.toHashSet()
        var added = 0; var updated = 0; var skipped = 0
        val touched = HashSet<String>()
        for (n in incoming) {
            val matchId = byId[n.id]?.takeIf { it.isAlive }?.id ?: keysOf(n).firstNotNullOfOrNull { index[it] }
            if (matchId == null) {
                val nc = if (byId.containsKey(n.id)) n.copy(id = newId()) else n
                byId[nc.id] = nc; keysOf(nc).forEach { index.putIfAbsent(it, nc.id) }; added++
            } else {
                val old = byId.getValue(matchId)
                val m = mergeContact(old, n)
                if (m !== old) {
                    byId[matchId] = m; keysOf(m).forEach { index.putIfAbsent(it, matchId) }
                    if (matchId in origIds && touched.add(matchId)) updated++
                } else if (matchId in origIds && matchId !in touched) skipped++
            }
        }
        return Result(d.copy(contacts = ArrayList(byId.values)), added, updated, skipped)
    }

    private fun evKey(e: Event) = "${e.title.trim().lowercase()}|${e.start}|${e.end}|${e.allDay}"

    /** События и задачи из iCalendar: тот же UID обновляет элемент, точная копия пропускается. */
    fun calendar(d: Db, events: List<Event>, tasks: List<TaskItem>): Result {
        var added = 0; var updated = 0; var skipped = 0
        val changes = ArrayList<Item>()
        val evKeys = d.events.filter { it.isAlive }.mapTo(HashSet()) { evKey(it) }
        for (e in events) {
            val old = d.find("E:${e.id}") as? Event
            when {
                old != null -> {
                    val n = e.copy(links = old.links, attachments = old.attachments, tags = (old.tags + e.tags).distinctBy { tagKey(it) },
                        category = old.category, deletedAt = 0L, modified = old.modified)
                    if (n == old) skipped++ else { changes += n.copy(modified = now()); updated++ }
                }
                evKey(e) in evKeys -> skipped++
                else -> { changes += e; evKeys += evKey(e); added++ }
            }
        }
        for (t in tasks) {
            val old = d.find("T:${t.id}") as? TaskItem
            if (old != null) {
                val n = t.copy(links = old.links, attachments = old.attachments, tags = (old.tags + t.tags).distinctBy { tagKey(it) },
                    category = old.category, reminderAt = old.reminderAt, created = old.created, deletedAt = 0L, modified = old.modified)
                if (n == old) skipped++ else { changes += n.copy(modified = now()); updated++ }
            } else { changes += t; added++ }
        }
        return Result(d.upsertAll(changes), added, updated, skipped)
    }

    fun tasks(d: Db, incoming: List<TaskItem>): Result {
        val keys = d.tasks.filter { it.isAlive }.mapTo(HashSet()) { "${it.title.trim().lowercase()}|${it.due}|${it.notes.trim()}" }
        val add = incoming.filter { keys.add("${it.title.trim().lowercase()}|${it.due}|${it.notes.trim()}") }
        return Result(d.copy(tasks = d.tasks + add), add.size, 0, incoming.size - add.size)
    }

    fun passwords(d: Db, incoming: List<PasswordEntry>): Result {
        fun k(p: PasswordEntry) = "${p.title.trim().lowercase()}|${p.login.trim().lowercase()}|${p.password}|${p.url.trim().lowercase()}"
        val keys = d.passwords.filter { it.isAlive }.mapTo(HashSet()) { k(it) }
        val add = incoming.filter { keys.add(k(it)) }
        return Result(d.copy(passwords = d.passwords + add), add.size, 0, incoming.size - add.size)
    }
}
