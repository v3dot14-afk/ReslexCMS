package io.github.reslex.pim.ui

import io.github.reslex.pim.data.*
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.IsoFields

/**
 * Отчёты для печати / PDF и экспорта в HTML: целый раздел, таблица задач с выбранными колонками,
 * неделя и месяц календаря, наклейки и конверты для контактов, слияние писем.
 */
object Reports {
    private fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    private const val CSS = """
        body{font-family:sans-serif;font-size:11pt;margin:18px;color:#222}
        h1{font-size:18pt;margin:0 0 4px} h2{font-size:14pt;margin:18px 0 6px;border-bottom:1px solid #ccc;padding-bottom:2px}
        h3{font-size:12pt;margin:12px 0 4px}
        .sub{color:#777;margin-bottom:12px}
        table.t{border-collapse:collapse;width:100%} table.t th,table.t td{border:1px solid #bbb;padding:4px 6px;vertical-align:top;text-align:left}
        table.t th{background:#eef}
        table.f td{padding:2px 12px 2px 0;vertical-align:top} table.f td:first-child{color:#666;white-space:nowrap}
        table.md{border-collapse:collapse} table.md td,table.md th{border:1px solid #bbb;padding:4px 8px}
        blockquote{border-left:4px solid #9ab;margin:6px 0;padding-left:10px;color:#555}
        pre,code{background:#f1f1f1;font-family:monospace} pre{padding:8px;white-space:pre-wrap}
        .item{page-break-inside:avoid;margin-bottom:14px}
        .tag{color:#36c} .done{text-decoration:line-through;color:#888}
        .foot{margin-top:24px;color:#888;font-size:9pt}
        """

    fun page(title: String, sub: String, body: String, extraCss: String = ""): String =
        """<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>$CSS$extraCss</style></head><body>
        <h1>${esc(title)}</h1><div class="sub">${esc(sub)}</div>$body
        <div class="foot">Reslex PIM · ${esc(Fmt.dateTime(now()))}</div></body></html>"""

    private fun fields(rows: List<Pair<String, String>>): String =
        if (rows.isEmpty()) "" else "<table class=\"f\">" + rows.joinToString("") { "<tr><td>${esc(it.first)}</td><td>${esc(it.second)}</td></tr>" } + "</table>"

    private fun common(i: Item): List<Pair<String, String>> = buildList {
        if (i.tags.isNotEmpty()) add("Теги" to i.tags.joinToString(" ") { "#$it" })
        if (i.attachments.isNotEmpty()) add("Вложения" to i.attachments.joinToString(", ") { it.name })
        val d = Repo.db.value
        val l = i.links.mapNotNull { d.find(it)?.takeIf { x -> x.isAlive } }
        if (l.isNotEmpty()) add("Связи" to l.joinToString("; ") { "${it.type.title}: ${it.displayTitle()}" })
    }

    /** Произвольный список элементов (результаты поиска), сгруппированный по разделам. */
    fun items(title: String, sub: String, list: List<Item>): String {
        val sb = StringBuilder()
        list.groupBy { it.type }.toSortedMap(compareBy { it.ordinal }).forEach { (t, l) ->
            sb.append("<h2>").append(esc(sectionTitle(t))).append(" (").append(l.size).append(")</h2>")
            l.forEach { i ->
                val body = when (i) {
                    is Event -> i.description; is TaskItem -> i.notes; is NoteItem -> i.content
                    is Contact -> i.notes; is PasswordEntry -> i.notes; is MindMap -> MindOps.toMarkdown(i); else -> ""
                }
                sb.append("<div class=\"item\"><h3>").append(esc(i.displayTitle())).append("</h3>")
                    .append(fields(listOf("Изменено" to Fmt.dateTime(i.modified)) + common(i)))
                    .append(mdToHtml(body)).append("</div>")
            }
        }
        return page(title, sub, sb.toString())
    }

    // ---------------- Раздел целиком ----------------

    fun sectionTitle(t: ItemType) = when (t) {
        ItemType.EVENT -> "Календарь"; ItemType.TASK -> "Задачи"; ItemType.NOTE -> "Заметки"
        ItemType.CONTACT -> "Контакты"; ItemType.PASSWORD -> "Пароли"; ItemType.MINDMAP -> "Карты мыслей"
    }

    /** HTML всего раздела (для экспорта в файл или печати в PDF). */
    fun section(t: ItemType, d: Db, withPasswords: Boolean = false, fromMs: Long = 0L, toMs: Long = 0L): String {
        val sb = StringBuilder()
        var count = 0
        when (t) {
            ItemType.EVENT -> {
                val from = if (fromMs > 0) fromMs else d.events.alive().minOfOrNull { it.start } ?: now()
                val to = if (toMs > 0) toMs else maxOf(Fmt.addDays(from, 366), d.events.alive().maxOfOrNull { maxOf(it.end, it.start) + Fmt.DAY } ?: from)
                val occ = Cal.occurrences(d.events.alive(), from, to).sortedBy { it.start }
                count = occ.size
                occ.groupBy { Fmt.ld(it.start) }.forEach { (day, list) ->
                    sb.append("<h3>${esc(Fmt.dateLong(day))}</h3>")
                    list.forEach { o ->
                        val e = o.event
                        sb.append("<div class=\"item\"><b>${esc(if (e.allDay) "Весь день" else Fmt.time(o.start) + "–" + Fmt.time(o.end))}</b> ${esc(e.displayTitle())}")
                        sb.append(fields(buildList {
                            if (e.location.isNotBlank()) add("Место" to e.location)
                            if (e.category > 0) add("Категория" to d.categoryName(e.category))
                            if (e.recurrence != Recurrence.NONE) add("Повторение" to Recur.describe(e.start, e.recurSpec))
                            addAll(common(e))
                        }))
                        if (e.description.isNotBlank()) sb.append(mdToHtml(e.description))
                        sb.append("</div>")
                    }
                }
            }
            ItemType.TASK -> {
                val list = d.tasks.alive()
                count = list.size
                sb.append(tasksTable(list, d, setOf("status", "priority", "percent", "start", "due", "category", "tags", "notes"), tree = true))
            }
            ItemType.NOTE -> {
                val all = d.notes.alive()
                count = all.size
                fun walk(parent: String, depth: Int) {
                    all.filter { it.parentId == parent }.sortedWith(compareByDescending<NoteItem> { it.pinned }.thenBy { it.displayTitle().lowercase() }).forEach { n ->
                        val h = (2 + depth).coerceAtMost(4)
                        sb.append("<div class=\"item\"><h$h>${esc(n.displayTitle())}</h$h>")
                        sb.append(fields(listOf("Изменена" to Fmt.dateTime(n.modified)) + common(n)))
                        sb.append(mdToHtml(n.content)).append("</div>")
                        walk(n.id, depth + 1)
                    }
                }
                walk("", 0)
                // заметки с потерянным родителем
                val ids = all.map { it.id }.toSet()
                all.filter { it.parentId.isNotEmpty() && it.parentId !in ids }.forEach { n ->
                    sb.append("<div class=\"item\"><h2>${esc(n.displayTitle())}</h2>").append(mdToHtml(n.content)).append("</div>")
                }
            }
            ItemType.CONTACT -> {
                val list = d.contacts.alive().sortedBy { it.displayTitle().lowercase() }
                count = list.size
                list.groupBy { it.group.ifBlank { "Без группы" } }.toSortedMap().forEach { (g, cs) ->
                    sb.append("<h2>${esc(g.replace("/", " › "))}</h2>")
                    cs.forEach { c ->
                        sb.append("<div class=\"item\"><b>${esc(c.displayTitle())}</b>")
                        sb.append(fields(buildList {
                            if (c.company.isNotBlank() || c.jobTitle.isNotBlank()) add("Организация" to listOf(c.company, c.jobTitle).filter { it.isNotBlank() }.joinToString(", "))
                            c.phones.forEach { add(it.label.ifBlank { "Телефон" } to it.value) }
                            c.emails.forEach { add(it.label.ifBlank { "E-mail" } to it.value) }
                            if (c.address.isNotBlank()) add("Адрес" to c.address)
                            if (c.website.isNotBlank()) add("Сайт" to c.website)
                            if (c.birthday > 0) add("День рождения" to Fmt.date(c.birthday))
                            c.custom.forEach { add(it.label to it.value) }
                            addAll(common(c))
                        }))
                        if (c.notes.isNotBlank()) sb.append(mdToHtml(c.notes))
                        sb.append("</div>")
                    }
                }
            }
            ItemType.PASSWORD -> {
                val list = d.passwords.alive().sortedWith(compareBy({ it.group.lowercase() }, { it.displayTitle().lowercase() }))
                count = list.size
                sb.append("<table class=\"t\"><tr><th>Группа</th><th>Название</th><th>Логин</th>")
                if (withPasswords) sb.append("<th>Пароль</th>")
                sb.append("<th>Адрес</th><th>Заметки</th></tr>")
                list.forEach { p ->
                    sb.append("<tr><td>${esc(p.group.replace("/", " › "))}</td><td>${esc(p.displayTitle())}</td><td>${esc(p.login)}</td>")
                    if (withPasswords) sb.append("<td><code>${esc(p.password)}</code></td>")
                    sb.append("<td>${esc(p.url)}</td><td>${mdToHtml(p.notes)}</td></tr>")
                }
                sb.append("</table>")
            }
            ItemType.MINDMAP -> {
                val list = d.mindmaps.alive().sortedBy { it.displayTitle().lowercase() }
                count = list.size
                list.forEach { m ->
                    sb.append("<div class=\"item\"><h3>").append(esc(m.displayTitle())).append("</h3>")
                        .append(fields(listOf("Узлов" to m.nodes.size.toString(), "Изменена" to Fmt.dateTime(m.modified)) + common(m)))
                        .append(mdToHtml(MindOps.toMarkdown(m).substringAfter("\n"))).append("</div>")
                }
            }
        }
        return page(sectionTitle(t), "Элементов: $count · база «${Repo.currentName.value}»", sb.toString())
    }

    // ---------------- Таблица задач ----------------

    /** Колонки таблицы задач: ключ → заголовок. */
    val taskColumnNames = linkedMapOf(
        "status" to "Статус", "priority" to "Приоритет", "percent" to "%", "start" to "Начало", "due" to "Срок",
        "category" to "Категория", "tags" to "Теги", "reminder" to "Напоминание", "created" to "Создана",
        "completed" to "Выполнена", "notes" to "Заметки",
    )

    fun tasksTable(tasks: List<TaskItem>, d: Db, columns: Set<String>, tree: Boolean): String {
        val cols = taskColumnNames.keys.filter { it in columns }
        val sb = StringBuilder("<table class=\"t\"><tr><th>Задача</th>")
        cols.forEach { sb.append("<th>${esc(taskColumnNames[it]!!)}</th>") }
        sb.append("</tr>")
        fun row(t: TaskItem, depth: Int) {
            val cls = if (t.done) " class=\"done\"" else ""
            sb.append("<tr><td$cls style=\"padding-left:${6 + depth * 16}px\">${if (t.done) "☑" else "☐"} ${esc(t.displayTitle())}</td>")
            cols.forEach { c ->
                val v = when (c) {
                    "status" -> esc(t.status.title)
                    "priority" -> esc(Ui.priorityNames.getOrElse(t.priority) { "" })
                    "percent" -> "${t.percent}"
                    "start" -> if (t.start > 0) esc(Fmt.dateTime(t.start)) else ""
                    "due" -> if (t.due > 0) esc(Fmt.dateTime(t.due)) else ""
                    "category" -> if (t.category > 0) esc(d.categoryName(t.category)) else ""
                    "tags" -> esc(t.tags.joinToString(" ") { "#$it" })
                    "reminder" -> if (t.reminderAt > 0) esc(Fmt.dateTime(t.reminderAt)) else ""
                    "created" -> esc(Fmt.date(t.created))
                    "completed" -> if (t.completedAt > 0) esc(Fmt.date(t.completedAt)) else ""
                    "notes" -> mdToHtml(t.notes)
                    else -> ""
                }
                sb.append("<td>$v</td>")
            }
            sb.append("</tr>")
        }
        if (tree) {
            val ids = tasks.map { it.id }.toSet()
            val byParent = tasks.groupBy { if (it.parentId in ids) it.parentId else "" }
            fun walk(p: String, depth: Int) {
                byParent[p].orEmpty().sortedWith(compareBy<TaskItem> { it.done }.thenBy { if (it.due == 0L) Long.MAX_VALUE else it.due }).forEach { t ->
                    row(t, depth); if (depth < 12) walk(t.id, depth + 1)
                }
            }
            walk("", 0)
        } else tasks.forEach { row(it, 0) }
        sb.append("</table>")
        return sb.toString()
    }

    fun tasksReport(title: String, sub: String, tasks: List<TaskItem>, d: Db, columns: Set<String>, tree: Boolean, landscape: Boolean): String =
        page(title, sub, tasksTable(tasks, d, columns, tree), if (landscape) "@page{size:A4 landscape}" else "")

    // ---------------- Календарь: неделя и месяц ----------------

    fun weekNumber(d: LocalDate): Int = d.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR)

    fun week(start: LocalDate, d: Db, withTasks: Boolean): String {
        val days = (0..6).map { start.plusDays(it.toLong()) }
        val from = Fmt.ms(days.first()); val to = Fmt.ms(days.last().plusDays(1))
        val occ = Cal.occurrences(d.events.alive(), from, to)
        val sb = StringBuilder("<table class=\"t\" style=\"table-layout:fixed\"><tr>")
        days.forEach { sb.append("<th>${esc(Fmt.wdShort(it.dayOfWeek))}, ${it.dayOfMonth} ${esc(Fmt.dayMonth(it).substringAfter(' '))}</th>") }
        sb.append("</tr><tr style=\"height:420px\">")
        days.forEach { day ->
            val a = Fmt.ms(day); val b = Fmt.ms(day.plusDays(1))
            sb.append("<td>")
            occ.filter { it.start < b && maxOf(it.end, it.start + 1) > a }.sortedWith(compareBy({ !it.event.allDay }, { it.start })).forEach { o ->
                sb.append("<div style=\"margin-bottom:6px\"><b>${esc(if (o.event.allDay) "•" else Fmt.time(o.start))}</b> ${esc(o.event.displayTitle())}")
                if (o.event.location.isNotBlank()) sb.append("<br><small>${esc(o.event.location)}</small>")
                sb.append("</div>")
            }
            if (withTasks) d.tasks.alive().filter { it.due in a until b }.forEach { t ->
                sb.append("<div class=\"${if (t.done) "done" else ""}\">${if (t.done) "☑" else "☐"} ${esc(t.displayTitle())}</div>")
            }
            sb.append("</td>")
        }
        sb.append("</tr></table>")
        val title = "Неделя ${weekNumber(start)}: ${Fmt.dayMonth(days.first())} – ${Fmt.dayMonth(days.last())} ${days.last().year}"
        return page(title, "Календарь", sb.toString(), "@page{size:A4 landscape}")
    }

    fun month(ym: YearMonth, d: Db, withTasks: Boolean): String {
        val first = ym.atDay(1)
        val gridStart = Fmt.weekStart(first)
        val weeks = ((ym.atEndOfMonth().toEpochDay() - gridStart.toEpochDay()) / 7 + 1).toInt()
        val from = Fmt.ms(gridStart); val to = Fmt.ms(gridStart.plusDays(weeks * 7L))
        val occ = Cal.occurrences(d.events.alive(), from, to)
        val sb = StringBuilder("<table class=\"t\" style=\"table-layout:fixed\"><tr><th style=\"width:28px\">№</th>")
        Fmt.weekDays().forEach { sb.append("<th>${esc(Fmt.wdShort(it))}</th>") }
        sb.append("</tr>")
        for (w in 0 until weeks) {
            val ws = gridStart.plusDays(w * 7L)
            sb.append("<tr style=\"height:90px\"><td style=\"color:#888\">${weekNumber(ws)}</td>")
            for (i in 0..6) {
                val day = ws.plusDays(i.toLong())
                val a = Fmt.ms(day); val b = Fmt.ms(day.plusDays(1))
                val inMonth = day.monthValue == ym.monthValue
                sb.append("<td style=\"${if (!inMonth) "color:#aaa;" else ""}font-size:9pt\"><b>${day.dayOfMonth}</b>")
                occ.filter { it.start < b && maxOf(it.end, it.start + 1) > a }.sortedBy { it.start }.take(6).forEach { o ->
                    sb.append("<div>${esc(if (o.event.allDay) "" else Fmt.time(o.start) + " ")}${esc(o.event.displayTitle())}</div>")
                }
                if (withTasks) d.tasks.alive().filter { it.due in a until b }.take(4).forEach { t -> sb.append("<div>☐ ${esc(t.displayTitle())}</div>") }
                sb.append("</td>")
            }
            sb.append("</tr>")
        }
        sb.append("</table>")
        return page(Fmt.monthYear(first), "Календарь", sb.toString(), "@page{size:A4 landscape}")
    }

    // ---------------- Контакты: слияние, наклейки, конверты ----------------

    /** Поля для подстановки в шаблон письма. */
    val mergeFields = listOf("{Имя}", "{Отчество}", "{Фамилия}", "{ПолноеИмя}", "{Компания}", "{Должность}", "{Email}", "{Телефон}", "{Адрес}", "{ДеньРождения}", "{Группа}")

    fun merge(template: String, c: Contact): String = template
        .replace("{Имя}", c.firstName).replace("{Отчество}", c.middleName).replace("{Фамилия}", c.lastName)
        .replace("{ПолноеИмя}", c.fullName).replace("{Компания}", c.company).replace("{Должность}", c.jobTitle)
        .replace("{Email}", c.emails.firstOrNull()?.value ?: "").replace("{Телефон}", c.phones.firstOrNull()?.value ?: "")
        .replace("{Адрес}", c.address).replace("{ДеньРождения}", if (c.birthday > 0) Fmt.dayMonth(c.birthday) else "")
        .replace("{Группа}", c.group.substringAfterLast('/'))

    /** Письма для печати: по одному на страницу. */
    fun letters(subject: String, template: String, contacts: List<Contact>): String {
        val sb = StringBuilder()
        contacts.forEachIndexed { i, c ->
            sb.append("<div style=\"${if (i > 0) "page-break-before:always;" else ""}\">")
            if (c.address.isNotBlank() || c.fullName.isNotBlank()) sb.append("<p style=\"text-align:right\">${esc(c.displayTitle())}<br>${esc(c.address).replace("\n", "<br>")}</p>")
            if (subject.isNotBlank()) sb.append("<h3>${esc(merge(subject, c))}</h3>")
            sb.append(mdToHtml(merge(template, c))).append("</div>")
        }
        return """<!DOCTYPE html><html><head><meta charset="utf-8"><style>$CSS</style></head><body>$sb</body></html>"""
    }

    private fun addressBlock(c: Contact): String {
        val lines = ArrayList<String>()
        lines += c.displayTitle()
        if (c.company.isNotBlank() && c.company != c.displayTitle()) lines += c.company
        lines += c.address.lines().map { it.trim() }.filter { it.isNotEmpty() }
        return lines.joinToString("<br>") { esc(it) }
    }

    /** Наклейки (A4, cols×rows на листе), например 3×8 = 24 наклейки 70×37 мм. */
    fun labels(contacts: List<Contact>, cols: Int, rows: Int): String {
        val perPage = cols * rows
        val w = 210.0 / cols; val h = 297.0 / rows
        val sb = StringBuilder()
        contacts.chunked(perPage).forEachIndexed { pi, chunk ->
            sb.append("<table style=\"border-collapse:collapse;table-layout:fixed;width:210mm;${if (pi > 0) "page-break-before:always;" else ""}\">")
            chunk.chunked(cols).forEach { r ->
                sb.append("<tr>")
                for (i in 0 until cols) {
                    val c = r.getOrNull(i)
                    sb.append("<td style=\"width:${"%.1f".format(java.util.Locale.US, w)}mm;height:${"%.1f".format(java.util.Locale.US, h)}mm;padding:4mm 6mm;box-sizing:border-box;vertical-align:middle;font-size:10pt;overflow:hidden\">")
                    if (c != null) sb.append(addressBlock(c))
                    sb.append("</td>")
                }
                sb.append("</tr>")
            }
            sb.append("</table>")
        }
        return """<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0;font-family:sans-serif}</style></head><body>$sb</body></html>"""
    }

    /** Конверты (C5/DL/C6): адрес получателя справа внизу, отправитель — слева вверху. */
    fun envelopes(contacts: List<Contact>, sender: String, format: String): String {
        val (w, h) = when (format) { "C5" -> 229 to 162; "C6" -> 162 to 114; else -> 220 to 110 }
        val sb = StringBuilder()
        contacts.forEachIndexed { i, c ->
            sb.append("<div style=\"width:${w}mm;height:${h}mm;position:relative;box-sizing:border-box;${if (i > 0) "page-break-before:always;" else ""}\">")
            if (sender.isNotBlank()) sb.append("<div style=\"position:absolute;left:12mm;top:10mm;font-size:9pt\">${esc(sender).replace("\n", "<br>")}</div>")
            sb.append("<div style=\"position:absolute;left:${w / 2}mm;top:${h / 2}mm;font-size:12pt\">${addressBlock(c)}</div></div>")
        }
        return """<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:${w}mm ${h}mm;margin:0}body{margin:0;font-family:sans-serif}</style></head><body>$sb</body></html>"""
    }
}
