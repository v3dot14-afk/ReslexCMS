@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)

package io.github.reslex.pim.ui.screens

import io.github.reslex.pim.ui.theme.SharpShapes
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.saveable.rememberSaveable
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.CategoryColors
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth
import io.github.reslex.pim.ui.theme.ButtonShape

private val viewNames = listOf("День", "Неделя", "Месяц", "Год", "Повестка", "Повестка недели")
/** Порядок вкладок (индексы viewNames сохраняются в настройках, поэтому новый вид добавлен в конец списка). */
private val tabOrder = listOf(0, 1, 5, 2, 3, 4)

@Composable
fun CalendarScreen() {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    var view by remember { mutableIntStateOf(Prefs.calView) }
    var date by remember { mutableStateOf(LocalDate.now()) }
    var showTasks by remember { mutableStateOf(true) }
    var viewMenu by remember { mutableStateOf(false) }
    var tagDialog by remember { mutableStateOf(false) }
    val ctx = LocalContext.current
    val weekNums = Prefs.weekNumbers
    val tagF = tagFilterOf(ItemType.EVENT)
    // фильтр по тегу действует на события и на задачи в календаре
    val fdb = remember(db, tagF) { if (tagF == null) db else db.copy(events = db.events.filterTag(tagF), tasks = db.tasks.filterTag(tagF)) }

    fun shift(dir: Int) {
        date = when (view) {
            0 -> date.plusDays(dir.toLong())
            1, 5 -> date.plusWeeks(dir.toLong())
            2 -> date.plusMonths(dir.toLong())
            3 -> date.plusYears(dir.toLong())
            else -> date.plusDays(30L * dir)
        }
    }

    val title = when (view) {
        0 -> "${Fmt.wdShort(date.dayOfWeek)}, ${Fmt.dayMonth(date)}"
        1, 5 -> {
            val s = Fmt.weekStart(date); val e = s.plusDays(6)
            "%d.%02d – %d.%02d".format(s.dayOfMonth, s.monthValue, e.dayOfMonth, e.monthValue)
        }
        2 -> Fmt.monthYear(date)
        3 -> "${date.year}"
        else -> "Повестка"
    }

    val subtitle = when {
        !weekNums -> null
        view == 1 || view == 5 || view == 0 -> "Неделя ${Reports.weekNumber(date)}"
        else -> null
    }
    // режим выбора — в повестках (списки событий); у повторяющегося события выбирается вся серия
    val selection = rememberSelection()
    LaunchedEffect(view) { selection.clear() }
    fun visibleRefs(): List<String> = when (view) {
        4 -> { val from = Fmt.ms(date); Cal.occurrences(fdb.events, from, Fmt.addDays(from, 90)).map { it.event.ref }.distinct() }
        5 -> {
            val s = Fmt.weekStart(date); val from = Fmt.ms(s); val to = Fmt.ms(s.plusDays(7))
            Cal.occurrences(fdb.events, from, to).map { it.event.ref }.distinct() +
                (if (showTasks) fdb.tasks.alive().filter { it.due in from until to }.map { it.ref } else emptyList())
        }
        else -> emptyList()
    }
    val agendaRefs = remember(fdb, date, view, showTasks) { visibleRefs() }
    ModuleScaffold(
        title,
        subtitle = subtitle,
        selection = if (view == 4 || view == 5) selection else null,
        selectionItems = { agendaRefs },
        actions = {
            IconButton(onClick = { shift(-1) }) { Icon(Icons.Filled.ChevronLeft, "Назад") }
            IconButton(onClick = { date = LocalDate.now() }) { Icon(Icons.Filled.Today, "Сегодня") }
            IconButton(onClick = { shift(1) }) { Icon(Icons.Filled.ChevronRight, "Вперёд") }
            Box {
                IconButton(onClick = { viewMenu = true }) { Icon(Icons.Filled.ViewAgenda, "Вид") }
                DropdownMenu(viewMenu, { viewMenu = false }) {
                    tabOrder.forEach { i -> val s = viewNames[i]
                        DropdownMenuItem(
                            text = { Text(s) },
                            leadingIcon = { if (i == view) Icon(Icons.Filled.Check, null) },
                            onClick = { view = i; Prefs.calView = i; viewMenu = false },
                        )
                    }
                    HorizontalDivider()
                    DropdownMenuItem(
                        text = { Text(if (tagF == null) "Фильтр по тегу…" else "Фильтр: #$tagF") },
                        leadingIcon = { Icon(Icons.Filled.Tag, null) },
                        onClick = { viewMenu = false; tagDialog = true },
                    )
                    DropdownMenuItem(
                        text = { Text("Показывать задачи") },
                        leadingIcon = { if (showTasks) Icon(Icons.Filled.Check, null) },
                        onClick = { showTasks = !showTasks; viewMenu = false },
                    )
                    HorizontalDivider()
                    DropdownMenuItem(
                        text = { Text("Печать недели") }, leadingIcon = { Icon(Icons.Filled.Print, null) },
                        onClick = { viewMenu = false; printHtml(ctx, "Неделя", Reports.week(Fmt.weekStart(date), fdb, showTasks)) },
                    )
                    DropdownMenuItem(
                        text = { Text("Печать месяца") }, leadingIcon = { Icon(Icons.Filled.Print, null) },
                        onClick = { viewMenu = false; printHtml(ctx, Fmt.monthYear(date), Reports.month(YearMonth.from(date), fdb, showTasks)) },
                    )
                }
            }
        },
        fab = {
            FloatingActionButton(onClick = { nav.go(Route.EditEvent(newId(), Fmt.ms(date))) }) { Icon(Icons.Filled.Add, "Новое событие") }
        },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            ScrollableTabRow(selectedTabIndex = tabOrder.indexOf(view).coerceAtLeast(0), edgePadding = 8.dp) {
                tabOrder.forEach { i -> Tab(selected = view == i, onClick = { view = i; Prefs.calView = i }, text = { Text(viewNames[i]) }) }
            }
            TagFilterBar(ItemType.EVENT)
            val weekDays = remember(date) { val s = Fmt.weekStart(date); (0..6L).map { s.plusDays(it) } }
            when (view) {
                0 -> WithTasksPanel(fdb, listOf(date)) { TimelineView(listOf(date), fdb, showTasks, onSelectDay = { date = it }) }
                1 -> WithTasksPanel(fdb, weekDays) { TimelineView(weekDays, fdb, showTasks, onSelectDay = { date = it; view = 0 }) }
                2 -> MonthView(date, fdb, showTasks, weekNums) { date = it }
                3 -> YearView(date, fdb) { date = it; view = 2; Prefs.calView = 2 }
                5 -> WithTasksPanel(fdb, weekDays) { WeekAgendaView(weekDays, fdb, showTasks) { date = it; view = 0 } }
                else -> AgendaView(date, fdb)
            }
        }
    }
    if (tagDialog) TagFilterDialog(ItemType.EVENT) { tagDialog = false }
}

// ---------------- Месяц ----------------

@Composable
private fun MonthView(date: LocalDate, db: Db, showTasks: Boolean, weekNums: Boolean, onSelect: (LocalDate) -> Unit) {
    val nav = LocalNav.current
    val first = date.withDayOfMonth(1)
    val gridStart = Fmt.weekStart(first)
    val occ = remember(db, gridStart) { Cal.occurrences(db.events, Fmt.ms(gridStart), Fmt.ms(gridStart.plusDays(42))) }
    val byDay = remember(occ) {
        val m = HashMap<LocalDate, MutableList<Occ>>()
        occ.forEach { o ->
            var d = Fmt.ld(o.start)
            val last = Fmt.ld(maxOf(o.start, if (o.event.allDay) o.end else o.end - 1))
            var guard = 0
            while (!d.isAfter(last) && guard++ < 42) { m.getOrPut(d) { ArrayList() }.add(o); d = d.plusDays(1) }
        }
        m
    }
    val tasksByDay = remember(db) { db.tasks.alive().filter { it.due > 0 }.groupBy { Fmt.ld(it.due) } }
    val today = LocalDate.now()
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
            if (weekNums) Text("№", Modifier.width(22.dp), textAlign = TextAlign.Center, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.outline)
            Fmt.weekDays().forEach { d ->
                Text(Fmt.wdShort(d), Modifier.weight(1f), textAlign = TextAlign.Center, style = MaterialTheme.typography.labelMedium,
                    color = if (d.value >= 6) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Column(Modifier.fillMaxWidth().height(372.dp)) {
            for (w in 0 until 6) {
                Row(Modifier.weight(1f).fillMaxWidth()) {
                    if (weekNums) Box(Modifier.width(22.dp).fillMaxHeight().clickable { onSelect(gridStart.plusDays(w * 7L)) }, contentAlignment = Alignment.TopCenter) {
                        Text("${Reports.weekNumber(gridStart.plusDays(w * 7L))}", fontSize = 10.sp, color = MaterialTheme.colorScheme.outline, modifier = Modifier.padding(top = 4.dp))
                    }
                    for (i in 0 until 7) {
                        val d = gridStart.plusDays((w * 7 + i).toLong())
                        val inMonth = d.month == date.month
                        val sel = d == date
                        val list = byDay[d].orEmpty()
                        val tcount = if (showTasks) tasksByDay[d].orEmpty().count { !it.done } else 0
                        Column(
                            Modifier.weight(1f).fillMaxHeight()
                                .border(0.5.dp, MaterialTheme.colorScheme.outlineVariant)
                                .background(if (sel) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.6f) else Color.Transparent)
                                .clickable { onSelect(d) }
                                .padding(2.dp),
                        ) {
                            Box(
                                Modifier.size(22.dp).clip(CircleShape).background(if (d == today) MaterialTheme.colorScheme.primary else Color.Transparent),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    "${d.dayOfMonth}", fontSize = 12.sp,
                                    fontWeight = if (d == today) FontWeight.Bold else FontWeight.Normal,
                                    color = when {
                                        d == today -> MaterialTheme.colorScheme.onPrimary
                                        !inMonth -> MaterialTheme.colorScheme.outline
                                        else -> MaterialTheme.colorScheme.onSurface
                                    },
                                )
                            }
                            list.take(2).forEach { o ->
                                Text(
                                    o.event.title, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Clip, color = Color.White, lineHeight = 11.sp,
                                    modifier = Modifier.fillMaxWidth().padding(top = 1.dp).clip(RoundedCornerShape(2.dp))
                                        .background(CategoryColors[o.event.category.coerceIn(0, 7)]).padding(horizontal = 2.dp),
                                )
                            }
                            if (list.size > 2) Text("+${list.size - 2}", fontSize = 9.sp, lineHeight = 10.sp)
                            else if (tcount > 0) Text("✓$tcount", fontSize = 9.sp, lineHeight = 10.sp, color = MaterialTheme.colorScheme.secondary)
                        }
                    }
                }
            }
        }
        // список выбранного дня
        val dayOcc = byDay[date].orEmpty()
        val dayTasks = if (showTasks) tasksByDay[date].orEmpty() else emptyList()
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            item { Text(Fmt.dateLong(date), style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary) }
            if (dayOcc.isEmpty() && dayTasks.isEmpty()) item { Text("Нет событий", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(dayOcc, key = { it.key }) { o -> OccCard(o) { nav.go(Route.EditEvent(o.event.id, o.start)) } }
            items(dayTasks, key = { "t" + it.id }) { TaskCard(it) }
            item { Spacer(Modifier.height(72.dp)) }
        }
    }
}

// ---------------- День / Неделя ----------------

@Composable
private fun TimelineView(days: List<LocalDate>, db: Db, showTasks: Boolean, onSelectDay: (LocalDate) -> Unit) {
    val nav = LocalNav.current
    val hourH = 52.dp
    val from = Fmt.ms(days.first()); val to = Fmt.ms(days.last().plusDays(1))
    val occ = remember(db, from, to) { Cal.occurrences(db.events, from, to) }
    val today = LocalDate.now()
    val density = LocalDensity.current
    val scroll = rememberScrollState(with(density) { (hourH * 7).roundToPx() })
    val gutter = 44.dp
    Column(Modifier.fillMaxSize()) {
        if (days.size > 1) {
            Row(Modifier.fillMaxWidth().padding(start = gutter)) {
                days.forEach { d ->
                    Column(Modifier.weight(1f).clickable { onSelectDay(d) }.padding(vertical = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(Fmt.wdShort(d.dayOfWeek), style = MaterialTheme.typography.labelSmall)
                        Box(Modifier.size(26.dp).clip(CircleShape).background(if (d == today) MaterialTheme.colorScheme.primary else Color.Transparent), contentAlignment = Alignment.Center) {
                            Text("${d.dayOfMonth}", color = if (d == today) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface, fontSize = 13.sp)
                        }
                    }
                }
            }
        }
        // события на весь день + задачи
        val allDay = occ.filter { it.event.allDay || it.end - it.start >= Fmt.DAY }
        val dayTasks = if (showTasks) db.tasks.alive().filter { t -> t.due > 0 && days.any { Fmt.ld(t.due) == it } } else emptyList()
        if (allDay.isNotEmpty() || dayTasks.isNotEmpty()) {
            Row(Modifier.fillMaxWidth().padding(start = gutter, bottom = 2.dp)) {
                days.forEach { d ->
                    Column(Modifier.weight(1f).padding(horizontal = 1.dp)) {
                        allDay.filter { o -> !Fmt.ld(o.start).isAfter(d) && !Fmt.ld(maxOf(o.start, o.end - 1)).isBefore(d) }.forEach { o ->
                            Text(o.event.title, fontSize = 10.sp, maxLines = 1, color = Color.White,
                                modifier = Modifier.fillMaxWidth().padding(bottom = 1.dp).clip(RoundedCornerShape(3.dp))
                                    .background(CategoryColors[o.event.category.coerceIn(0, 7)]).clickable { nav.go(Route.EditEvent(o.event.id, o.start)) }.padding(horizontal = 3.dp, vertical = 1.dp))
                        }
                        dayTasks.filter { Fmt.ld(it.due) == d }.forEach { t ->
                            Text(t.title, fontSize = 10.sp, maxLines = 1, textDecoration = if (t.done) androidx.compose.ui.text.style.TextDecoration.LineThrough else null,
                                modifier = Modifier.fillMaxWidth().padding(bottom = 1.dp).clip(RoundedCornerShape(3.dp))
                                    .background(MaterialTheme.colorScheme.secondaryContainer).clickable { nav.go(Route.EditTask(t.id)) }.padding(horizontal = 3.dp, vertical = 1.dp))
                        }
                    }
                }
            }
        }
        HorizontalDivider()
        Row(Modifier.fillMaxSize().verticalScroll(scroll)) {
            Column(Modifier.width(gutter)) {
                for (h in 0 until 24) {
                    Box(Modifier.height(hourH).fillMaxWidth(), contentAlignment = Alignment.TopEnd) {
                        Text(String.format("%02d:00", h), fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(end = 4.dp))
                    }
                }
            }
            days.forEach { d ->
                val dayStart = Fmt.ms(d); val dayEnd = Fmt.ms(d.plusDays(1))
                val timed = occ.filter { !it.event.allDay && it.end - it.start < Fmt.DAY && it.start < dayEnd && maxOf(it.end, it.start + 1) > dayStart }
                val layout = remember(timed) { layoutColumns(timed) }
                BoxWithConstraints(Modifier.weight(1f).height(hourH * 24).background(if (d == today) MaterialTheme.colorScheme.primary.copy(alpha = 0.04f) else Color.Transparent)) {
                    val colW = maxWidth
                    Column {
                        for (h in 0 until 24) {
                            Box(
                                Modifier.height(hourH).fillMaxWidth().border(0.25.dp, MaterialTheme.colorScheme.outlineVariant)
                                    .clickable { nav.go(Route.EditEvent(newId(), Fmt.ms(d.atTime(LocalTime.of(h, 0))))) },
                            )
                        }
                    }
                    if (d == today) {
                        val mins = LocalTime.now().toSecondOfDay() / 60f
                        Box(Modifier.offset(y = hourH * (mins / 60f)).fillMaxWidth().height(2.dp).background(MaterialTheme.colorScheme.error))
                    }
                    layout.forEach { (o, col, cols) ->
                        val s = maxOf(o.start, dayStart); val e = minOf(maxOf(o.end, o.start + 30 * 60_000L), dayEnd)
                        val top = hourH * ((s - dayStart) / 3_600_000f)
                        val height = (hourH * ((e - s) / 3_600_000f)).coerceAtLeast(22.dp)
                        val w = colW / cols
                        Column(
                            Modifier.offset(x = w * col, y = top).width(w).height(height).padding(1.dp)
                                .clip(RoundedCornerShape(4.dp)).background(CategoryColors[o.event.category.coerceIn(0, 7)].copy(alpha = 0.9f))
                                .clickable { nav.go(Route.EditEvent(o.event.id, o.start)) }.padding(3.dp),
                        ) {
                            Text(o.event.title, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, lineHeight = 12.sp)
                            if (days.size == 1) {
                                Text("${Fmt.time(o.start)}–${Fmt.time(o.end)}" + if (o.event.location.isNotBlank()) " · ${o.event.location}" else "",
                                    color = Color.White.copy(alpha = 0.9f), fontSize = 10.sp, maxLines = 1)
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Раскладка пересекающихся событий по колонкам. */
private fun layoutColumns(list: List<Occ>): List<Triple<Occ, Int, Int>> {
    val sorted = list.sortedWith(compareBy({ it.start }, { -it.end }))
    val result = ArrayList<Triple<Occ, Int, Int>>()
    var group = ArrayList<Pair<Occ, Int>>()
    var groupEnd = Long.MIN_VALUE
    val colEnds = ArrayList<Long>()
    fun flush() {
        val n = (group.maxOfOrNull { it.second } ?: -1) + 1
        group.forEach { result += Triple(it.first, it.second, n) }
        group = ArrayList(); colEnds.clear()
    }
    for (o in sorted) {
        val end = maxOf(o.end, o.start + 30 * 60_000L)
        if (o.start >= groupEnd && group.isNotEmpty()) flush()
        var c = colEnds.indexOfFirst { it <= o.start }
        if (c < 0) { colEnds += end; c = colEnds.lastIndex } else colEnds[c] = end
        group += o to c
        groupEnd = maxOf(if (group.size == 1) end else groupEnd, end)
    }
    if (group.isNotEmpty()) flush()
    return result
}

// ---------------- Повестка недели ----------------

/** Недельная повестка: семь блоков-дней со списком событий и задач. */
@Composable
private fun WeekAgendaView(days: List<LocalDate>, db: Db, showTasks: Boolean, onDay: (LocalDate) -> Unit) {
    val nav = LocalNav.current
    val from = Fmt.ms(days.first()); val to = Fmt.ms(days.last().plusDays(1))
    val occ = remember(db, from) { Cal.occurrences(db.events, from, to) }
    val today = LocalDate.now()
    LazyVerticalGrid(GridCells.Adaptive(300.dp), contentPadding = PaddingValues(8.dp), modifier = Modifier.fillMaxSize()) {
        items(days) { d ->
            val a = Fmt.ms(d); val b = Fmt.ms(d.plusDays(1))
            val list = occ.filter { it.start < b && maxOf(it.end, it.start + 1) > a }.sortedWith(compareBy({ !it.event.allDay }, { it.start }))
            val tasks = if (showTasks) db.tasks.alive().filter { it.due in a until b } else emptyList()
            OutlinedCard(Modifier.padding(4.dp).fillMaxWidth()) {
                Column(Modifier.padding(10.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { onDay(d) }, verticalAlignment = Alignment.CenterVertically) {
                        Text(Fmt.wdFull(d.dayOfWeek).replaceFirstChar { it.uppercase() }, fontWeight = FontWeight.SemiBold,
                            color = if (d == today) MaterialTheme.colorScheme.primary else if (d.dayOfWeek.value >= 6) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.weight(1f))
                        Text(Fmt.dayMonth(d), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        IconButton(onClick = { nav.go(Route.EditEvent(newId(), Fmt.ms(d.atTime(9, 0)))) }, modifier = Modifier.size(32.dp)) { Icon(Icons.Filled.Add, "Новое событие", Modifier.size(18.dp)) }
                    }
                    if (list.isEmpty() && tasks.isEmpty()) Text("—", color = MaterialTheme.colorScheme.outline)
                    list.forEach { o ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).selectableItem(o.event.ref) { nav.go(Route.EditEvent(o.event.id, o.start)) }.padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(width = 4.dp, height = 18.dp).background(CategoryColors[o.event.category.coerceIn(0, 7)]))
                            Spacer(Modifier.width(6.dp))
                            Text(if (o.event.allDay) "весь день" else Fmt.time(o.start), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.width(62.dp))
                            Text(o.event.title.ifBlank { "(без названия)" }, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    tasks.forEach { t ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).selectableItem(t.ref) { nav.go(Route.EditTask(t.id)) }.padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(t.done, { v -> Repo.save(t.copy(status = if (v) TaskStatus.DONE else TaskStatus.NOT_STARTED, percent = if (v) 100 else t.percent, completedAt = if (v) now() else 0L, modified = now())) }, modifier = Modifier.size(24.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(t.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis,
                                textDecoration = if (t.done) androidx.compose.ui.text.style.TextDecoration.LineThrough else null)
                        }
                    }
                }
            }
        }
        item { Spacer(Modifier.height(72.dp)) }
    }
}

// ---------------- Панель задач рядом с расписанием ----------------

/**
 * Панель задач рядом с календарём: просроченные, задачи периода и без срока.
 * На широком экране — колонка справа, на телефоне — сворачиваемая панель снизу.
 */
@Composable
private fun WithTasksPanel(db: Db, days: List<LocalDate>, content: @Composable () -> Unit) {
    if (!Prefs.calTasksPanel) { content(); return }
    val nav = LocalNav.current
    val from = Fmt.ms(days.first()); val to = Fmt.ms(days.last().plusDays(1))
    val today = Fmt.today()
    val tasks = remember(db, from, to) {
        val open = db.tasks.alive().filter { !it.done }
        val overdue = open.filter { it.due in 1 until minOf(from, today) }
        val period = open.filter { it.due in from until to }
        val noDue = open.filter { it.due == 0L && it.parentId.isEmpty() }
        Triple(overdue.sortedBy { it.due }, period.sortedBy { it.due }, noDue.sortedByDescending { it.priority })
    }
    val total = tasks.first.size + tasks.second.size + tasks.third.size
    var expanded by rememberSaveable { mutableStateOf(false) }
    @Composable
    fun PanelList(modifier: Modifier) {
        LazyColumn(modifier, contentPadding = PaddingValues(8.dp)) {
            fun section(title: String, list: List<TaskItem>, color: @Composable () -> Color) {
                if (list.isEmpty()) return
                item(key = "h$title") { Text("$title (${list.size})", style = MaterialTheme.typography.labelMedium, color = color(), modifier = Modifier.padding(top = 6.dp, bottom = 2.dp)) }
                items(list, key = { title + it.id }) { t ->
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).clickable { nav.go(Route.EditTask(t.id)) }.padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(false, { Repo.save(t.copy(status = TaskStatus.DONE, percent = 100, completedAt = now(), modified = now())) }, modifier = Modifier.size(28.dp))
                        Column(Modifier.weight(1f).padding(start = 4.dp)) {
                            Text(t.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyMedium)
                            if (t.due > 0) Text(Fmt.smart(t.due), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
            section("Просроченные", tasks.first) { MaterialTheme.colorScheme.error }
            section(if (days.size == 1) "На этот день" else "На эту неделю", tasks.second) { MaterialTheme.colorScheme.primary }
            section("Без срока", tasks.third) { MaterialTheme.colorScheme.onSurfaceVariant }
            if (total == 0) item { Text("Нет открытых задач", color = MaterialTheme.colorScheme.outline) }
            item {
                TextButton(shape = ButtonShape, onClick = { nav.go(Route.EditTask(newId(), due = if (days.size == 1) Fmt.ms(days.first().atTime(18, 0)) else 0L)) }) {
                    Icon(Icons.Filled.AddTask, null); Spacer(Modifier.width(6.dp)); Text("Новая задача")
                }
            }
        }
    }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        if (maxWidth >= 600.dp) {
            Row(Modifier.fillMaxSize()) {
                Box(Modifier.weight(1f)) { content() }
                VerticalDivider()
                Column(Modifier.width(280.dp).fillMaxHeight()) {
                    Text("Задачи", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(start = 12.dp, top = 8.dp))
                    PanelList(Modifier.fillMaxSize())
                }
            }
        } else {
            Column(Modifier.fillMaxSize()) {
                Box(Modifier.weight(1f)) { content() }
                HorizontalDivider()
                Row(
                    Modifier.fillMaxWidth().clickable { expanded = !expanded }.background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)).padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.TaskAlt, null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(8.dp))
                    Text("Задачи: $total" + if (tasks.first.isNotEmpty()) " · просрочено ${tasks.first.size}" else "", style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(1f),
                        color = if (tasks.first.isNotEmpty()) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)
                    Icon(if (expanded) Icons.Filled.ExpandMore else Icons.Filled.ExpandLess, if (expanded) "Свернуть" else "Развернуть")
                }
                if (expanded) PanelList(Modifier.fillMaxWidth().height(240.dp))
            }
        }
    }
}

// ---------------- Год ----------------

@Composable
private fun YearView(date: LocalDate, db: Db, onMonth: (LocalDate) -> Unit) {
    val year = date.year
    val busy = remember(db, year) {
        val set = HashSet<LocalDate>()
        Cal.occurrences(db.events, Fmt.ms(LocalDate.of(year, 1, 1)), Fmt.ms(LocalDate.of(year + 1, 1, 1))).forEach { o ->
            var d = Fmt.ld(o.start); val last = Fmt.ld(maxOf(o.start, o.end - 1)); var g = 0
            while (!d.isAfter(last) && g++ < 400) { set += d; d = d.plusDays(1) }
        }
        set
    }
    val today = LocalDate.now()
    LazyVerticalGrid(GridCells.Adaptive(150.dp), contentPadding = PaddingValues(8.dp), modifier = Modifier.fillMaxSize()) {
        items((1..12).toList()) { m ->
            val ym = YearMonth.of(year, m)
            Column(Modifier.padding(6.dp).clip(RoundedCornerShape(4.dp)).clickable { onMonth(LocalDate.of(year, m, 1)) }.padding(4.dp)) {
                Text(Fmt.monthName(m), fontWeight = FontWeight.SemiBold, color = if (ym == YearMonth.from(today)) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
                val start = Fmt.weekStart(ym.atDay(1))
                Row { Fmt.weekDays().forEach { Text(Fmt.wdShort(it).take(1), Modifier.weight(1f), fontSize = 9.sp, textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.outline) } }
                for (w in 0 until 6) {
                    Row {
                        for (i in 0 until 7) {
                            val d = start.plusDays((w * 7 + i).toLong())
                            val inM = d.monthValue == m
                            Box(Modifier.weight(1f).aspectRatio(1f).padding(0.5.dp).clip(CircleShape)
                                .background(when { inM && d == today -> MaterialTheme.colorScheme.primary; inM && d in busy -> MaterialTheme.colorScheme.primaryContainer; else -> Color.Transparent }),
                                contentAlignment = Alignment.Center) {
                                if (inM) Text("${d.dayOfMonth}", fontSize = 9.sp, color = if (d == today) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface)
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------- Повестка ----------------

@Composable
private fun AgendaView(date: LocalDate, db: Db) {
    val nav = LocalNav.current
    val from = Fmt.ms(date)
    val occ = remember(db, from) { Cal.occurrences(db.events, from, Fmt.addDays(from, 90)) }
    val grouped = remember(occ) { occ.groupBy { maxOf(Fmt.ld(it.start), date) }.toSortedMap() }
    if (grouped.isEmpty()) { EmptyState(Icons.Filled.EventBusy, "Нет событий на ближайшие 90 дней"); return }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        grouped.forEach { (d, list) ->
            stickyHeader(key = "h$d") {
                Text(Fmt.dateLong(d), style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(vertical = 6.dp))
            }
            items(list, key = { "a" + it.key }) { o -> OccCard(o) { nav.go(Route.EditEvent(o.event.id, o.start)) } }
        }
        item { Spacer(Modifier.height(72.dp)) }
    }
}

// ---------------- Редактор события ----------------

@Composable
fun EventEditor(r: Route.EditEvent) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val existing = remember { Repo.db.value.events.find { it.id == r.id } }
    var e by remember {
        mutableStateOf(existing ?: run {
            val st = if (r.date > 0 && Fmt.ldt(r.date).toLocalTime() != LocalTime.MIDNIGHT) r.date else nextHour(r.date)
            Event(id = r.id, start = st, end = st + Fmt.HOUR, reminderMin = Prefs.defaultReminder, links = NewItemLinks.of(r.id), tags = NewItemLinks.tagsOf(r.id))
        })
    }
    var confirmDelete by remember { mutableStateOf(false) }
    // открыто из конкретного вхождения повторяющегося события
    val occStart = if (existing != null && existing.recurrence != Recurrence.NONE && r.date > 0) r.date else 0L
    fun valid() = e.title.isNotBlank() || existing != null
    fun save() {
        if (!valid()) return
        val end = if (e.end < e.start) e.start + (if (e.allDay) 0 else Fmt.HOUR) else e.end
        Repo.save(e.copy(end = end, modified = now()))
    }
    fun close() { save(); nav.back() }

    EditorScaffold(
        if (existing == null) "Новое событие" else "Событие",
        onBack = { close() },
        onSave = { close() },
        menu = { closeMenu ->
            if (occStart > 0 && e.recurrence != Recurrence.NONE) {
                DropdownMenuItem(text = { Text("Пропустить вхождение ${Fmt.date(occStart)}") }, leadingIcon = { Icon(Icons.Filled.EventBusy, null) }, onClick = {
                    closeMenu()
                    e = e.copy(recurExceptions = (e.recurExceptions + Fmt.startOfDay(occStart)).distinct().sorted())
                    save(); toast(ctx, "Вхождение ${Fmt.date(occStart)} пропущено"); nav.back()
                })
                DropdownMenuItem(text = { Text("Изменить только это вхождение") }, leadingIcon = { Icon(Icons.Filled.Edit, null) }, onClick = {
                    closeMenu()
                    e = e.copy(recurExceptions = (e.recurExceptions + Fmt.startOfDay(occStart)).distinct().sorted())
                    save()
                    val dur = e.end - e.start
                    val single = e.withRecur(RecurSpec(Recurrence.NONE)).copy(
                        id = newId(), start = occStart, end = occStart + dur, links = listOf(e.ref) , modified = now(),
                        attachments = Repo.cloneAttachments(e.attachments),
                    )
                    Repo.save(single)
                    nav.replace(Route.EditEvent(single.id))
                })
            }
            DropdownShareItem({ e }, closeMenu)
            DropdownMenuItem(text = { Text("Дублировать") }, leadingIcon = { Icon(Icons.Filled.ContentCopy, null) }, onClick = {
                closeMenu(); save(); nav.replace(Route.EditEvent(newId().also { id -> Repo.save(e.copy(id = id, title = e.title + " (копия)", links = emptyList(), attachments = Repo.cloneAttachments(e.attachments))) }))
            })
            DropdownMenuItem(text = { Text("Преобразовать в задачу") }, leadingIcon = { Icon(Icons.Filled.TaskAlt, null) }, onClick = {
                closeMenu()
                val t = TaskItem(title = e.title, notes = listOf(e.location, e.description).filter { it.isNotBlank() }.joinToString("\n"), start = e.start, due = e.end, tags = e.tags, links = listOf("E:${e.id}"))
                save(); Repo.save(t); toast(ctx, "Задача создана"); nav.replace(Route.EditTask(t.id))
            })
            DropdownTemplateItems({ e }, { e = it as Event }, closeMenu)
            DropdownPrintItem({ e }, closeMenu)
            DropdownMenuItem(text = { Text("Отменить изменения") }, leadingIcon = { Icon(Icons.Filled.Undo, null) }, onClick = { closeMenu(); nav.back() })
            if (existing != null) DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { closeMenu(); confirmDelete = true })
        },
    ) {
        Field(e.title, { e = e.copy(title = it) }, "Название")
        if (existing == null) TemplateChip(e) { e = it as Event }
        Field(e.location, { e = e.copy(location = it) }, "Место", leading = Icons.Filled.Place)
        SwitchRow("Весь день", e.allDay, { v ->
            e = if (v) e.copy(allDay = true, start = Fmt.startOfDay(e.start), end = Fmt.startOfDay(e.end))
            else e.copy(allDay = false, start = nextHour(e.start), end = nextHour(e.start) + Fmt.HOUR)
        })
        DateTimeField("Начало", e.start, { v ->
            val dur = e.end - e.start
            e = e.copy(start = v, end = v + maxOf(0, dur))
        }, withTime = !e.allDay)
        DateTimeField("Окончание", e.end, { e = e.copy(end = it) }, withTime = !e.allDay)
        Dropdown("Категория", Ui.categoryNames, e.category, { e = e.copy(category = it) })
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            CategoryColors.forEachIndexed { i, c ->
                Box(Modifier.size(28.dp).clip(SharpShapes.medium).background(c).clickable { e = e.copy(category = i) }, contentAlignment = Alignment.Center) {
                    if (i == e.category) Icon(Icons.Filled.Check, null, tint = Color.White, modifier = Modifier.size(16.dp))
                }
            }
        }
        val remIdx = Ui.reminderOptions.indexOfFirst { it.first == e.reminderMin }.coerceAtLeast(0)
        Dropdown("Напоминание", Ui.reminderOptions.map { it.second }, remIdx, { e = e.copy(reminderMin = Ui.reminderOptions[it].first) })
        RecurrenceEditor(e.start, e.recurSpec, { e = e.withRecur(it) }, allowExceptions = true)
        MarkdownEditor(e.description, { e = e.copy(description = it) }, "Описание", minLines = 3, onAttach = { a -> e = e.copy(attachments = e.attachments + a) }, attachments = e.attachments)
        AttachmentsSection(e.attachments) { e = e.copy(attachments = it); if (valid()) save() }
        TagsField(e.tags) { e = e.copy(tags = it) }
        LinksSection(e.ref, e.links, { e = e.copy(links = it) }, beforeOpen = { save() })
    }
    if (confirmDelete) ConfirmDialog("Удалить событие?", "Событие будет перемещено в корзину.", "Удалить", onConfirm = { Repo.delete(e.ref); nav.back() }, onDismiss = { confirmDelete = false })
}
