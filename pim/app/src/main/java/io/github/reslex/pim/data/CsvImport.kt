package io.github.reslex.pim.data

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.format.DateTimeFormatter

/**
 * Импорт CSV: контакты, задачи и пароли.
 * Понимает файлы, экспортированные самим Reslex PIM, а также распространённые форматы
 * (Google Контакты, Outlook, Chrome/Edge, Firefox, KeePass, Bitwarden, 1Password).
 * Разделитель (; , или Tab) и кодировка с BOM определяются автоматически.
 */
object CsvImport {

    fun parse(text0: String): List<List<String>> {
        val text = text0.removePrefix("\uFEFF")
        val firstLine = text.lineSequence().firstOrNull().orEmpty()
        // разделитель — самый частый из ; , Tab вне кавычек в строке заголовков
        fun countOutside(d: Char): Int { var inQ = false; var n = 0; firstLine.forEach { ch -> if (ch == '"') inQ = !inQ else if (ch == d && !inQ) n++ }; return n }
        val delim = listOf(';', ',', '\t').maxByOrNull { countOutside(it) }?.takeIf { countOutside(it) > 0 } ?: ';'
        val rows = ArrayList<List<String>>()
        var row = ArrayList<String>()
        val cell = StringBuilder()
        var inQ = false
        var i = 0
        while (i < text.length) {
            val c = text[i]
            if (inQ) {
                if (c == '"') {
                    if (i + 1 < text.length && text[i + 1] == '"') { cell.append('"'); i++ } else inQ = false
                } else cell.append(c)
            } else when (c) {
                '"' -> inQ = true
                delim -> { row += cell.toString(); cell.setLength(0) }
                '\r' -> {}
                '\n' -> { row += cell.toString(); cell.setLength(0); if (row.any { it.isNotBlank() }) rows += row; row = ArrayList() }
                else -> cell.append(c)
            }
            i++
        }
        if (cell.isNotEmpty() || row.isNotEmpty()) { row += cell.toString(); if (row.any { it.isNotBlank() }) rows += row }
        return rows
    }

    /** Строки как словари «заголовок в нижнем регистре → значение». */
    private fun records(text: String): List<Map<String, String>> {
        val rows = parse(text)
        if (rows.size < 2) return emptyList()
        val head = rows[0].map { it.trim().lowercase() }
        return rows.drop(1).map { r -> head.indices.associate { head[it] to (r.getOrNull(it) ?: "").trim() } }
    }

    private fun Map<String, String>.pick(vararg keys: String): String {
        for (k in keys) this[k]?.takeIf { it.isNotBlank() }?.let { return it }
        return ""
    }

    private fun Map<String, String>.pickAll(pred: (String) -> Boolean): List<String> =
        entries.filter { pred(it.key) && it.value.isNotBlank() }.map { it.value }

    private val monthsShort = listOf("янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек")

    /** Дата/время из распространённых форматов; 0 — не распознано. */
    fun parseDate(s0: String): Long {
        val s = s0.trim()
        if (s.isEmpty()) return 0L
        // формат экспорта Reslex PIM: «5 дек 2026» или «5 дек 2026, 18:00»
        Regex("^(\\d{1,2}) (\\S+) (\\d{4})(?:, (\\d{1,2}):(\\d{2}))?$").find(s)?.let { m ->
            val mon = monthsShort.indexOfFirst { m.groupValues[2].lowercase().startsWith(it.take(3)) }
            if (mon >= 0) {
                val d = runCatching { LocalDate.of(m.groupValues[3].toInt(), mon + 1, m.groupValues[1].toInt()) }.getOrNull() ?: return 0L
                val h = m.groupValues[4].toIntOrNull()
                return if (h == null) Fmt.ms(d) else Fmt.ms(d.atTime(h, m.groupValues[5].toInt()))
            }
        }
        val dt = listOf("yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd HH:mm", "yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd'T'HH:mm", "dd.MM.yyyy HH:mm", "dd.MM.yyyy H:mm", "M/d/yyyy H:mm", "M/d/yyyy h:mm a")
        for (p in dt) runCatching { return Fmt.ms(LocalDateTime.parse(s, DateTimeFormatter.ofPattern(p, java.util.Locale.US))) }
        val d = listOf("yyyy-MM-dd", "dd.MM.yyyy", "d.M.yyyy", "M/d/yyyy", "dd/MM/yyyy", "yyyyMMdd")
        for (p in d) runCatching { return Fmt.ms(LocalDate.parse(s, DateTimeFormatter.ofPattern(p))) }
        // Google: «--05-21» (без года)
        Regex("^--(\\d{2})-(\\d{2})$").find(s)?.let { m -> return runCatching { Fmt.ms(LocalDate.of(2000, m.groupValues[1].toInt(), m.groupValues[2].toInt())) }.getOrDefault(0L) }
        return 0L
    }

    /** Google: «* myContacts ::: * starred ::: Друзья» → «Друзья»; системные метки пропускаются. */
    fun groupOf(v: String): String = v.split(":::").map { it.trim().removePrefix("*").trim() }
        .firstOrNull { it.isNotEmpty() && it.lowercase() !in setOf("mycontacts", "starred", "my contacts") } ?: ""

    private fun splitMulti(s: String): List<String> = s.split(Regex("\\s*(?:,|;|:::|\\n)\\s*")).map { it.trim() }.filter { it.isNotEmpty() }

    fun contacts(text: String): List<Contact> = records(text).mapNotNull { r ->
        var first = r.pick("имя", "first name", "given name", "firstname", "first")
        var last = r.pick("фамилия", "last name", "family name", "lastname", "last", "surname")
        val middle = r.pick("отчество", "middle name", "additional name", "middlename")
        val full = r.pick("name", "полное имя", "full name", "display name", "fn")
        if (first.isEmpty() && last.isEmpty() && full.isNotEmpty()) {
            val parts = full.split(' ').filter { it.isNotBlank() }
            first = parts.firstOrNull().orEmpty(); last = parts.drop(1).joinToString(" ")
        }
        val phones = ArrayList<LV>()
        r.pick("телефоны").takeIf { it.isNotEmpty() }?.let { splitMulti(it).forEach { v -> phones += LV("Телефон", v) } }
        listOf("mobile phone" to "Мобильный", "home phone" to "Домашний", "business phone" to "Рабочий", "primary phone" to "Телефон",
            "телефон" to "Телефон", "мобильный" to "Мобильный", "phone" to "Телефон").forEach { (k, l) ->
            r[k]?.takeIf { it.isNotBlank() }?.let { v -> splitMulti(v).forEach { phones += LV(l, it) } }
        }
        // Google: «Phone 1 - Type», «Phone 1 - Value»
        for (n in 1..5) r["phone $n - value"]?.takeIf { it.isNotBlank() }?.let { v ->
            val type = r["phone $n - type"].orEmpty().lowercase()
            val l = when { "mobile" in type -> "Мобильный"; "home" in type -> "Домашний"; "work" in type -> "Рабочий"; else -> "Телефон" }
            splitMulti(v).forEach { phones += LV(l, it) }
        }
        val emails = ArrayList<LV>()
        (listOf(r.pick("e-mail", "email", "e-mail address", "email address", "почта")) + r.pickAll { it.matches(Regex("e-?mail \\d+ (address|- value)")) })
            .filter { it.isNotBlank() }.flatMap { splitMulti(it) }.forEach { emails += LV("E-mail", it) }
        val c = Contact(
            firstName = first, middleName = middle, lastName = last,
            company = r.pick("компания", "company", "organization 1 - name", "organization", "org"),
            jobTitle = r.pick("должность", "job title", "organization 1 - title", "title"),
            phones = phones.distinctBy { it.value.filter { ch -> ch.isDigit() } },
            emails = emails.distinctBy { it.value.lowercase() },
            address = r.pick("адрес", "address", "address 1 - formatted", "home address", "home street", "business street", "business address"),
            website = r.pick("сайт", "web page", "website", "website 1 - value", "url"),
            birthday = parseDate(r.pick("день рождения", "birthday", "дата рождения")),
            group = groupOf(r.pick("группа", "group", "categories", "labels", "group membership")),
            notes = r.pick("заметки", "notes", "note", "примечания"),
        )
        c.takeIf { it.fullName.isNotBlank() || it.company.isNotBlank() || it.phones.isNotEmpty() || it.emails.isNotEmpty() }
    }

    fun tasks(text: String): List<TaskItem> = records(text).mapNotNull { r ->
        val title = r.pick("название", "title", "subject", "тема", "задача", "task", "name")
        if (title.isBlank()) return@mapNotNull null
        val statusS = r.pick("статус", "status").lowercase()
        val status = TaskStatus.entries.firstOrNull { it.title.lowercase() == statusS } ?: when {
            statusS.contains("complet") || statusS.contains("done") || statusS == "выполнено" -> TaskStatus.DONE
            statusS.contains("progress") || statusS.contains("работ") -> TaskStatus.IN_PROGRESS
            statusS.contains("wait") || statusS.contains("ожид") || statusS.contains("defer") -> TaskStatus.WAITING
            else -> TaskStatus.NOT_STARTED
        }
        val prioS = r.pick("приоритет", "priority").lowercase()
        val prio = Ui.priorityNames.indexOfFirst { it.lowercase() == prioS }.takeIf { it >= 0 } ?: when {
            prioS.contains("high") || prioS.contains("выс") -> 2
            prioS.contains("urgent") || prioS.contains("сроч") -> 3
            prioS.contains("low") || prioS.contains("низ") -> 0
            else -> 1
        }
        val pct = r.pick("выполнено %", "% complete", "percent", "процент").filter { it.isDigit() }.toIntOrNull()?.coerceIn(0, 100)
        val due = parseDate(r.pick("срок", "due date", "due", "дата выполнения")).let { d ->
            // только дата — срок в конце рабочего дня
            if (d > 0 && Fmt.ldt(d).toLocalTime() == LocalTime.MIDNIGHT) Fmt.ms(Fmt.ld(d).atTime(18, 0)) else d
        }
        TaskItem(
            title = title, status = status, priority = prio,
            percent = pct ?: if (status == TaskStatus.DONE) 100 else 0,
            start = parseDate(r.pick("начало", "start date", "start")),
            due = due,
            notes = r.pick("заметки", "notes", "description", "описание", "body"),
            tags = parseTags(r.pick("теги", "tags", "categories", "категории")),
            completedAt = if (status == TaskStatus.DONE) now() else 0L,
        )
    }

    fun passwords(text: String): List<PasswordEntry> = records(text).mapNotNull { r ->
        val url = r.pick("url", "login_uri", "web site", "website", "сайт", "адрес")
        val login = r.pick("логин", "username", "login_username", "login name", "login", "user name", "email")
        val pass = r.pick("пароль", "password", "login_password")
        var title = r.pick("название", "name", "title", "account", "запись")
        if (title.isBlank()) title = runCatching { android.net.Uri.parse(url).host?.removePrefix("www.") }.getOrNull().orEmpty()
        if (title.isBlank() && login.isBlank() && pass.isBlank()) return@mapNotNull null
        PasswordEntry(
            title = title.ifBlank { "Запись" }, login = login, password = pass, url = url,
            notes = r.pick("заметки", "note", "notes", "comments", "extra"),
            group = r.pick("группа", "group", "folder", "grouping", "vault").replace('\\', '/'),
        )
    }
}
