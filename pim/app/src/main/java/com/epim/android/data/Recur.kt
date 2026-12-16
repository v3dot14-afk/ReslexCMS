package com.epim.android.data

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters

/**
 * Правило повторения в стиле EssentialPIM / iCalendar RRULE:
 * частота, интервал («каждые 2 недели»), дни недели («по пн и ср»),
 * N-й день недели месяца («во 2-й вторник», «в последнюю пятницу»), «до даты», исключения.
 */
data class RecurSpec(
    val freq: Recurrence,
    val interval: Int = 1,
    /** бит (DayOfWeek.value - 1) */
    val days: Int = 0,
    /** 0 — по числу; 1..4 — N-й день недели; 5 — последний */
    val nth: Int = 0,
    val until: Long = 0L,
    val exceptions: Set<Long> = emptySet(),
) {
    val isNone: Boolean get() = freq == Recurrence.NONE
}

val Event.recurSpec: RecurSpec get() = RecurSpec(recurrence, recurInterval.coerceAtLeast(1), recurDays, recurNth, recurUntil, recurExceptions.toSet())
val TaskItem.recurSpec: RecurSpec get() = RecurSpec(recurrence, recurInterval.coerceAtLeast(1), recurDays, recurNth, recurUntil)

object Recur {
    const val LAST = 5

    fun dayBit(d: DayOfWeek): Int = 1 shl (d.value - 1)
    fun daysOf(mask: Int): List<DayOfWeek> = DayOfWeek.entries.filter { mask and dayBit(it) != 0 }

    /** N-й (1..4) или последний (5) день недели dow в месяце, где лежит date. */
    fun nthWeekday(year: Int, month: Int, dow: DayOfWeek, nth: Int): LocalDate? {
        val first = LocalDate.of(year, month, 1)
        return if (nth >= LAST) first.with(TemporalAdjusters.lastInMonth(dow))
        else first.with(TemporalAdjusters.dayOfWeekInMonth(nth, dow)).takeIf { it.monthValue == month }
    }

    /** Номер вхождения дня недели в месяце: 1..4, 5 — если это последний такой день. */
    fun nthOf(d: LocalDate): Int = (d.dayOfMonth - 1) / 7 + 1
    fun isLastOfMonth(d: LocalDate): Boolean = d.plusDays(7).monthValue != d.monthValue

    /**
     * Даты вхождений (в порядке возрастания) для периода с номером k (k = 0 — период начала).
     * Даты раньше base отбрасываются.
     */
    private fun datesInPeriod(base: LocalDate, s: RecurSpec, k: Long): List<LocalDate> {
        val step = k * s.interval
        return when (s.freq) {
            Recurrence.NONE -> if (k == 0L) listOf(base) else emptyList()
            Recurrence.DAILY -> listOf(base.plusDays(step))
            Recurrence.WEEKLY -> {
                val days = if (s.days == 0) listOf(base.dayOfWeek) else daysOf(s.days)
                val monday = base.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).plusWeeks(step)
                days.map { monday.plusDays((it.value - 1).toLong()) }.filter { !it.isBefore(base) }.sorted()
            }
            Recurrence.MONTHLY -> {
                val m = base.withDayOfMonth(1).plusMonths(step)
                val d = if (s.nth == 0) base.plusMonths(step) else nthWeekday(m.year, m.monthValue, base.dayOfWeek, s.nth)
                listOfNotNull(d?.takeIf { !it.isBefore(base) })
            }
            Recurrence.YEARLY -> {
                val y = base.year + step.toInt()
                val d = if (s.nth == 0) base.plusYears(step) else nthWeekday(y, base.monthValue, base.dayOfWeek, s.nth)
                listOfNotNull(d?.takeIf { !it.isBefore(base) })
            }
        }
    }

    private fun periodDays(s: RecurSpec): Long = when (s.freq) {
        Recurrence.DAILY -> 1L
        Recurrence.WEEKLY -> 7L
        Recurrence.MONTHLY -> 28L
        Recurrence.YEARLY -> 365L
        Recurrence.NONE -> 1L
    } * s.interval

    /**
     * Начала вхождений повторяющегося элемента, пересекающихся с [from, to).
     * baseMs — начало первого вхождения, dur — длительность.
     */
    fun starts(baseMs: Long, s: RecurSpec, from: Long, to: Long, dur: Long): List<Long> {
        val out = ArrayList<Long>()
        if (s.isNone) {
            if (baseMs < to && maxOf(baseMs + dur, baseMs + 1) > from) out += baseMs
            return out
        }
        val zone = Fmt.zone
        val baseZ = Instant.ofEpochMilli(baseMs).atZone(zone)
        val base = baseZ.toLocalDate()
        val time: LocalTime = baseZ.toLocalTime()
        val untilEnd = if (s.until > 0) Fmt.addDays(s.until, 1) else Long.MAX_VALUE
        // с какого периода начинать: с запасом назад на длительность события
        val fromDate = Fmt.ld(from - dur).minusDays(1)
        val skipDays = ChronoUnit.DAYS.between(base, fromDate)
        var k = if (skipDays > 0) (skipDays / periodDays(s) - 1).coerceAtLeast(0) else 0L
        var guard = 0
        loop@ while (guard++ < 5000) {
            val dates = datesInPeriod(base, s, k)
            for (d in dates) {
                val st = d.atTime(time).atZone(zone).toInstant().toEpochMilli()
                if (st >= to || st >= untilEnd) break@loop
                if (Fmt.ms(d) in s.exceptions) continue
                if (maxOf(st + dur, st + 1) > from) out += st
            }
            // месяцы без N-го дня недели и т. п. дают пустые периоды — идём дальше
            if (dates.isEmpty() && k > 0 && s.freq != Recurrence.MONTHLY && s.freq != Recurrence.YEARLY) break
            k++
        }
        return out
    }

    /** Первое вхождение строго после afterMs (для следующего экземпляра повторяющейся задачи). */
    fun next(baseMs: Long, s: RecurSpec, afterMs: Long): Long? {
        if (s.isNone) return null
        var from = afterMs + 1
        repeat(6) {
            val horizon = from + periodDays(s) * Fmt.DAY * 3 + 8 * Fmt.DAY
            starts(baseMs, s, from, horizon, 0L).firstOrNull { it > afterMs }?.let { return it }
            if (s.until > 0 && horizon > Fmt.addDays(s.until, 1)) return null
            from = horizon
        }
        return null
    }

    private val wdAcc = listOf("понедельник", "вторник", "среду", "четверг", "пятницу", "субботу", "воскресенье")
    private val wdShort = listOf("пн", "вт", "ср", "чт", "пт", "сб", "вс")

    fun nthLabel(d: LocalDate, nth: Int): String {
        val w = d.dayOfWeek
        val fem = w == DayOfWeek.WEDNESDAY || w == DayOfWeek.FRIDAY || w == DayOfWeek.SATURDAY
        val n = when (nth) {
            LAST -> if (fem) "последнюю" else if (w == DayOfWeek.SUNDAY) "последнее" else "последний"
            else -> "$nth-" + if (fem) "ю" else if (w == DayOfWeek.SUNDAY) "е" else "й"
        }
        val prep = if (w == DayOfWeek.TUESDAY) "во" else "в"
        return "$prep $n ${wdAcc[w.value - 1]}"
    }

    /** Человекочитаемое описание: «Каждые 2 недели: пн, ср, до 31 дек 2026». */
    fun describe(baseMs: Long, s: RecurSpec): String {
        if (s.isNone) return Recurrence.NONE.title
        val base = if (baseMs > 0) Fmt.ld(baseMs) else LocalDate.now()
        val n = s.interval
        val head = when (s.freq) {
            Recurrence.DAILY -> if (n == 1) "Каждый день" else "Каждые $n ${plural(n, "день", "дня", "дней")}"
            Recurrence.WEEKLY -> if (n == 1) "Каждую неделю" else "Каждые $n ${plural(n, "неделю", "недели", "недель")}"
            Recurrence.MONTHLY -> if (n == 1) "Каждый месяц" else "Каждые $n ${plural(n, "месяц", "месяца", "месяцев")}"
            Recurrence.YEARLY -> if (n == 1) "Каждый год" else "Каждые $n ${plural(n, "год", "года", "лет")}"
            Recurrence.NONE -> ""
        }
        val detail = when (s.freq) {
            Recurrence.WEEKLY -> (if (s.days == 0) listOf(base.dayOfWeek) else daysOf(s.days)).joinToString(", ") { wdShort[it.value - 1] }
            Recurrence.MONTHLY -> if (s.nth == 0) "${base.dayOfMonth}-го числа" else nthLabel(base, s.nth)
            Recurrence.YEARLY -> if (s.nth == 0) Fmt.dayMonth(base) else nthLabel(base, s.nth) + " " + genMonth(base.monthValue)
            else -> ""
        }
        val tail = buildString {
            if (s.until > 0) append(", до ${Fmt.date(s.until)}")
            if (s.exceptions.isNotEmpty()) append(", пропусков: ${s.exceptions.size}")
        }
        return head + (if (detail.isNotEmpty()) ": $detail" else "") + tail
    }

    private fun genMonth(m: Int) = listOf("января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря")[m - 1]

    fun plural(n: Int, one: String, few: String, many: String): String {
        val a = n % 100
        val b = n % 10
        return when {
            a in 11..14 -> many
            b == 1 -> one
            b in 2..4 -> few
            else -> many
        }
    }

    // ---------- iCalendar RRULE ----------

    private val icsDays = listOf("MO", "TU", "WE", "TH", "FR", "SA", "SU")

    /** Тело RRULE без префикса «RRULE:» (UNTIL добавляет вызывающий код). */
    fun toRRule(baseMs: Long, s: RecurSpec): String {
        val base = Fmt.ld(baseMs)
        val parts = ArrayList<String>()
        parts += "FREQ=" + s.freq.name
        if (s.interval > 1) parts += "INTERVAL=${s.interval}"
        when (s.freq) {
            Recurrence.WEEKLY -> if (s.days != 0) parts += "BYDAY=" + daysOf(s.days).joinToString(",") { icsDays[it.value - 1] }
            Recurrence.MONTHLY, Recurrence.YEARLY -> if (s.nth != 0) {
                parts += "BYDAY=" + (if (s.nth >= LAST) "-1" else "${s.nth}") + icsDays[base.dayOfWeek.value - 1]
                if (s.freq == Recurrence.YEARLY) parts += "BYMONTH=${base.monthValue}"
            }
            else -> {}
        }
        return parts.joinToString(";")
    }

    /** Разбор RRULE: частота, интервал, дни, N-й день. */
    fun parseRRule(rule: String): RecurSpec {
        val m = rule.split(';').mapNotNull { p -> p.split('=', limit = 2).takeIf { it.size == 2 }?.let { it[0].uppercase() to it[1] } }.toMap()
        val freq = when (m["FREQ"]?.uppercase()) {
            "DAILY" -> Recurrence.DAILY; "WEEKLY" -> Recurrence.WEEKLY; "MONTHLY" -> Recurrence.MONTHLY; "YEARLY" -> Recurrence.YEARLY
            else -> Recurrence.NONE
        }
        val interval = m["INTERVAL"]?.toIntOrNull()?.coerceIn(1, 999) ?: 1
        var days = 0
        var nth = 0
        m["BYDAY"]?.split(',')?.forEach { tok ->
            val t = tok.trim().uppercase()
            val code = t.takeLast(2)
            val idx = icsDays.indexOf(code)
            if (idx >= 0) {
                val num = t.dropLast(2).toIntOrNull()
                if (num != null && freq != Recurrence.WEEKLY) nth = if (num < 0) LAST else num.coerceIn(1, 4)
                else days = days or (1 shl idx)
            }
        }
        if (nth == 0 && m["BYSETPOS"] != null) nth = m["BYSETPOS"]!!.toIntOrNull()?.let { if (it < 0) LAST else it.coerceIn(1, 4) } ?: 0
        return RecurSpec(freq, interval, if (freq == Recurrence.WEEKLY) days else 0, nth)
    }
}
