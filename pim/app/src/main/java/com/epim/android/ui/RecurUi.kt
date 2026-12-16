package com.epim.android.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.epim.android.data.*
import java.time.DayOfWeek

fun Event.withRecur(s: RecurSpec): Event = copy(
    recurrence = s.freq, recurInterval = s.interval, recurDays = s.days, recurNth = s.nth, recurUntil = s.until,
    recurExceptions = s.exceptions.sorted(),
)

fun TaskItem.withRecur(s: RecurSpec): TaskItem = copy(
    recurrence = s.freq, recurInterval = s.interval, recurDays = s.days, recurNth = s.nth, recurUntil = s.until,
)

private val wdNames = listOf("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс")

/**
 * Редактор правила повторения как в EssentialPIM: частота, «каждые N», дни недели,
 * «во 2-й вторник» / «в последнюю пятницу», «до даты» и пропущенные даты (исключения).
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RecurrenceEditor(baseMs: Long, spec: RecurSpec, onChange: (RecurSpec) -> Unit, allowExceptions: Boolean) {
    val base = Fmt.ld(if (baseMs > 0) baseMs else now())
    Dropdown("Повторение", Recurrence.entries.map { it.title }, spec.freq.ordinal, { i ->
        val f = Recurrence.entries[i]
        onChange(spec.copy(freq = f, days = if (f == Recurrence.WEEKLY) spec.days else 0, nth = if (f == Recurrence.MONTHLY || f == Recurrence.YEARLY) spec.nth else 0))
    })
    if (spec.isNone) return
    var intervalText by remember(spec.freq) { mutableStateOf(spec.interval.toString()) }
    LaunchedEffect(spec.interval) { if (intervalText.toIntOrNull() != spec.interval && intervalText.isNotEmpty()) intervalText = spec.interval.toString() }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Каждые")
        OutlinedTextField(
            intervalText,
            { v ->
                val t = v.filter { it.isDigit() }.take(3)
                intervalText = t
                t.toIntOrNull()?.takeIf { it >= 1 }?.let { onChange(spec.copy(interval = it)) }
            },
            singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.width(84.dp),
        )
        val n = spec.interval
        Text(
            when (spec.freq) {
                Recurrence.DAILY -> Recur.plural(n, "день", "дня", "дней")
                Recurrence.WEEKLY -> Recur.plural(n, "неделю", "недели", "недель")
                Recurrence.MONTHLY -> Recur.plural(n, "месяц", "месяца", "месяцев")
                Recurrence.YEARLY -> Recur.plural(n, "год", "года", "лет")
                Recurrence.NONE -> ""
            }
        )
    }
    when (spec.freq) {
        Recurrence.WEEKLY -> {
            Text("По дням недели", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            val effective = if (spec.days == 0) Recur.dayBit(base.dayOfWeek) else spec.days
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                DayOfWeek.entries.forEach { d ->
                    val on = effective and Recur.dayBit(d) != 0
                    FilterChip(
                        selected = on,
                        onClick = {
                            val m = effective xor Recur.dayBit(d)
                            onChange(spec.copy(days = if (m == 0) Recur.dayBit(base.dayOfWeek) else m))
                        },
                        label = { Text(wdNames[d.value - 1]) },
                    )
                }
            }
        }
        Recurrence.MONTHLY, Recurrence.YEARLY -> {
            val nth = Recur.nthOf(base)
            val opts = ArrayList<Pair<Int, String>>()
            opts += 0 to (if (spec.freq == Recurrence.MONTHLY) "${base.dayOfMonth}-го числа" else Fmt.dayMonth(base))
            if (nth <= 4) opts += nth to Recur.nthLabel(base, nth).replaceFirstChar { it.uppercase() }
            if (Recur.isLastOfMonth(base)) opts += Recur.LAST to Recur.nthLabel(base, Recur.LAST).replaceFirstChar { it.uppercase() }
            if (opts.none { it.first == spec.nth }) opts += spec.nth to Recur.nthLabel(base, spec.nth).replaceFirstChar { it.uppercase() }
            val idx = opts.indexOfFirst { it.first == spec.nth }.coerceAtLeast(0)
            Dropdown("День", opts.map { it.second }, idx, { onChange(spec.copy(nth = opts[it].first)) })
        }
        else -> {}
    }
    DateTimeField("Повторять до", spec.until, { onChange(spec.copy(until = it)) }, withTime = false, clearable = true)
    if (allowExceptions) {
        if (spec.exceptions.isNotEmpty()) {
            Text("Пропущенные даты", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                spec.exceptions.sorted().forEach { d ->
                    InputChip(
                        selected = false,
                        onClick = { onChange(spec.copy(exceptions = spec.exceptions - d)) },
                        label = { Text(Fmt.date(d)) },
                        trailingIcon = { Icon(Icons.Filled.Close, "Вернуть", Modifier.size(16.dp)) },
                    )
                }
            }
        }
        DateTimeField("Пропустить дату…", 0L, { d -> if (d > 0) onChange(spec.copy(exceptions = spec.exceptions + Fmt.startOfDay(d))) }, withTime = false)
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Filled.Repeat, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(6.dp))
        Text(Recur.describe(baseMs, spec), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
    }
}
