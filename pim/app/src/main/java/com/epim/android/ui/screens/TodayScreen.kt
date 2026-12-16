@file:OptIn(ExperimentalMaterial3Api::class)

package com.epim.android.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.epim.android.data.*
import com.epim.android.ui.*
import com.epim.android.ui.theme.CategoryColors
import com.epim.android.ui.theme.PriorityColors
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import com.epim.android.ui.theme.ButtonShape

/** Блоки экрана «Сегодня» (ключ → название) — можно скрывать в настройке экрана, как в EssentialPIM. */
private val todayBlocks = linkedMapOf(
    "stats" to "Сводка", "events" to "События", "overdue" to "Просроченные задачи", "tasks" to "Задачи периода",
    "progress" to "Задачи в работе", "birthdays" to "Дни рождения", "upcoming" to "Ближайшие события", "notes" to "Закреплённые заметки",
)

@Composable
fun TodayScreen() {
    val db0 by Repo.db.collectAsState()
    val nav = LocalNav.current
    var hidden by remember { mutableStateOf(Prefs.todayHidden) }
    var upDays by remember { mutableIntStateOf(Prefs.todayUpcomingDays) }
    var bdDays by remember { mutableIntStateOf(Prefs.todayBirthdayDays) }
    var range by rememberSaveable { mutableIntStateOf(0) } // 0 сегодня, 1 завтра, 2 неделя, 3 свой период
    var customFrom by rememberSaveable { mutableLongStateOf(Fmt.today()) }
    var customTo by rememberSaveable { mutableLongStateOf(Fmt.addDays(Fmt.today(), 6)) }
    var setup by remember { mutableStateOf(false) }
    var rangeDialog by remember { mutableStateOf(false) }
    var tagDialog by remember { mutableStateOf(false) }
    var tagF by rememberSaveable { mutableStateOf<String?>(null) }
    val db = remember(db0, tagF) {
        if (tagF == null) db0 else db0.copy(events = db0.events.filterTag(tagF), tasks = db0.tasks.filterTag(tagF), notes = db0.notes.filterTag(tagF), contacts = db0.contacts.filterTag(tagF))
    }
    val today = Fmt.today()
    val (rFrom, rTo) = when (range) {
        1 -> Fmt.addDays(today, 1) to Fmt.addDays(today, 2)
        2 -> { val ws = Fmt.ms(Fmt.weekStart(LocalDate.now(Fmt.zone))); ws to Fmt.addDays(ws, 7) }
        3 -> customFrom to Fmt.addDays(maxOf(customFrom, customTo), 1)
        else -> today to Fmt.addDays(today, 1)
    }
    val rangeLabel = when (range) {
        1 -> "завтра"; 2 -> "на этой неделе"; 3 -> "${Fmt.date(customFrom)} – ${Fmt.date(maxOf(customFrom, customTo))}"; else -> "сегодня"
    }
    val occRange = remember(db, rFrom, rTo) { Cal.occurrences(db.events, rFrom, rTo) }
    val upcoming = remember(db, rTo, upDays) { Cal.occurrences(db.events, rTo, Fmt.addDays(rTo, upDays.toLong())) }
    val tasks = db.tasks.alive()
    val overdue = remember(db, today) { tasks.filter { !it.done && it.due in 1 until today }.sortedBy { it.due } }
    val dueRange = remember(db, rFrom, rTo) { tasks.filter { !it.done && it.due in maxOf(rFrom, today) until rTo }.sortedBy { it.due } }
    val inProgress = remember(db, rTo) { tasks.filter { !it.done && it.status == TaskStatus.IN_PROGRESS && it.due !in 1 until rTo } }
    val birthdays = remember(db, bdDays) {
        val t = LocalDate.now()
        db.contacts.alive().mapNotNull { c -> Cal.nextBirthday(c.birthday)?.let { d -> Triple(c, d, ChronoUnit.DAYS.between(t, d)) } }
            .filter { it.third in 0..bdDays.toLong() }.sortedBy { it.third }
    }
    val pinned = db.notes.alive().filter { it.pinned }
    fun show(k: String) = k !in hidden

    ModuleScaffold("Сегодня", actions = {
        IconButton(onClick = { tagDialog = true }) { BadgedBox(badge = { if (tagF != null) Badge() }) { Icon(Icons.Filled.Tag, "Фильтр по тегу") } }
        IconButton(onClick = { setup = true }) { Icon(Icons.Filled.Tune, "Настроить экран") }
        IconButton(onClick = { nav.go(Route.Search()) }) { Icon(Icons.Filled.Search, "Поиск") }
    }) { p ->
        LazyColumn(Modifier.padding(p).fillMaxSize(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Column {
                    Text(Fmt.dateLong(LocalDate.now()), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(8.dp))
                    QuickAddBar()
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Сегодня", "Завтра", "Неделя").forEachIndexed { i, n -> FilterChip(range == i, { range = i }, label = { Text(n) }) }
                        FilterChip(range == 3, { rangeDialog = true }, label = { Text(if (range == 3) rangeLabel else "Период…") }, leadingIcon = { Icon(Icons.Filled.DateRange, null, Modifier.size(16.dp)) })
                    }
                    if (tagF != null) InputChip(true, { tagF = null }, label = { Text("Фильтр: #$tagF") },
                        trailingIcon = { Icon(Icons.Filled.Close, "Сбросить", Modifier.size(16.dp)) })
                }
            }
            if (show("stats")) item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    StatCard("События", "${occRange.size}", Icons.Filled.Event, Modifier.weight(1f)) { nav.root(Route.Calendar) }
                    StatCard("Задачи", "${dueRange.size + overdue.size}", Icons.Filled.TaskAlt, Modifier.weight(1f)) { nav.root(Route.Tasks) }
                    StatCard("Заметки", "${db.notes.alive().size}", Icons.Filled.Description, Modifier.weight(1f)) { nav.root(Route.Notes) }
                }
            }
            if (show("events")) {
                item { SectionTitle("События $rangeLabel") }
                if (occRange.isEmpty()) item { Hint("Событий нет") }
                items(occRange, key = { "t" + it.key }) { o -> OccCard(o, showDate = range != 0 && range != 1) { nav.go(Route.EditEvent(o.event.id, o.start)) } }
            }
            if (show("overdue") && overdue.isNotEmpty()) {
                item { SectionTitle("Просроченные задачи") }
                items(overdue, key = { "o" + it.id }) { TaskCard(it) }
            }
            if (show("tasks")) {
                item { SectionTitle("Задачи $rangeLabel") }
                if (dueRange.isEmpty()) item { Hint("Задач нет") }
                items(dueRange, key = { "d" + it.id }) { TaskCard(it) }
            }
            if (show("progress") && inProgress.isNotEmpty()) {
                item { SectionTitle("В работе") }
                items(inProgress, key = { "p" + it.id }) { TaskCard(it) }
            }
            if (show("birthdays") && birthdays.isNotEmpty()) {
                item { SectionTitle("Дни рождения") }
                items(birthdays, key = { "b" + it.first.id }) { (c, d, days) ->
                    ListItem(
                        leadingContent = { Avatar(c.displayTitle(), icon = Icons.Filled.Cake) },
                        headlineContent = { Text(c.displayTitle()) },
                        supportingContent = {
                            val age = d.year - Fmt.ld(c.birthday).year
                            Text((if (days == 0L) "Сегодня" else if (days == 1L) "Завтра" else "${Fmt.dayMonth(d)}, через $days дн.") + if (age in 1..120) " · исполнится $age" else "")
                        },
                        modifier = Modifier.clip(RoundedCornerShape(4.dp)).clickable { nav.go(Route.ViewContact(c.id)) },
                    )
                }
            }
            if (show("upcoming")) {
                item { SectionTitle("Далее: $upDays ${Recur.plural(upDays, "день", "дня", "дней")}") }
                if (upcoming.isEmpty()) item { Hint("Ничего не запланировано") }
                items(upcoming.take(50), key = { "u" + it.key }) { o -> OccCard(o, showDate = true) { nav.go(Route.EditEvent(o.event.id, o.start)) } }
            }
            if (show("notes") && pinned.isNotEmpty()) {
                item { SectionTitle("Закреплённые заметки") }
                items(pinned, key = { "n" + it.id }) { n ->
                    Card(Modifier.fillMaxWidth().clickable { nav.go(Route.EditNote(n.id)) }) {
                        Column(Modifier.padding(12.dp)) {
                            Text(n.displayTitle(), fontWeight = FontWeight.SemiBold)
                            Text(n.content.take(200), maxLines = 3, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(32.dp)) }
        }
    }
    if (setup) AlertDialog(
        onDismissRequest = { setup = false },
        title = { Text("Настроить экран «Сегодня»") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                todayBlocks.forEach { (k, n) ->
                    Row(Modifier.fillMaxWidth().clickable {
                        hidden = if (k in hidden) hidden - k else hidden + k; Prefs.todayHidden = hidden
                    }, verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(k !in hidden, { hidden = if (it) hidden - k else hidden + k; Prefs.todayHidden = hidden })
                        Text(n)
                    }
                }
                val upOpts = listOf(3, 7, 14, 30, 60)
                Dropdown("Ближайшие события", upOpts.map { "$it ${Recur.plural(it, "день", "дня", "дней")}" }, upOpts.indexOf(upDays).coerceAtLeast(0), { upDays = upOpts[it]; Prefs.todayUpcomingDays = upDays })
                Spacer(Modifier.height(8.dp))
                val bdOpts = listOf(3, 7, 14, 30, 60)
                Dropdown("Дни рождения за", bdOpts.map { "$it ${Recur.plural(it, "день", "дня", "дней")}" }, bdOpts.indexOf(bdDays).coerceAtLeast(0), { bdDays = bdOpts[it]; Prefs.todayBirthdayDays = bdDays })
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { setup = false }) { Text("Готово") } },
    )
    if (rangeDialog) {
        var f by remember { mutableLongStateOf(customFrom) }
        var t by remember { mutableLongStateOf(customTo) }
        AlertDialog(
            onDismissRequest = { rangeDialog = false },
            title = { Text("Свой период") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    DateTimeField("С", f, { f = it }, withTime = false)
                    DateTimeField("По", t, { t = it }, withTime = false)
                }
            },
            confirmButton = { TextButton(shape = ButtonShape, onClick = { customFrom = f; customTo = maxOf(f, t); range = 3; rangeDialog = false }) { Text("Показать") } },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { rangeDialog = false }) { Text("Отмена") } },
        )
    }
    if (tagDialog) {
        val tags = remember(db0) { db0.allTags().filter { it.value > 0 }.keys.toList() }
        AlertDialog(
            onDismissRequest = { tagDialog = false },
            title = { Text("Показывать только с тегом") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    ListItem(headlineContent = { Text("Все элементы") }, leadingContent = { RadioButton(tagF == null, null) },
                        modifier = Modifier.clickable { tagF = null; tagDialog = false })
                    tags.forEach { t ->
                        ListItem(headlineContent = { Text("#$t") }, leadingContent = { RadioButton(tagF?.let { tagKey(it) == tagKey(t) } == true, null) },
                            modifier = Modifier.clickable { tagF = t; tagDialog = false })
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(shape = ButtonShape, onClick = { tagDialog = false }) { Text("Закрыть") } },
        )
    }
}

@Composable
private fun Hint(text: String) {
    Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(start = 4.dp))
}

@Composable
private fun StatCard(title: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier, onClick: () -> Unit) {
    ElevatedCard(modifier.clickable(onClick = onClick)) {
        Column(Modifier.padding(12.dp)) {
            Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
            Text(value, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(title, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
fun OccCard(o: Occ, showDate: Boolean = false, onClick: () -> Unit) {
    val e = o.event
    Card(Modifier.fillMaxWidth().selectableItem(e.ref, onClick)) {
        Row(Modifier.height(IntrinsicSize.Min).padding(end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.width(6.dp).fillMaxHeight().background(CategoryColors[e.category.coerceIn(0, 7)]))
            Column(Modifier.width(76.dp).padding(start = 10.dp, top = 10.dp, bottom = 10.dp)) {
                if (showDate) Text(Fmt.relativeDay(o.start), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, maxLines = 1)
                Text(if (e.allDay) "Весь день" else Fmt.time(o.start), fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                if (!e.allDay && o.end > o.start) Text(Fmt.time(o.end), style = MaterialTheme.typography.bodySmall)
            }
            Column(Modifier.weight(1f).padding(vertical = 10.dp)) {
                Text(e.displayTitle(), fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (e.location.isNotBlank()) Text("📍 " + e.location, style = MaterialTheme.typography.bodySmall, maxLines = 1)
                ItemMeta(e)
            }
            if (e.recurrence != Recurrence.NONE) Icon(Icons.Filled.Repeat, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.outline)
            if (e.reminderMin >= 0) Icon(Icons.Filled.Notifications, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.outline)
        }
    }
}

@Composable
fun TaskCard(t: TaskItem) {
    val nav = LocalNav.current
    val overdue = !t.done && t.due in 1 until now()
    Card(Modifier.fillMaxWidth().clickable { nav.go(Route.EditTask(t.id)) }) {
        Row(Modifier.padding(end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = t.done, onCheckedChange = { Tasks.toggleDone(t) })
            Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                Text(t.displayTitle(), textDecoration = if (t.done) TextDecoration.LineThrough else null, maxLines = 2, overflow = TextOverflow.Ellipsis)
                val sub = buildList {
                    if (t.due > 0) add(Fmt.relativeDay(t.due) + if (Fmt.time(t.due) != "00:00") " " + Fmt.time(t.due) else "")
                    if (t.percent in 1..99) add("${t.percent}%")
                }.joinToString(" · ")
                if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = if (overdue) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant)
            }
            ColorDot(PriorityColors[t.priority.coerceIn(0, 3)])
        }
    }
}

/** Быстрое добавление (Quick Add Bar, как в EPIM 12). */
@Composable
fun QuickAddBar() {
    val ctx = LocalContext.current
    var text by remember { mutableStateOf("") }
    var type by remember { mutableIntStateOf(0) }
    val types = listOf("Задача", "Событие", "Заметка", "Контакт")
    var menu by remember { mutableStateOf(false) }
    fun add() {
        val s = text.trim()
        if (s.isEmpty()) return
        when (type) {
            0 -> Repo.save(TaskItem(title = s, due = Fmt.ms(LocalDate.now().atTime(18, 0))))
            1 -> { val st = nextHour(); Repo.save(Event(title = s, start = st, end = st + Fmt.HOUR, reminderMin = Prefs.defaultReminder)) }
            2 -> Repo.save(NoteItem(title = s))
            3 -> {
                val parts = s.split(" ").filter { it.isNotBlank() }
                val phone = parts.firstOrNull { p -> p.count { it.isDigit() } >= 5 }
                val email = parts.firstOrNull { it.contains('@') }
                val names = parts.filter { it != phone && it != email }
                Repo.save(Contact(firstName = names.getOrElse(0) { "" }, lastName = names.drop(1).joinToString(" "),
                    phones = listOfNotNull(phone?.let { LV("Мобильный", it) }), emails = listOfNotNull(email?.let { LV("E-mail", it) })))
            }
        }
        toast(ctx, "${types[type]} добавлен(а)")
        text = ""
    }
    OutlinedTextField(
        value = text, onValueChange = { text = it }, singleLine = true,
        placeholder = { Text("Быстро добавить: ${types[type].lowercase()}…") },
        leadingIcon = {
            Box {
                TextButton(shape = ButtonShape, onClick = { menu = true }) { Text(types[type], fontSize = 12.sp) }
                DropdownMenu(menu, { menu = false }) {
                    types.forEachIndexed { i, s -> DropdownMenuItem(text = { Text(s) }, onClick = { type = i; menu = false }) }
                }
            }
        },
        trailingIcon = { IconButton(onClick = { add() }) { Icon(Icons.AutoMirrored.Filled.Send, "Добавить") } },
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { add() }),
        shape = RoundedCornerShape(4.dp),
        modifier = Modifier.fillMaxWidth(),
    )
}
