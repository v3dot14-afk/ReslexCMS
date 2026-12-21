package io.github.reslex.pim.data

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

object Fmt {
    val ru: Locale = Locale("ru", "RU")
    const val HOUR = 3_600_000L
    const val DAY = 86_400_000L
    val zone: ZoneId get() = ZoneId.systemDefault()

    private val monthsNom = listOf("Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь")
    private val monthsGen = listOf("января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря")
    private val monthsShort = listOf("янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек")
    private val wdShort = listOf("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс")
    private val wdFull = listOf("Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье")

    fun ld(ms: Long): LocalDate = Instant.ofEpochMilli(ms).atZone(zone).toLocalDate()
    fun ldt(ms: Long): LocalDateTime = Instant.ofEpochMilli(ms).atZone(zone).toLocalDateTime()
    fun ms(d: LocalDate): Long = d.atStartOfDay(zone).toInstant().toEpochMilli()
    fun ms(d: LocalDateTime): Long = d.atZone(zone).toInstant().toEpochMilli()
    fun startOfDay(ms: Long) = ms(ld(ms))
    fun addDays(ms: Long, n: Long) = ms(ld(ms).plusDays(n))
    fun today() = startOfDay(now())

    fun monthName(m: Int) = monthsNom[m - 1]
    fun monthYear(d: LocalDate) = "${monthsNom[d.monthValue - 1]} ${d.year}"
    fun wdShort(d: DayOfWeek) = wdShort[d.value - 1]
    fun wdFull(d: DayOfWeek) = wdFull[d.value - 1]

    fun time(ms: Long): String = ldt(ms).format(DateTimeFormatter.ofPattern("HH:mm"))
    fun date(ms: Long): String { val d = ld(ms); return "${d.dayOfMonth} ${monthsShort[d.monthValue - 1]} ${d.year}" }
    fun dayMonth(ms: Long): String { val d = ld(ms); return "${d.dayOfMonth} ${monthsGen[d.monthValue - 1]}" }
    fun dayMonth(d: LocalDate): String = "${d.dayOfMonth} ${monthsGen[d.monthValue - 1]}"
    fun dateLong(d: LocalDate): String = "${wdFull(d.dayOfWeek)}, ${d.dayOfMonth} ${monthsGen[d.monthValue - 1]} ${d.year}"
    fun dateTime(ms: Long) = "${date(ms)}, ${time(ms)}"

    fun relativeDay(ms: Long): String {
        val d = ld(ms); val t = LocalDate.now(zone)
        return when (d) {
            t -> "Сегодня"
            t.plusDays(1) -> "Завтра"
            t.minusDays(1) -> "Вчера"
            else -> if (d.year == t.year) "${wdShort(d.dayOfWeek)}, ${dayMonth(d)}" else date(ms)
        }
    }

    fun smart(ms: Long): String {
        val d = ld(ms)
        return if (d == LocalDate.now(zone)) time(ms) else if (d.year == LocalDate.now(zone).year) "${d.dayOfMonth} ${monthsShort[d.monthValue - 1]}" else date(ms)
    }

    fun weekStart(d: LocalDate): LocalDate {
        val first = if (Prefs.weekMon) DayOfWeek.MONDAY else DayOfWeek.SUNDAY
        var x = d
        while (x.dayOfWeek != first) x = x.minusDays(1)
        return x
    }

    fun weekDays(): List<DayOfWeek> = if (Prefs.weekMon) DayOfWeek.entries.toList()
    else listOf(DayOfWeek.SUNDAY) + DayOfWeek.entries.take(6)
}

/** Вхождение события (с учётом повторений). */
data class Occ(val event: Event, val start: Long, val end: Long) {
    val key: String get() = "${event.id}@$start"
}

object Cal {
    fun occurrences(events: List<Event>, from: Long, to: Long): List<Occ> {
        val out = ArrayList<Occ>()
        for (e in events) {
            if (e.deletedAt != 0L) continue
            val dur = (e.end - e.start).coerceAtLeast(0L)
            if (e.recurrence == Recurrence.NONE) {
                if (e.start < to && maxOf(e.end, e.start + 1) > from) out += Occ(e, e.start, e.start + dur)
                continue
            }
            for (st in Recur.starts(e.start, e.recurSpec, from, to, dur)) out += Occ(e, st, st + dur)
        }
        out.sortWith(compareBy<Occ>({ !it.event.allDay }, { it.start }))
        return out
    }

    fun nextBirthday(birthday: Long, from: LocalDate = LocalDate.now(Fmt.zone)): LocalDate? {
        if (birthday == 0L) return null
        val b = Fmt.ld(birthday)
        var d = runCatching { b.withYear(from.year) }.getOrElse { LocalDate.of(from.year, 3, 1) }
        if (d.isBefore(from)) d = runCatching { b.withYear(from.year + 1) }.getOrElse { LocalDate.of(from.year + 1, 3, 1) }
        return d
    }
}
