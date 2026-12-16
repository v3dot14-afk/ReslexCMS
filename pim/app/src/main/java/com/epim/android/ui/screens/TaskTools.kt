package com.epim.android.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.epim.android.data.*
import com.epim.android.ui.*
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import com.epim.android.ui.theme.ButtonShape

/**
 * Расширенный фильтр задач (несколько условий сразу, как «Фильтр» в EssentialPIM):
 * категории, приоритеты, статусы, срок и теги. Пустое множество — без ограничения.
 */
data class TaskFilter(
    val categories: Set<Int> = emptySet(),
    val priorities: Set<Int> = emptySet(),
    val statuses: Set<TaskStatus> = emptySet(),
    /** 0 любой, 1 без срока, 2 просрочен, 3 сегодня, 4 эта неделя, 5 этот месяц, 6 период */
    val due: Int = 0,
    val dueFrom: Long = 0L,
    val dueTo: Long = 0L,
    val tags: Set<String> = emptySet(),
    /** true — все выбранные теги, false — любой из них */
    val allTags: Boolean = false,
) {
    val isEmpty: Boolean get() = categories.isEmpty() && priorities.isEmpty() && statuses.isEmpty() && due == 0 && tags.isEmpty()
    val count: Int get() = listOf(categories.isNotEmpty(), priorities.isNotEmpty(), statuses.isNotEmpty(), due != 0, tags.isNotEmpty()).count { it }

    fun matches(t: TaskItem): Boolean {
        if (categories.isNotEmpty() && t.category !in categories) return false
        if (priorities.isNotEmpty() && t.priority !in priorities) return false
        if (statuses.isNotEmpty() && t.status !in statuses) return false
        if (due != 0) {
            val today = Fmt.today()
            val ok = when (due) {
                1 -> t.due == 0L
                2 -> !t.done && t.due in 1 until today
                3 -> t.due in today until Fmt.addDays(today, 1)
                4 -> { val ws = Fmt.ms(Fmt.weekStart(LocalDate.now(Fmt.zone))); t.due in ws until Fmt.addDays(ws, 7) }
                5 -> { val ms = Fmt.ms(LocalDate.now(Fmt.zone).withDayOfMonth(1)); t.due in ms until Fmt.ms(LocalDate.now(Fmt.zone).withDayOfMonth(1).plusMonths(1)) }
                6 -> t.due in dueFrom until Fmt.addDays(maxOf(dueFrom, dueTo), 1)
                else -> true
            }
            if (!ok) return false
        }
        if (tags.isNotEmpty()) {
            val has = t.tags.map { tagKey(it) }.toSet()
            val want = tags.map { tagKey(it) }
            if (allTags && !want.all { it in has }) return false
            if (!allTags && want.none { it in has }) return false
        }
        return true
    }

    fun toJson(): String = JSONObject().apply {
        put("c", JSONArray(categories.toList())); put("p", JSONArray(priorities.toList())); put("s", JSONArray(statuses.map { it.name }))
        put("d", due); put("df", dueFrom); put("dt", dueTo); put("t", JSONArray(tags.toList())); put("at", allTags)
    }.toString()

    companion object {
        val dueNames = listOf("Любой срок", "Без срока", "Просроченные", "Сегодня", "Эта неделя", "Этот месяц", "Период…")

        fun fromJson(s: String): TaskFilter = runCatching {
            if (s.isBlank()) return TaskFilter()
            val o = JSONObject(s)
            fun ints(k: String) = o.optJSONArray(k)?.let { a -> (0 until a.length()).map { a.getInt(it) }.toSet() } ?: emptySet()
            fun strs(k: String) = o.optJSONArray(k)?.let { a -> (0 until a.length()).map { a.getString(it) }.toSet() } ?: emptySet()
            TaskFilter(ints("c"), ints("p"), strs("s").mapNotNull { n -> TaskStatus.entries.find { it.name == n } }.toSet(),
                o.optInt("d"), o.optLong("df"), o.optLong("dt"), strs("t"), o.optBoolean("at"))
        }.getOrDefault(TaskFilter())
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TaskFilterDialog(initial: TaskFilter, onApply: (TaskFilter) -> Unit, onDismiss: () -> Unit) {
    var f by remember { mutableStateOf(initial) }
    val db = Repo.db.value
    val tags = remember { db.tasks.alive().flatMap { it.tags }.map { db.tagInfo[tagKey(it)]?.name ?: it }.distinctBy { tagKey(it) }.sortedWith(String.CASE_INSENSITIVE_ORDER) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Фильтр задач") },
        text = {
            Column(Modifier.heightIn(max = 520.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Все условия должны выполняться одновременно.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("Категория", style = MaterialTheme.typography.labelLarge)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    db.categories.forEachIndexed { i, n ->
                        FilterChip(i in f.categories, { f = f.copy(categories = if (i in f.categories) f.categories - i else f.categories + i) }, label = { Text(n) })
                    }
                }
                Text("Приоритет", style = MaterialTheme.typography.labelLarge)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Ui.priorityNames.forEachIndexed { i, n ->
                        FilterChip(i in f.priorities, { f = f.copy(priorities = if (i in f.priorities) f.priorities - i else f.priorities + i) }, label = { Text(n) })
                    }
                }
                Text("Статус", style = MaterialTheme.typography.labelLarge)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TaskStatus.entries.forEach { s ->
                        FilterChip(s in f.statuses, { f = f.copy(statuses = if (s in f.statuses) f.statuses - s else f.statuses + s) }, label = { Text(s.title) })
                    }
                }
                Dropdown("Срок", TaskFilter.dueNames, f.due, { f = f.copy(due = it, dueFrom = if (it == 6 && f.dueFrom == 0L) Fmt.today() else f.dueFrom, dueTo = if (it == 6 && f.dueTo == 0L) Fmt.addDays(Fmt.today(), 7) else f.dueTo) })
                if (f.due == 6) {
                    DateTimeField("С", f.dueFrom, { f = f.copy(dueFrom = it) }, withTime = false)
                    DateTimeField("По", f.dueTo, { f = f.copy(dueTo = it) }, withTime = false)
                }
                if (tags.isNotEmpty()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("Теги", style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(1f))
                        Text(if (f.allTags) "все выбранные" else "любой из выбранных", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.clickable { f = f.copy(allTags = !f.allTags) }.padding(4.dp))
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        tags.forEach { t ->
                            val on = f.tags.any { tagKey(it) == tagKey(t) }
                            FilterChip(on, { f = f.copy(tags = if (on) f.tags.filterNot { tagKey(it) == tagKey(t) }.toSet() else f.tags + t) }, label = { Text("#$t") })
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { onApply(f); onDismiss() }) { Text("Применить") } },
        dismissButton = {
            Row {
                TextButton(shape = ButtonShape, onClick = { onApply(TaskFilter()); onDismiss() }) { Text("Сбросить") }
                TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") }
            }
        },
    )
}

/** Поля, показываемые в строке задачи, и колонки печати. */
val taskRowFields = linkedMapOf(
    "status" to "Статус", "priority" to "Приоритет", "percent" to "Процент выполнения", "start" to "Начало", "due" to "Срок",
    "category" to "Категория", "tags" to "Теги и связи", "reminder" to "Напоминание", "notes" to "Начало заметок", "created" to "Дата создания",
)

@Composable
fun TaskColumnsDialog(onDismiss: () -> Unit, onChange: (Set<String>) -> Unit) {
    var cols by remember { mutableStateOf(Prefs.taskColumns) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Поля в списке задач") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                taskRowFields.forEach { (k, n) ->
                    Row(Modifier.fillMaxWidth().clickable { cols = if (k in cols) cols - k else cols + k }, verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(k in cols, { cols = if (it) cols + k else cols - k }); Text(n)
                    }
                }
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { Prefs.taskColumns = cols; onChange(cols); onDismiss() }) { Text("Сохранить") } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

/** Печать / PDF / HTML / CSV текущего списка задач с выбором колонок и раскладки. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TaskPrintDialog(tasks: List<TaskItem>, title: String, onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    var cols by remember { mutableStateOf(setOf("status", "priority", "percent", "due", "category", "tags")) }
    var tree by remember { mutableStateOf(true) }
    var landscape by remember { mutableStateOf(false) }
    val db = Repo.db.value
    fun html() = Reports.tasksReport(title, "Задач: ${tasks.size} · ${Fmt.dateTime(now())}", tasks, db, cols, tree, landscape)
    val htmlSaver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/html")) { uri ->
        if (uri != null) runCatching { ctx.contentResolver.openOutputStream(uri, "wt")?.use { it.write(html().toByteArray()) } }
            .onSuccess { toast(ctx, "HTML сохранён"); onDismiss() }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
    }
    val csvSaver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        if (uri != null) runCatching { ctx.contentResolver.openOutputStream(uri, "wt")?.use { it.write(Csv.tasks(tasks).toByteArray()) } }
            .onSuccess { toast(ctx, "CSV сохранён"); onDismiss() }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Печать и экспорт задач") },
        text = {
            Column(Modifier.heightIn(max = 520.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Будет выведено задач: ${tasks.size} (с учётом текущего фильтра)", style = MaterialTheme.typography.bodySmall)
                Text("Колонки", style = MaterialTheme.typography.labelLarge)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Reports.taskColumnNames.forEach { (k, n) -> FilterChip(k in cols, { cols = if (k in cols) cols - k else cols + k }, label = { Text(n) }) }
                }
                SwitchRow("Иерархия (подзадачи с отступом)", tree, { tree = it })
                SwitchRow("Альбомная ориентация", landscape, { landscape = it })
            }
        },
        confirmButton = {
            Row(Modifier.horizontalScroll(rememberScrollState())) {
                TextButton(shape = ButtonShape, onClick = { csvSaver.launch("$title.csv") }) { Text("CSV") }
                TextButton(shape = ButtonShape, onClick = { htmlSaver.launch("$title.html") }) { Text("HTML") }
                TextButton(shape = ButtonShape, onClick = { printHtml(ctx, title, html()); onDismiss() }) { Text("PDF / печать") }
            }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}
