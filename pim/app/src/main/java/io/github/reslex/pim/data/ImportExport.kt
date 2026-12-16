package io.github.reslex.pim.data

import android.content.ContentResolver
import android.provider.ContactsContract
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

object Ics {
    private val utcFmt = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'")
    private val dateFmt = DateTimeFormatter.ofPattern("yyyyMMdd")
    private val localFmt = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss")

    private fun utc(ms: Long) = Instant.ofEpochMilli(ms).atOffset(ZoneOffset.UTC).format(utcFmt)
    private fun dateOnly(ms: Long) = Fmt.ld(ms).format(dateFmt)
    private fun esc(s: String) = s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r\n", "\\n").replace("\n", "\\n")
    private fun unesc(s: String) = TextUtil.unescapeValue(s)

    private fun fold(line: String): String = TextUtil.foldLine(line)

    fun export(events: List<Event>, tasks: List<TaskItem>): String {
        val sb = StringBuilder()
        fun l(s: String) { sb.append(fold(s)).append("\r\n") }
        l("BEGIN:VCALENDAR"); l("VERSION:2.0"); l("PRODID:-//Reslex PIM//RU")
        for (e in events) {
            l("BEGIN:VEVENT")
            l("UID:${e.id}")
            l("DTSTAMP:${utc(now())}")
            if (e.allDay) {
                l("DTSTART;VALUE=DATE:${dateOnly(e.start)}")
                l("DTEND;VALUE=DATE:${dateOnly(Fmt.addDays(maxOf(e.end, e.start), 1))}")
            } else {
                l("DTSTART:${utc(e.start)}"); l("DTEND:${utc(maxOf(e.end, e.start))}")
            }
            l("SUMMARY:${esc(e.title)}")
            if (e.location.isNotBlank()) l("LOCATION:${esc(e.location)}")
            if (e.description.isNotBlank()) l("DESCRIPTION:${esc(e.description)}")
            if (e.tags.isNotEmpty()) l("CATEGORIES:${e.tags.joinToString(",") { esc(it) }}")
            if (e.recurrence != Recurrence.NONE) {
                val until = if (e.recurUntil > 0) ";UNTIL=${dateOnly(e.recurUntil)}" else ""
                l("RRULE:${Recur.toRRule(e.start, e.recurSpec)}$until")
                e.recurExceptions.sorted().forEach { d ->
                    if (e.allDay) l("EXDATE;VALUE=DATE:${dateOnly(d)}")
                    else l("EXDATE:${utc(Fmt.ms(Fmt.ld(d).atTime(Fmt.ldt(e.start).toLocalTime())))}")
                }
            }
            if (e.reminderMin >= 0) {
                l("BEGIN:VALARM"); l("ACTION:DISPLAY"); l("DESCRIPTION:${esc(e.title)}"); l("TRIGGER:-PT${e.reminderMin}M"); l("END:VALARM")
            }
            l("END:VEVENT")
        }
        for (t in tasks) {
            l("BEGIN:VTODO")
            l("UID:${t.id}")
            l("DTSTAMP:${utc(now())}")
            l("SUMMARY:${esc(t.title)}")
            if (t.notes.isNotBlank()) l("DESCRIPTION:${esc(t.notes)}")
            if (t.start > 0) l("DTSTART:${utc(t.start)}")
            if (t.due > 0) l("DUE:${utc(t.due)}")
            l("PRIORITY:${when (t.priority) { 3 -> 1; 2 -> 3; 1 -> 5; else -> 9 }}")
            l("STATUS:${when (t.status) { TaskStatus.DONE -> "COMPLETED"; TaskStatus.IN_PROGRESS -> "IN-PROCESS"; else -> "NEEDS-ACTION" }}")
            l("PERCENT-COMPLETE:${t.percent}")
            if (t.parentId.isNotBlank()) l("RELATED-TO:${t.parentId}")
            if (t.tags.isNotEmpty()) l("CATEGORIES:${t.tags.joinToString(",") { esc(it) }}")
            if (t.recurrence != Recurrence.NONE) {
                val until = if (t.recurUntil > 0) ";UNTIL=${dateOnly(t.recurUntil)}" else ""
                l("RRULE:${Recur.toRRule(if (t.due > 0) t.due else t.start, t.recurSpec)}$until")
            }
            l("END:VTODO")
        }
        l("END:VCALENDAR")
        return sb.toString()
    }

    private data class Prop(val name: String, val params: Map<String, String>, val value: String)

    private fun unfold(text: String): List<String> {
        val out = ArrayList<String>()
        for (raw in text.split("\n")) {
            val line = raw.trimEnd('\r')
            if ((line.startsWith(" ") || line.startsWith("\t")) && out.isNotEmpty()) out[out.lastIndex] = out.last() + line.substring(1)
            else out += line
        }
        return out
    }

    private fun parseProp(line: String): Prop? {
        val colon = findColon(line)
        if (colon < 0) return null
        val head = line.substring(0, colon)
        val parts = head.split(';')
        val params = parts.drop(1).associate { p -> p.substringBefore('=').uppercase() to p.substringAfter('=', "").trim('"') }
        return Prop(parts[0].substringAfter('.').uppercase(), params, line.substring(colon + 1))
    }

    private fun findColon(line: String): Int {
        var inQ = false
        for (i in line.indices) {
            val c = line[i]
            if (c == '"') inQ = !inQ
            if (c == ':' && !inQ) return i
        }
        return -1
    }

    /** Часто встречающиеся имена часовых поясов Windows (Outlook) → IANA. */
    private val windowsZones = mapOf(
        "russian standard time" to "Europe/Moscow", "russia time zone 3" to "Europe/Samara", "ekaterinburg standard time" to "Asia/Yekaterinburg",
        "n. central asia standard time" to "Asia/Novosibirsk", "north asia standard time" to "Asia/Krasnoyarsk", "north asia east standard time" to "Asia/Irkutsk",
        "yakutsk standard time" to "Asia/Yakutsk", "vladivostok standard time" to "Asia/Vladivostok", "kaliningrad standard time" to "Europe/Kaliningrad",
        "utc" to "UTC", "gmt standard time" to "Europe/London", "w. europe standard time" to "Europe/Berlin", "central europe standard time" to "Europe/Budapest",
        "e. europe standard time" to "Europe/Chisinau", "fle standard time" to "Europe/Kiev", "belarus standard time" to "Europe/Minsk",
        "eastern standard time" to "America/New_York", "pacific standard time" to "America/Los_Angeles", "central standard time" to "America/Chicago",
    )

    private fun zoneOf(tzid: String?): ZoneId? {
        if (tzid.isNullOrBlank()) return null
        val t = tzid.trim().removePrefix("/")
        return runCatching { ZoneId.of(t) }.getOrNull()
            ?: windowsZones[t.lowercase()]?.let { runCatching { ZoneId.of(it) }.getOrNull() }
            // «/mozilla.org/20050126_1/Europe/Moscow» и подобные префиксы
            ?: Regex("([A-Za-z]+/[A-Za-z_\\-]+(?:/[A-Za-z_\\-]+)?)$").find(t)?.groupValues?.get(1)?.let { runCatching { ZoneId.of(it) }.getOrNull() }
    }

    /** Дата/время свойства: UTC («Z»), с TZID или «плавающее» (местное время устройства). */
    private fun parseDate(p: Prop): Pair<Long, Boolean>? = runCatching {
        val v = p.value.trim()
        when {
            v.length == 8 || p.params["VALUE"] == "DATE" -> Fmt.ms(LocalDate.parse(v.take(8), dateFmt)) to true
            v.endsWith("Z") -> LocalDateTime.parse(v.take(15), localFmt).toInstant(ZoneOffset.UTC).toEpochMilli() to false
            else -> {
                val ldt = LocalDateTime.parse(v.take(15), localFmt)
                val z = zoneOf(p.params["TZID"])
                (if (z != null) ldt.atZone(z).toInstant().toEpochMilli() else Fmt.ms(ldt)) to false
            }
        }
    }.getOrNull()

    /** Длительность ISO 8601 (P1D, PT1H30M, P1W) в миллисекундах; null — не распознано. */
    private fun parseDuration(v: String): Long? {
        val m = Regex("^([+-])?P(?:(\\d+)W)?(?:(\\d+)D)?(?:T(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?)?$").find(v.trim()) ?: return null
        fun g(i: Int) = m.groupValues[i].toLongOrNull() ?: 0L
        val ms = ((g(2) * 7 + g(3)) * 24 * 3600 + g(4) * 3600 + g(5) * 60 + g(6)) * 1000
        return if (m.groupValues[1] == "-") -ms else ms
    }

    private fun parseTrigger(v: String): Int? {
        val d = parseDuration(v) ?: return null
        return (-d / 60_000L).toInt().coerceAtLeast(0)
    }

    private val safeId = Regex("^[A-Za-z0-9@._\\-]{1,120}$")

    /** id элемента из UID: свой формат сохраняется (повторный импорт обновляет, а не дублирует). */
    fun idFromUid(uid: String?, suffix: String = ""): String? {
        val u = uid?.trim().orEmpty()
        if (u.isEmpty()) return null
        return if (suffix.isEmpty() && safeId.matches(u)) u
        else java.util.UUID.nameUUIDFromBytes((u + "|" + suffix).toByteArray(Charsets.UTF_8)).toString()
    }

    private fun untilOf(rrule: String): Long =
        Regex("UNTIL=(\\d{8})").find(rrule)?.groupValues?.get(1)?.let { runCatching { Fmt.ms(LocalDate.parse(it, dateFmt)) }.getOrNull() } ?: 0L

    fun import(text: String): Pair<List<Event>, List<TaskItem>> {
        val events = ArrayList<Event>(); val tasks = ArrayList<TaskItem>()
        /** Переопределённые экземпляры повторений: id серии → начала дней исключений. */
        val overridden = HashMap<String, MutableList<Long>>()
        var cur: MutableList<Prop>? = null
        var kind = ""
        var depth = 0 // вложенные компоненты (VALARM и др.)
        var alarmMin: Int? = null
        var inAlarm = false
        for (line in unfold(text)) {
            val p = parseProp(line) ?: continue
            if (p.name == "BEGIN") {
                val v = p.value.trim().uppercase()
                if (cur == null && (v == "VEVENT" || v == "VTODO")) { cur = ArrayList(); kind = v; alarmMin = null; depth = 0 }
                else if (cur != null) { depth++; if (v == "VALARM") inAlarm = true }
                continue
            }
            if (p.name == "END") {
                val v = p.value.trim().uppercase()
                if (cur != null && depth > 0) { depth--; if (v == "VALARM") inAlarm = false; continue }
                if (cur != null && v == kind) {
                    val props: List<Prop> = cur
                    cur = null
                    runCatching { build(kind, props, alarmMin, events, tasks, overridden) }
                    kind = ""
                }
                continue
            }
            val c = cur ?: continue
            if (inAlarm) { if (p.name == "TRIGGER" && alarmMin == null) alarmMin = parseTrigger(p.value) }
            else if (depth == 0) c.add(p)
        }
        // исключения серий для отдельно импортированных экземпляров
        val evs = if (overridden.isEmpty()) events else events.map { e ->
            overridden[e.id]?.let { ex -> e.copy(recurExceptions = (e.recurExceptions + ex).distinct()) } ?: e
        }
        // если родитель задачи не импортирован — делаем её корневой
        val ids = tasks.map { it.id }.toSet()
        return evs to tasks.map { if (it.parentId.isNotBlank() && it.parentId !in ids) it.copy(parentId = "") else it }
    }

    private fun build(
        kind: String, props: List<Prop>, alarmMin: Int?,
        events: MutableList<Event>, tasks: MutableList<TaskItem>, overridden: MutableMap<String, MutableList<Long>>,
    ) {
        fun get(n: String) = props.firstOrNull { it.name == n }
        val title = TextUtil.unescapeValue(get("SUMMARY")?.value ?: "")
        val desc = TextUtil.unescapeValue(get("DESCRIPTION")?.value ?: "")
        val tags = props.filter { it.name == "CATEGORIES" }.flatMap { splitList(it.value) }.distinctBy { tagKey(it) }
        val uid = get("UID")?.value
        if (kind == "VEVENT") {
            if (get("STATUS")?.value?.trim()?.uppercase() == "CANCELLED") return
            val st = get("DTSTART")?.let { parseDate(it) } ?: return
            val allDay = st.second
            var end = get("DTEND")?.let { parseDate(it) }?.first
                ?: get("DURATION")?.let { d -> parseDuration(d.value)?.let { st.first + it } }
                ?: st.first
            if (allDay && end > st.first) end = Fmt.addDays(end, -1)
            if (end < st.first) end = st.first
            val recId = get("RECURRENCE-ID")
            val id = if (recId != null) {
                val master = idFromUid(uid)
                val day = parseDate(recId)?.first?.let { Fmt.startOfDay(it) }
                if (master != null && day != null) overridden.getOrPut(master) { ArrayList() } += day
                idFromUid(uid, recId.value) ?: newId()
            } else idFromUid(uid) ?: newId()
            val rrule = if (recId != null) "" else get("RRULE")?.value ?: ""
            val spec = Recur.parseRRule(rrule)
            val exdates = props.filter { it.name == "EXDATE" }.flatMap { p ->
                p.value.split(',').mapNotNull { v -> parseDate(Prop(p.name, p.params, v.trim()))?.first?.let { Fmt.startOfDay(it) } }
            }.distinct()
            events += Event(
                id = id, title = title, description = desc, location = TextUtil.unescapeValue(get("LOCATION")?.value ?: ""),
                start = st.first, end = end, allDay = allDay, tags = tags,
                recurrence = spec.freq, recurInterval = spec.interval, recurDays = spec.days, recurNth = spec.nth,
                recurExceptions = exdates, recurUntil = untilOf(rrule), reminderMin = alarmMin ?: -1,
            )
        } else {
            val status = when (get("STATUS")?.value?.trim()?.uppercase()) { "COMPLETED" -> TaskStatus.DONE; "IN-PROCESS" -> TaskStatus.IN_PROGRESS; else -> TaskStatus.NOT_STARTED }
            val prio = get("PRIORITY")?.value?.trim()?.toIntOrNull() ?: 0
            val trule = get("RRULE")?.value ?: ""
            val tspec = Recur.parseRRule(trule)
            val done = status == TaskStatus.DONE
            tasks += TaskItem(
                recurrence = tspec.freq, recurInterval = tspec.interval, recurDays = tspec.days, recurNth = tspec.nth, recurUntil = untilOf(trule),
                id = idFromUid(uid) ?: newId(),
                title = title, notes = desc, status = status,
                priority = when { prio in 1..2 -> 3; prio in 3..4 -> 2; prio in 5..6 || prio == 0 -> 1; else -> 0 },
                percent = (get("PERCENT-COMPLETE")?.value?.trim()?.toIntOrNull() ?: if (done) 100 else 0).coerceIn(0, 100),
                due = get("DUE")?.let { parseDate(it)?.first } ?: 0L,
                start = get("DTSTART")?.let { parseDate(it)?.first } ?: 0L,
                completedAt = if (done) (get("COMPLETED")?.let { parseDate(it)?.first } ?: now()) else 0L,
                parentId = get("RELATED-TO")?.value?.let { idFromUid(it) } ?: "", tags = tags,
            )
        }
    }

    /** Список через запятую с учётом экранирования «\\,». */
    private fun splitList(v: String): List<String> {
        val res = ArrayList<String>(); val sb = StringBuilder(); var i = 0
        while (i < v.length) {
            val ch = v[i]
            if (ch == '\\' && i + 1 < v.length) { sb.append(ch).append(v[i + 1]); i += 2; continue }
            if (ch == ',') { res += sb.toString(); sb.clear() } else sb.append(ch)
            i++
        }
        res += sb.toString()
        return res.map { TextUtil.unescapeValue(it).trim() }.filter { it.isNotEmpty() }
    }
}

object Vcf {
    private fun esc(s: String) = s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")
    private fun unesc(s: String) = TextUtil.unescapeValue(s)

    fun export(contacts: List<Contact>): String = buildString {
        fun l(line: String) { append(TextUtil.foldLine(line)).append("\r\n") }
        for (c in contacts) {
            l("BEGIN:VCARD"); l("VERSION:3.0")
            l("UID:${c.id}")
            l("N:${esc(c.lastName)};${esc(c.firstName)};${esc(c.middleName)};;")
            l("FN:${esc(c.displayTitle())}")
            if (c.company.isNotBlank()) l("ORG:${esc(c.company)}")
            if (c.jobTitle.isNotBlank()) l("TITLE:${esc(c.jobTitle)}")
            c.phones.forEach { l("TEL;TYPE=${typeOf(it.label, "CELL")}:${it.value}") }
            c.emails.forEach { l("EMAIL;TYPE=${typeOf(it.label, "INTERNET")}:${it.value}") }
            if (c.address.isNotBlank()) l("ADR;TYPE=HOME:;;${esc(c.address)};;;;")
            if (c.website.isNotBlank()) l("URL:${c.website}")
            if (c.birthday > 0) l("BDAY:${Fmt.ld(c.birthday)}")
            c.custom.filter { it.value.isNotBlank() }.forEach { f ->
                when (f.label.lowercase()) {
                    "псевдоним" -> l("NICKNAME:${esc(f.value)}")
                    "адрес" -> l("ADR:;;${esc(f.value)};;;;")
                    "сайт" -> l("URL:${f.value}")
                    else -> l("X-RESLEX-FIELD;X-LABEL=${f.label.replace(Regex("[;:,\"]"), " ")}:${esc(f.value)}")
                }
            }
            if (c.notes.isNotBlank()) l("NOTE:${esc(c.notes)}")
            if (c.group.isNotBlank()) l("CATEGORIES:${esc(c.group)}")
            l("END:VCARD")
        }
    }

    private fun typeOf(label: String, def: String) = when (label.lowercase()) {
        "мобильный" -> "CELL"; "рабочий" -> "WORK"; "домашний" -> "HOME"; "факс" -> "FAX"; "личный" -> "HOME"; else -> def
    }

    private fun labelOf(params: String, phone: Boolean): String {
        val p = params.uppercase()
        return when {
            "CELL" in p -> "Мобильный"; "WORK" in p -> "Рабочий"; "HOME" in p -> if (phone) "Домашний" else "Личный"; "FAX" in p -> "Факс"
            else -> if (phone) "Мобильный" else "Личный"
        }
    }

    private fun decodeQP(s: String, charset: String): String = TextUtil.decodeQuotedPrintable(s, charset)

    fun import(text: String): List<Contact> {
        val out = ArrayList<Contact>()
        // разворачивание строк (включая мягкие переносы quoted-printable)
        val lines = ArrayList<String>()
        for (raw in text.split("\n")) {
            val line = raw.trimEnd('\r')
            // мягкий перенос quoted-printable проверяется первым: продолжение может начинаться с пробела, который является частью текста
            if (lines.isNotEmpty() && lines.last().endsWith("=") && lines.last().substringBefore(':').contains("QUOTED-PRINTABLE", true)) lines[lines.lastIndex] = lines.last().dropLast(1) + line
            else if ((line.startsWith(" ") || line.startsWith("\t")) && lines.isNotEmpty()) lines[lines.lastIndex] = lines.last() + line.substring(1)
            else lines += line
        }
        var c: Contact? = null
        var adrPref = false
        for (line in lines) {
            val colon = line.indexOf(':')
            if (colon < 0) continue
            val head = line.substring(0, colon)
            var value = line.substring(colon + 1)
            val name = head.substringBefore(';').substringAfter('.').uppercase()
            val params = head.substringAfter(';', "")
            if (params.contains("QUOTED-PRINTABLE", true)) {
                val cs = Regex("CHARSET=([\\w-]+)", RegexOption.IGNORE_CASE).find(params)?.groupValues?.get(1) ?: "UTF-8"
                value = decodeQP(value, cs)
            }
            if (name == "BEGIN") { if (value.trim().equals("VCARD", true)) { c = Contact(); adrPref = false }; continue }
            if (name == "END") {
                if (value.trim().equals("VCARD", true)) {
                    c?.let { x -> if (x.fullName.isNotBlank() || x.company.isNotBlank() || x.phones.isNotEmpty() || x.emails.isNotEmpty()) out += x }
                    c = null
                }
                continue
            }
            val cur = c ?: continue
            c = when (name) {
                "N" -> {
                    val p = splitEsc(value)
                    if (p.take(3).all { it.isBlank() }) cur
                    else cur.copy(lastName = p.getOrElse(0) { "" }, firstName = p.getOrElse(1) { "" }, middleName = p.getOrElse(2) { "" })
                }
                "FN" -> if (cur.fullName.isBlank()) cur.copy(firstName = unesc(value).trim()) else cur
                "ORG" -> cur.copy(company = splitEsc(value).filter { it.isNotBlank() }.joinToString(", "))
                "TITLE" -> cur.copy(jobTitle = unesc(value))
                "TEL" -> {
                    val v = value.removePrefix("tel:").trim()
                    if (v.isEmpty() || cur.phones.any { digits(it.value) == digits(v) }) cur else cur.copy(phones = cur.phones + LV(labelOf(params, true), v))
                }
                "EMAIL" -> {
                    val v = value.removePrefix("mailto:").trim()
                    if (v.isEmpty() || cur.emails.any { it.value.equals(v, true) }) cur else cur.copy(emails = cur.emails + LV(labelOf(params, false), v))
                }
                "ADR" -> {
                    val a = splitEsc(value).filter { it.isNotBlank() }.joinToString(", ")
                    val pref = params.contains("PREF", true)
                    when {
                        a.isBlank() -> cur
                        cur.address.isBlank() || (pref && !adrPref) -> { if (pref) adrPref = true; cur.copy(address = a) }
                        else -> cur.copy(custom = cur.custom + LV("Адрес", a))
                    }
                }
                "URL" -> if (cur.website.isBlank()) cur.copy(website = unesc(value)) else cur.copy(custom = cur.custom + LV("Сайт", unesc(value)))
                "NOTE" -> cur.copy(notes = listOf(cur.notes, unesc(value)).filter { it.isNotBlank() }.joinToString("\n"))
                "NICKNAME" -> cur.copy(custom = cur.custom + LV("Псевдоним", unesc(value)))
                "IMPP", "X-SKYPE", "X-TELEGRAM", "X-JABBER", "X-ICQ" -> {
                    val v = unesc(value).substringAfter(':').ifBlank { unesc(value) }
                    val l = if (name == "IMPP") value.substringBefore(':', "IM").replaceFirstChar { it.uppercase() } else name.removePrefix("X-").lowercase().replaceFirstChar { it.uppercase() }
                    cur.copy(custom = cur.custom + LV(l, v))
                }
                "CATEGORIES" -> if (cur.group.isBlank()) cur.copy(group = splitEsc(value.replace(",", ";")).firstOrNull { it.isNotBlank() } ?: "") else cur
                "BDAY" -> cur.copy(birthday = parseBirthday(value))
                "ANNIVERSARY" -> cur.copy(custom = cur.custom + LV("Годовщина", value.trim()))
                "X-RESLEX-FIELD" -> {
                    val lbl = Regex("X-LABEL=([^;]+)", RegexOption.IGNORE_CASE).find(params)?.groupValues?.get(1)?.trim() ?: "Поле"
                    cur.copy(custom = cur.custom + LV(lbl, unesc(value)))
                }
                "UID" -> Ics.idFromUid(value)?.let { cur.copy(id = it) } ?: cur
                else -> cur
            }
        }
        return out
    }

    private fun digits(s: String) = s.filter { it.isDigit() }.takeLast(10)

    /** Дата рождения vCard: 1990-05-12, 19900512, --0512, --05-12, 1990-05-12T00:00:00Z. */
    fun parseBirthday(v0: String): Long {
        val v = v0.trim()
        Regex("^--(\\d{2})-?(\\d{2})").find(v)?.let { m ->
            return runCatching { Fmt.ms(LocalDate.of(2000, m.groupValues[1].toInt(), m.groupValues[2].toInt())) }.getOrDefault(0L)
        }
        Regex("^(\\d{4})-?(\\d{2})-?(\\d{2})").find(v)?.let { m ->
            return runCatching { Fmt.ms(LocalDate.of(m.groupValues[1].toInt(), m.groupValues[2].toInt(), m.groupValues[3].toInt())) }.getOrDefault(0L)
        }
        return CsvImport.parseDate(v)
    }

    private fun splitEsc(v: String): List<String> {
        val res = ArrayList<String>(); val sb = StringBuilder(); var i = 0
        while (i < v.length) {
            val ch = v[i]
            if (ch == '\\' && i + 1 < v.length) { sb.append(ch).append(v[i + 1]); i += 2; continue }
            if (ch == ';') { res += unesc(sb.toString()); sb.clear() } else sb.append(ch)
            i++
        }
        res += unesc(sb.toString())
        return res.map { it.trim() }
    }
}

object Csv {
    private fun q(s: String) = "\"" + s.replace("\"", "\"\"") + "\""

    fun tasks(tasks: List<TaskItem>): String = buildString {
        append("\uFEFF")
        append(listOf("Название", "Статус", "Приоритет", "Выполнено %", "Начало", "Срок", "Заметки", "Теги").joinToString(";") { q(it) }).append("\r\n")
        tasks.forEach { t ->
            append(listOf(t.title, t.status.title, Ui.priorityNames[t.priority], "${t.percent}",
                if (t.start > 0) Fmt.dateTime(t.start) else "", if (t.due > 0) Fmt.dateTime(t.due) else "",
                t.notes, t.tags.joinToString(", ")).joinToString(";") { q(it) }).append("\r\n")
        }
    }

    fun passwords(list: List<PasswordEntry>): String = buildString {
        append("\uFEFF")
        append(listOf("Название", "Группа", "Логин", "Пароль", "URL", "Заметки").joinToString(";") { q(it) }).append("\r\n")
        list.forEach { p -> append(listOf(p.title, p.group, p.login, p.password, p.url, p.notes).joinToString(";") { q(it) }).append("\r\n") }
    }

    fun contacts(list: List<Contact>): String = buildString {
        append("\uFEFF")
        append(listOf("Имя", "Отчество", "Фамилия", "Компания", "Должность", "Телефоны", "E-mail", "Адрес", "Группа", "День рождения").joinToString(";") { q(it) }).append("\r\n")
        list.forEach { c ->
            append(listOf(c.firstName, c.middleName, c.lastName, c.company, c.jobTitle, c.phones.joinToString(", ") { it.value },
                c.emails.joinToString(", ") { it.value }, c.address, c.group, if (c.birthday > 0) Fmt.date(c.birthday) else "").joinToString(";") { q(it) }).append("\r\n")
        }
    }
}

/** Общие подписи, используемые в данных и UI. */
object Ui {
    val priorityNames = listOf("Низкий", "Обычный", "Высокий", "Срочный")
    /** Названия категорий открытой базы (переименовываются в настройках). */
    val categoryNames: List<String> get() = Repo.db.value.categories
    val reminderOptions = listOf(-1 to "Без напоминания", 0 to "В момент начала", 5 to "За 5 минут", 10 to "За 10 минут", 15 to "За 15 минут",
        30 to "За 30 минут", 60 to "За 1 час", 120 to "За 2 часа", 1440 to "За 1 день", 2880 to "За 2 дня", 10080 to "За неделю")
}

/**
 * Импорт из адресной книги Android (ContactsContract).
 *
 * Строки Data всех «сырых» контактов (Google, SIM, мессенджеры…) объединяются по CONTACT_ID —
 * как их показывает приложение «Контакты». Берутся имя, телефоны и e-mail с типами (включая
 * свои подписи), организация и должность, адреса, сайты, заметки, дни рождения и годовщины,
 * псевдонимы, группы и «избранное».
 */
object PhoneContacts {
    private class Acc {
        var first = ""; var middle = ""; var last = ""; var display = ""
        val phones = ArrayList<LV>(); val emails = ArrayList<LV>()
        var company = ""; var title = ""
        var address = ""; var website = ""; var birthday = 0L
        val notes = ArrayList<String>(); val custom = ArrayList<LV>()
        var group = ""; var favorite = false
    }

    private fun phoneLabel(type: Int, custom: String) = when (type) {
        0 -> custom.ifBlank { "Телефон" }
        1 -> "Домашний"; 2 -> "Мобильный"; 3 -> "Рабочий"; 4 -> "Факс (рабочий)"; 5 -> "Факс (домашний)"; 6 -> "Пейджер"
        12 -> "Основной"; 17 -> "Рабочий мобильный"; 10 -> "Телефон компании"; 9 -> "Автомобильный"
        else -> "Телефон"
    }

    private fun emailLabel(type: Int, custom: String) = when (type) {
        0 -> custom.ifBlank { "E-mail" }
        1 -> "Личный"; 2 -> "Рабочий"; 4 -> "Мобильный"
        else -> "E-mail"
    }

    /** Сколько строк при последнем чтении пропущено из-за ошибок (для сообщения пользователю). */
    @Volatile var badRows = 0
        private set

    /** Упрощённое чтение: Contacts.DISPLAY_NAME + Phone.NUMBER. */
    private fun readSimple(cr: ContentResolver, map: LinkedHashMap<Long, Acc>, starred: Set<Long>) {
        runCatching {
            cr.query(ContactsContract.Contacts.CONTENT_URI, arrayOf(ContactsContract.Contacts._ID, ContactsContract.Contacts.DISPLAY_NAME), null, null, null)?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getLong(0)
                    map.getOrPut(id) { Acc().also { it.favorite = id in starred } }.display = runCatching { c.getString(1) }.getOrNull()?.trim().orEmpty()
                }
            }
        }
        runCatching {
            cr.query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(ContactsContract.CommonDataKinds.Phone.CONTACT_ID, ContactsContract.CommonDataKinds.Phone.NUMBER, ContactsContract.CommonDataKinds.Phone.TYPE, ContactsContract.CommonDataKinds.Phone.LABEL),
                null, null, null)?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getLong(0)
                    val num = runCatching { c.getString(1) }.getOrNull()?.trim().orEmpty()
                    if (num.isEmpty()) continue
                    val a = map.getOrPut(id) { Acc().also { it.favorite = id in starred } }
                    val key = num.filter { it.isDigit() }.takeLast(10)
                    if (a.phones.none { it.value.filter { ch -> ch.isDigit() }.takeLast(10) == key })
                        a.phones += LV(phoneLabel(runCatching { c.getInt(2) }.getOrDefault(7), runCatching { c.getString(3) }.getOrNull().orEmpty()), num)
                }
            }
        }
    }

    /** Прошивка Xiaomi (MIUI / HyperOS): у неё свой менеджер разрешений поверх Android. */
    fun isXiaomi(): Boolean {
        val b = (android.os.Build.MANUFACTURER + " " + android.os.Build.BRAND).lowercase()
        return "xiaomi" in b || "redmi" in b || "poco" in b || sysProp("ro.miui.ui.version.name").isNotEmpty()
    }

    private fun sysProp(name: String): String = runCatching {
        Class.forName("android.os.SystemProperties").getMethod("get", String::class.java).invoke(null, name) as? String
    }.getOrNull().orEmpty()

    /** Режим AppOps для чтения контактов: прошивки могут запрещать доступ при формально выданном разрешении. */
    fun appOpMode(ctx: android.content.Context): Int? = runCatching {
        val ops = ctx.getSystemService(android.content.Context.APP_OPS_SERVICE) as android.app.AppOpsManager
        val uid = android.os.Process.myUid()
        if (android.os.Build.VERSION.SDK_INT >= 29) ops.unsafeCheckOpNoThrow(android.app.AppOpsManager.OPSTR_READ_CONTACTS, uid, ctx.packageName)
        else @Suppress("DEPRECATION") ops.checkOpNoThrow(android.app.AppOpsManager.OPSTR_READ_CONTACTS, uid, ctx.packageName)
    }.getOrNull()

    /**
     * Технический отчёт для случая, когда импорт не удался: устройство, разрешение, AppOps и сколько
     * записей отдаёт система на каждом уровне адресной книги. Выполнять не в главном потоке.
     */
    fun diagnose(ctx: android.content.Context): String = buildString {
        val cr = ctx.contentResolver
        val b = android.os.Build.VERSION.SDK_INT
        appendLine("Устройство: ${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}, Android ${android.os.Build.VERSION.RELEASE} (API $b)")
        val miui = sysProp("ro.miui.ui.version.name"); val hyper = sysProp("ro.mi.os.version.name")
        if (miui.isNotEmpty() || hyper.isNotEmpty()) appendLine("Прошивка: " + listOf(miui.takeIf { it.isNotEmpty() }?.let { "MIUI $it" }, hyper.takeIf { it.isNotEmpty() }?.let { "HyperOS $it" }).filterNotNull().joinToString(", "))
        val granted = androidx.core.content.ContextCompat.checkSelfPermission(ctx, android.Manifest.permission.READ_CONTACTS) == android.content.pm.PackageManager.PERMISSION_GRANTED
        appendLine("Разрешение «Контакты»: " + if (granted) "выдано" else "НЕ выдано")
        appendLine("AppOps: " + when (appOpMode(ctx)) {
            android.app.AppOpsManager.MODE_ALLOWED -> "разрешено"
            android.app.AppOpsManager.MODE_IGNORED -> "ЗАПРЕЩЕНО (ignore)"
            android.app.AppOpsManager.MODE_ERRORED -> "ЗАПРЕЩЕНО (error)"
            android.app.AppOpsManager.MODE_DEFAULT -> "по умолчанию"
            4 -> "только когда приложение на экране"
            null -> "не удалось узнать"
            else -> "режим ${appOpMode(ctx)}"
        })
        fun count(uri: android.net.Uri, sel: String? = null): String = runCatching {
            cr.query(uri, arrayOf(android.provider.BaseColumns._ID), sel, null, null)?.use { it.count.toString() } ?: "нет ответа"
        }.getOrElse { "ошибка ${it.javaClass.simpleName}" }
        appendLine("Контактов: ${count(ContactsContract.Contacts.CONTENT_URI)}, записей аккаунтов: ${count(ContactsContract.RawContacts.CONTENT_URI, "${ContactsContract.RawContacts.DELETED}=0")}, строк данных: ${count(ContactsContract.Data.CONTENT_URI)}")
        runCatching {
            cr.query(ContactsContract.RawContacts.CONTENT_URI, arrayOf(ContactsContract.RawContacts.ACCOUNT_TYPE), "${ContactsContract.RawContacts.DELETED}=0", null, null)?.use { c ->
                val m = java.util.TreeMap<String, Int>()
                while (c.moveToNext()) { val t = runCatching { c.getString(0) }.getOrNull()?.ifBlank { null } ?: "на телефоне"; m[t] = (m[t] ?: 0) + 1 }
                if (m.isNotEmpty()) appendLine("Где хранятся: " + m.entries.joinToString { "${it.key} — ${it.value}" })
            }
        }
        append("Приложение: ${runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull().orEmpty()}")
    }

    /** Все контакты телефона. Выполнять не в главном потоке. */
    fun read(cr: ContentResolver): List<Contact> {
        // пользовательские группы (системные «Мои контакты», «Избранное» и т. п. пропускаются)
        val groups = HashMap<Long, String>()
        runCatching {
            cr.query(
                ContactsContract.Groups.CONTENT_URI,
                arrayOf(ContactsContract.Groups._ID, ContactsContract.Groups.TITLE, ContactsContract.Groups.SYSTEM_ID, ContactsContract.Groups.DELETED),
                null, null, null,
            )?.use { c ->
                while (c.moveToNext()) {
                    if (c.getInt(3) != 0 || !c.isNull(2)) continue
                    val t = c.getString(1)?.trim().orEmpty()
                    if (t.isNotEmpty()) groups[c.getLong(0)] = t
                }
            }
        }
        badRows = 0
        val starred = HashSet<Long>()
        runCatching {
            cr.query(ContactsContract.Contacts.CONTENT_URI, arrayOf(ContactsContract.Contacts._ID), "${ContactsContract.Contacts.STARRED}=1", null, null)
                ?.use { c -> while (c.moveToNext()) starred += c.getLong(0) }
        }
        val map = LinkedHashMap<Long, Acc>()
        val proj = arrayOf(
            ContactsContract.Data.CONTACT_ID, ContactsContract.Data.MIMETYPE, ContactsContract.Data.DATA1,
            ContactsContract.Data.DATA2, ContactsContract.Data.DATA3, ContactsContract.Data.DATA4, ContactsContract.Data.DATA5,
        )
        val mimes = listOf(
            ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Phone.CONTENT_ITEM_TYPE,
            ContactsContract.CommonDataKinds.Email.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Organization.CONTENT_ITEM_TYPE,
            ContactsContract.CommonDataKinds.StructuredPostal.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Note.CONTENT_ITEM_TYPE,
            ContactsContract.CommonDataKinds.Website.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Nickname.CONTENT_ITEM_TYPE,
            ContactsContract.CommonDataKinds.SipAddress.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Relation.CONTENT_ITEM_TYPE,
            ContactsContract.CommonDataKinds.Event.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.GroupMembership.CONTENT_ITEM_TYPE,
        )
        // Только известные типы строк: сторонние приложения (мессенджеры, прошивки) кладут в DATA1…DATA5 двоичные данные,
        // на которых Cursor.getString падает. Ячейки читаются безопасно, ошибка в одной строке не прерывает импорт.
        val sel = "${ContactsContract.Data.MIMETYPE} IN (${mimes.joinToString(",") { "?" }})"
        fun str(c: android.database.Cursor, i: Int): String = runCatching {
            when (c.getType(i)) {
                android.database.Cursor.FIELD_TYPE_STRING, android.database.Cursor.FIELD_TYPE_INTEGER, android.database.Cursor.FIELD_TYPE_FLOAT -> c.getString(i)?.trim().orEmpty()
                else -> ""
            }
        }.getOrDefault("")
        val cursor = runCatching {
            cr.query(ContactsContract.Data.CONTENT_URI, proj, sel, mimes.toTypedArray(),
                "${ContactsContract.Data.CONTACT_ID}, ${ContactsContract.Data.IS_SUPER_PRIMARY} DESC, ${ContactsContract.Data.IS_PRIMARY} DESC")
        }.recoverCatching {
            // некоторые прошивки не поддерживают сортировку по IS_SUPER_PRIMARY
            cr.query(ContactsContract.Data.CONTENT_URI, proj, sel, mimes.toTypedArray(), null)
        }.getOrThrow()
        cursor?.use { cur ->
            while (cur.moveToNext()) try {
                val id = cur.getLong(0)
                val mime = str(cur, 1)
                if (mime.isEmpty()) continue
                val d1 = str(cur, 2)
                val d2 = str(cur, 3)
                val d3 = str(cur, 4)
                val d4 = str(cur, 5)
                val d5 = str(cur, 6)
                val a = map.getOrPut(id) { Acc().also { it.favorite = id in starred } }
                when (mime) {
                    ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE -> {
                        // у разных аккаунтов имя может быть заполнено по-разному: берём первые непустые части
                        if (a.first.isEmpty()) a.first = d2
                        if (a.last.isEmpty()) a.last = d3
                        if (a.middle.isEmpty()) a.middle = d5
                        if (a.display.isEmpty()) a.display = d1
                    }
                    ContactsContract.CommonDataKinds.Phone.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) {
                        val key = d1.filter { it.isDigit() }.takeLast(10)
                        if (a.phones.none { it.value.filter { ch -> ch.isDigit() }.takeLast(10) == key }) a.phones += LV(phoneLabel(d2.toIntOrNull() ?: 7, d3), d1)
                    }
                    ContactsContract.CommonDataKinds.Email.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) {
                        if (a.emails.none { it.value.equals(d1, true) }) a.emails += LV(emailLabel(d2.toIntOrNull() ?: 3, d3), d1)
                    }
                    ContactsContract.CommonDataKinds.Organization.CONTENT_ITEM_TYPE -> {
                        if (a.company.isEmpty()) a.company = listOf(d1, d5).filter { it.isNotEmpty() }.joinToString(", ")
                        if (a.title.isEmpty()) a.title = d4
                    }
                    ContactsContract.CommonDataKinds.StructuredPostal.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) {
                        if (a.address.isEmpty()) a.address = d1.replace('\n', ' ').replace(Regex("\\s+"), " ")
                        else if (a.address != d1) a.custom += LV("Адрес", d1.replace('\n', ' '))
                    }
                    ContactsContract.CommonDataKinds.Note.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty() && d1 !in a.notes) a.notes += d1
                    ContactsContract.CommonDataKinds.Website.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) {
                        if (a.website.isEmpty()) a.website = d1 else if (a.website != d1) a.custom += LV("Сайт", d1)
                    }
                    ContactsContract.CommonDataKinds.Nickname.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) a.custom += LV("Псевдоним", d1)
                    ContactsContract.CommonDataKinds.SipAddress.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) a.custom += LV("SIP", d1)
                    ContactsContract.CommonDataKinds.Relation.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) a.custom += LV(d3.ifBlank { "Родственник" }, d1)
                    ContactsContract.CommonDataKinds.Event.CONTENT_ITEM_TYPE -> if (d1.isNotEmpty()) when (d2) {
                        "3" -> if (a.birthday == 0L) a.birthday = Vcf.parseBirthday(d1)
                        "1" -> a.custom += LV("Годовщина", d1)
                        else -> a.custom += LV(d3.ifBlank { "Дата" }, d1)
                    }
                    ContactsContract.CommonDataKinds.GroupMembership.CONTENT_ITEM_TYPE ->
                        if (a.group.isEmpty()) d1.toLongOrNull()?.let { groups[it] }?.let { a.group = it }
                }
            } catch (e: RuntimeException) {
                badRows++
            }
        }
        // запасной путь: таблица Data недоступна или пуста — хотя бы имена и телефоны
        if (map.isEmpty()) readSimple(cr, map, starred)
        return map.values.mapNotNull { a ->
            var first = a.first; val last = a.last
            if (first.isEmpty() && last.isEmpty() && a.display.isNotEmpty() && a.display.filter { it.isDigit() }.length < a.display.length / 2) first = a.display
            val c = Contact(
                firstName = first, middleName = a.middle, lastName = last,
                company = a.company, jobTitle = a.title, phones = a.phones.toList(), emails = a.emails.toList(),
                address = a.address, website = a.website, birthday = a.birthday,
                notes = a.notes.joinToString("\n"), custom = a.custom.distinct(), group = a.group.ifBlank { "Телефон" }, favorite = a.favorite,
            )
            ImportMerge.repairContact(c).takeIf { it.fullName.isNotBlank() || it.company.isNotBlank() || it.phones.isNotEmpty() || it.emails.isNotEmpty() }
        }
    }
}
