@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package io.github.reslex.pim.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.PriorityColors

object Tasks {
    fun toggleDone(t: TaskItem) {
        val done = !t.done
        Repo.save(t.copy(status = if (done) TaskStatus.DONE else TaskStatus.NOT_STARTED, percent = if (done) 100 else 0, completedAt = if (done) now() else 0L, modified = now()))
    }

    fun setStatus(t: TaskItem, s: TaskStatus) {
        Repo.save(t.copy(status = s, percent = if (s == TaskStatus.DONE) 100 else if (t.percent == 100) 0 else t.percent, completedAt = if (s == TaskStatus.DONE) now() else 0L, modified = now()))
    }

    /** Процент выполнения с учётом подзадач (автоматический расчёт для родителя). */
    fun effectivePercent(t: TaskItem, children: Map<String, List<TaskItem>>, depth: Int = 0): Int {
        val ch = children[t.id].orEmpty()
        if (ch.isEmpty() || depth > 20) return if (t.done) 100 else t.percent
        return ch.map { effectivePercent(it, children, depth + 1) }.average().toInt()
    }
}

private val filterNames = listOf("Все", "Активные", "Сегодня", "Просроченные", "Выполненные", "Высокий приоритет")
private val sortNames = listOf("Вручную (по созданию)", "По сроку", "По приоритету", "По названию")

@Composable
fun TasksScreen() {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    var view by remember { mutableIntStateOf(Prefs.taskView) }
    var filter by remember { mutableIntStateOf(1) }
    var sort by remember { mutableIntStateOf(0) }
    var query by remember { mutableStateOf("") }
    val tagF = tagFilterOf(ItemType.TASK)
    var sortMenu by remember { mutableStateOf(false) }
    var moreMenu by remember { mutableStateOf(false) }
    var adv by remember { mutableStateOf(TaskFilter.fromJson(Prefs.taskFilter)) }
    var advDialog by remember { mutableStateOf(false) }
    var colsDialog by remember { mutableStateOf(false) }
    var printDialog by remember { mutableStateOf(false) }
    var cols by remember { mutableStateOf(Prefs.taskColumns) }
    val csvImport = rememberCsvImporter(CsvKind.TASKS)
    val expanded = remember { mutableStateMapOf<String, Boolean>() }

    val all = db.tasks.alive()
    val ids = all.map { it.id }.toSet()
    val children = remember(db) { all.filter { it.parentId.isNotBlank() && it.parentId in ids }.groupBy { it.parentId } }
    val today = Fmt.today(); val tomorrow = Fmt.addDays(today, 1)
    fun matches(t: TaskItem): Boolean {
        val f = when (filter) {
            1 -> !t.done
            2 -> !t.done && t.due in 1 until tomorrow && t.due >= today
            3 -> !t.done && t.due in 1 until today
            4 -> t.done
            5 -> t.priority >= 2 && !t.done
            else -> true
        }
        return f && adv.matches(t) && (tagF == null || t.hasTag(tagF)) && (query.isBlank() || t.title.contains(query, true) || t.notes.contains(query, true) || t.tags.any { it.contains(query, true) })
    }
    val comparator: Comparator<TaskItem> = when (sort) {
        1 -> compareBy({ it.done }, { if (it.due == 0L) Long.MAX_VALUE else it.due })
        2 -> compareBy({ it.done }, { -it.priority }, { it.created })
        3 -> compareBy({ it.done }, { it.title.lowercase() })
        else -> compareBy({ it.done }, { it.created })
    }

    val selection = rememberSelection()
    // видимые записи для «Выбрать все»: в дереве — с предками, показанными ради иерархии
    fun visibleRefs(): List<String> {
        if (view == 2) return all.filter { (query.isBlank() || it.title.contains(query, true)) && adv.matches(it) && (tagF == null || it.hasTag(tagF)) }.map { it.ref }
        val m = all.filter { matches(it) }
        if (view == 1) return m.map { it.ref }
        val byId = all.associateBy { it.id }
        val out = LinkedHashSet<String>()
        m.forEach { t -> var cur: TaskItem? = t; var g = 0; while (cur != null && g++ < 50) { out += cur.ref; cur = byId[cur.parentId] } }
        return out.toList()
    }

    ModuleScaffold(
        "Задачи",
        selection = selection,
        selectionItems = { visibleRefs() },
        actions = {
            TagFilterAction(ItemType.TASK)
            Box {
                IconButton(onClick = { sortMenu = true }) { Icon(Icons.AutoMirrored.Filled.Sort, "Сортировка") }
                DropdownMenu(sortMenu, { sortMenu = false }) {
                    sortNames.forEachIndexed { i, s ->
                        DropdownMenuItem(text = { Text(s) }, leadingIcon = { if (i == sort) Icon(Icons.Filled.Check, null) }, onClick = { sort = i; sortMenu = false })
                    }
                }
            }
            Box {
                IconButton(onClick = { moreMenu = true }) { Icon(Icons.Filled.MoreVert, "Ещё") }
                DropdownMenu(moreMenu, { moreMenu = false }) {
                    DropdownMenuItem(text = { Text(if (adv.isEmpty) "Фильтр…" else "Фильтр (${adv.count})…") }, leadingIcon = { Icon(Icons.Filled.FilterAlt, null) }, onClick = { moreMenu = false; advDialog = true })
                    DropdownMenuItem(text = { Text("Поля в списке…") }, leadingIcon = { Icon(Icons.Filled.ViewColumn, null) }, onClick = { moreMenu = false; colsDialog = true })
                    DropdownMenuItem(text = { Text("Печать и экспорт…") }, leadingIcon = { Icon(Icons.Filled.Print, null) }, onClick = { moreMenu = false; printDialog = true })
                    DropdownMenuItem(text = { Text("Импорт из CSV…") }, leadingIcon = { Icon(Icons.Filled.TableChart, null) }, onClick = { moreMenu = false; csvImport() })
                }
            }
        },
        fab = { FloatingActionButton(onClick = { nav.go(Route.EditTask(newId())) }) { Icon(Icons.Filled.Add, "Новая задача") } },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            TabRow(selectedTabIndex = view) {
                listOf("Дерево" to Icons.Filled.AccountTree, "Список" to Icons.Filled.Checklist, "Канбан" to Icons.Filled.ViewColumn).forEachIndexed { i, (s, ic) ->
                    Tab(selected = view == i, onClick = { view = i; Prefs.taskView = i }, text = { Text(s) }, icon = { Icon(ic, null) })
                }
            }
            SearchBox(query, { query = it }, "Поиск задач")
            TagFilterBar(ItemType.TASK)
            if (!adv.isEmpty) Row(Modifier.padding(horizontal = 12.dp, vertical = 2.dp)) {
                InputChip(true, { advDialog = true }, label = { Text("Фильтр: условий ${adv.count}") }, leadingIcon = { Icon(Icons.Filled.FilterAlt, null, Modifier.size(16.dp)) },
                    trailingIcon = { Icon(Icons.Filled.Close, "Сбросить", Modifier.size(16.dp).clickable { adv = TaskFilter(); Prefs.taskFilter = "" }) })
            }
            if (view != 2) {
                Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    filterNames.forEachIndexed { i, s -> FilterChip(selected = filter == i, onClick = { filter = i }, label = { Text(s) }) }
                }
            }
            when (view) {
                0 -> {
                    // дерево: показываем совпадения и их предков
                    val matched = all.filter { matches(it) }
                    val visibleIds = HashSet<String>()
                    val byId = all.associateBy { it.id }
                    matched.forEach { t ->
                        var cur: TaskItem? = t; var g = 0
                        while (cur != null && g++ < 50) { visibleIds += cur.id; cur = byId[cur.parentId] }
                    }
                    val rows = ArrayList<Pair<TaskItem, Int>>()
                    fun walk(list: List<TaskItem>, depth: Int) {
                        list.filter { it.id in visibleIds }.sortedWith(comparator).forEach { t ->
                            rows += t to depth
                            val open = expanded[t.id] ?: true
                            if (open && depth < 30) walk(children[t.id].orEmpty(), depth + 1)
                        }
                    }
                    walk(all.filter { it.parentId.isBlank() || it.parentId !in ids }, 0)
                    if (rows.isEmpty()) EmptyState(Icons.Filled.TaskAlt, "Задач нет")
                    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 88.dp)) {
                        items(rows, key = { it.first.id }) { (t, depth) ->
                            val hasCh = children[t.id].orEmpty().isNotEmpty()
                            TaskRow(t, depth, Tasks.effectivePercent(t, children), hasCh, expanded[t.id] ?: true, cols = cols,
                                onExpand = { expanded[t.id] = !(expanded[t.id] ?: true) },
                                onAddSub = { nav.go(Route.EditTask(newId(), parentId = t.id)) })
                        }
                    }
                }
                1 -> {
                    val list = all.filter { matches(it) }.sortedWith(comparator)
                    if (list.isEmpty()) EmptyState(Icons.Filled.TaskAlt, "Задач нет")
                    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 88.dp)) {
                        items(list, key = { it.id }) { t ->
                            TaskRow(t, 0, Tasks.effectivePercent(t, children), false, false, onExpand = {}, onAddSub = null, parentTitle = db.tasks.find { it.id == t.parentId }?.title, cols = cols)
                        }
                    }
                }
                else -> KanbanBoard(all.filter { (query.isBlank() || it.title.contains(query, true)) && adv.matches(it) && (tagF == null || it.hasTag(tagF)) }.sortedWith(comparator), children)
            }
        }
    }
    if (advDialog) TaskFilterDialog(adv, { adv = it; Prefs.taskFilter = if (it.isEmpty) "" else it.toJson() }) { advDialog = false }
    if (colsDialog) TaskColumnsDialog({ colsDialog = false }) { cols = it }
    if (printDialog) {
        val list = if (view == 2) all.filter { adv.matches(it) && (tagF == null || it.hasTag(tagF)) } else all.filter { matches(it) }
        // для иерархии добавляем предков, чтобы подзадачи не терялись
        val byId = all.associateBy { it.id }
        val withParents = LinkedHashSet<TaskItem>()
        list.sortedWith(comparator).forEach { t -> var cur: TaskItem? = t; var g = 0; while (cur != null && g++ < 50) { withParents += cur; cur = byId[cur.parentId] } }
        TaskPrintDialog(withParents.toList(), "Задачи — " + filterNames[filter]) { printDialog = false }
    }
}

@Composable
private fun TaskRow(
    t: TaskItem, depth: Int, percent: Int, hasChildren: Boolean, isOpen: Boolean,
    onExpand: () -> Unit, onAddSub: (() -> Unit)?, parentTitle: String? = null, cols: Set<String> = Prefs.taskColumns,
) {
    val nav = LocalNav.current
    val overdue = !t.done && t.due in 1 until now()
    Row(
        Modifier.fillMaxWidth().selectableItem(t.ref) { nav.go(Route.EditTask(t.id)) }.padding(start = (8 + depth * 20).dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.width(4.dp).height(36.dp).clip(RoundedCornerShape(2.dp)).background(PriorityColors[t.priority.coerceIn(0, 3)]))
        if (hasChildren) IconButton(onClick = onExpand, modifier = Modifier.size(32.dp)) {
            Icon(if (isOpen) Icons.Filled.ExpandMore else Icons.Filled.ChevronRight, null)
        } else Spacer(Modifier.width(if (depth > 0 || onAddSub != null) 32.dp else 4.dp))
        Checkbox(checked = t.done, onCheckedChange = { Tasks.toggleDone(t) })
        Column(Modifier.weight(1f).padding(vertical = 6.dp)) {
            Text(
                t.displayTitle(), maxLines = 2, overflow = TextOverflow.Ellipsis,
                textDecoration = if (t.done) TextDecoration.LineThrough else null,
                color = if (t.done) MaterialTheme.colorScheme.outline else MaterialTheme.colorScheme.onSurface,
                fontWeight = if (hasChildren) FontWeight.SemiBold else FontWeight.Normal,
            )
            val sub = buildList {
                if (parentTitle != null) add("↳ $parentTitle")
                if ("status" in cols && t.status != TaskStatus.NOT_STARTED && !t.done) add(t.status.title)
                if ("priority" in cols && t.priority != 1) add(Ui.priorityNames.getOrElse(t.priority) { "" })
                if ("start" in cols && t.start > 0) add("начало: " + Fmt.relativeDay(t.start))
                if ("due" in cols && t.due > 0) add("срок: " + Fmt.relativeDay(t.due))
                if ("category" in cols && t.category > 0) add(Repo.db.value.categoryName(t.category))
                if ("reminder" in cols && t.reminderAt > now()) add("🔔 " + Fmt.smart(t.reminderAt))
                if ("created" in cols) add("создана " + Fmt.date(t.created))
            }.joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = if (overdue) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            if ("notes" in cols && t.notes.isNotBlank()) Text(t.notes.lineSequence().firstOrNull { it.isNotBlank() }.orEmpty().trimStart('#', '-', '*', ' ').take(120),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if ("percent" in cols && percent in 1..99) LinearProgressIndicator(progress = { percent / 100f }, modifier = Modifier.fillMaxWidth(0.6f).padding(top = 3.dp))
            if ("tags" in cols) ItemMeta(t)
        }
        if ("percent" in cols && percent in 1..99) Text("$percent%", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (onAddSub != null) IconButton(onClick = onAddSub) { Icon(Icons.Filled.AddTask, "Подзадача", tint = MaterialTheme.colorScheme.outline) }
    }
}

@Composable
private fun KanbanBoard(tasks: List<TaskItem>, children: Map<String, List<TaskItem>>) {
    val nav = LocalNav.current
    Row(Modifier.fillMaxSize().horizontalScroll(rememberScrollState()).padding(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        TaskStatus.entries.forEach { st ->
            val col = tasks.filter { it.status == st }
            Column(
                Modifier.width(270.dp).fillMaxHeight().clip(RoundedCornerShape(4.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)).padding(8.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(st.title, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    Badge { Text("${col.size}") }
                    IconButton(onClick = { nav.go(Route.EditTask(newId(), status = st.ordinal)) }) { Icon(Icons.Filled.Add, "Добавить") }
                }
                LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp), contentPadding = PaddingValues(bottom = 80.dp)) {
                    items(col, key = { it.id }) { t ->
                        ElevatedCard(Modifier.fillMaxWidth().selectableItem(t.ref) { nav.go(Route.EditTask(t.id)) }) {
                            Column(Modifier.padding(10.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    ColorDot(PriorityColors[t.priority.coerceIn(0, 3)])
                                    Spacer(Modifier.width(6.dp))
                                    Text(t.displayTitle(), fontWeight = FontWeight.Medium, maxLines = 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                                }
                                if (t.due > 0) Text("Срок: ${Fmt.relativeDay(t.due)}", style = MaterialTheme.typography.bodySmall,
                                    color = if (!t.done && t.due < now()) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant)
                                val pc = Tasks.effectivePercent(t, children)
                                if (pc in 1..99) LinearProgressIndicator(progress = { pc / 100f }, modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp))
                                ItemMeta(t)
                                Row {
                                    if (st.ordinal > 0) IconButton(onClick = { Tasks.setStatus(t, TaskStatus.entries[st.ordinal - 1]) }, modifier = Modifier.size(32.dp)) {
                                        Icon(Icons.AutoMirrored.Filled.ArrowBack, "Влево", Modifier.size(18.dp))
                                    }
                                    Spacer(Modifier.weight(1f))
                                    if (st.ordinal < TaskStatus.entries.size - 1) IconButton(onClick = { Tasks.setStatus(t, TaskStatus.entries[st.ordinal + 1]) }, modifier = Modifier.size(32.dp)) {
                                        Icon(Icons.AutoMirrored.Filled.ArrowForward, "Вправо", Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------- Редактор задачи ----------------

@Composable
fun TaskEditor(r: Route.EditTask) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val db by Repo.db.collectAsState()
    val existing = remember { Repo.db.value.tasks.find { it.id == r.id } }
    var t by remember { mutableStateOf(existing ?: TaskItem(id = r.id, parentId = r.parentId, links = NewItemLinks.of(r.id), tags = NewItemLinks.tagsOf(r.id), due = r.due, status = TaskStatus.entries[r.status.coerceIn(0, 3)], percent = if (r.status == 3) 100 else 0)) }
    var confirmDelete by remember { mutableStateOf(false) }
    fun valid() = t.title.isNotBlank() || existing != null
    fun save() { if (valid()) Repo.save(t.copy(modified = now())) }
    fun close() { save(); nav.back() }

    val alive = db.tasks.alive()
    val excluded = remember(db) { Repo.descendants(alive.map { it.id to it.parentId }, t.id) + t.id }
    val parents = alive.filter { it.id !in excluded }
    val subtasks = alive.filter { it.parentId == t.id }

    EditorScaffold(
        if (existing == null) "Новая задача" else "Задача",
        onBack = { close() }, onSave = { close() },
        menu = { closeMenu ->
            DropdownShareItem({ t }, closeMenu)
            DropdownMenuItem(text = { Text("Дублировать") }, leadingIcon = { Icon(Icons.Filled.ContentCopy, null) }, onClick = {
                closeMenu(); save()
                val c = t.copy(id = newId(), title = t.title + " (копия)", links = emptyList(), attachments = Repo.cloneAttachments(t.attachments), created = now())
                Repo.save(c); nav.replace(Route.EditTask(c.id))
            })
            DropdownMenuItem(text = { Text("Создать событие") }, leadingIcon = { Icon(Icons.Filled.Event, null) }, onClick = {
                closeMenu(); save()
                val st = if (t.due > 0) t.due else nextHour()
                val e = Event(title = t.title, description = t.notes, start = st, end = st + Fmt.HOUR, tags = t.tags, links = listOf(t.ref))
                Repo.save(e); toast(ctx, "Событие создано"); nav.replace(Route.EditEvent(e.id))
            })
            DropdownTemplateItems({ t }, { t = it as TaskItem }, closeMenu)
            DropdownPrintItem({ t }, closeMenu)
            DropdownMenuItem(text = { Text("Отменить изменения") }, leadingIcon = { Icon(Icons.Filled.Undo, null) }, onClick = { closeMenu(); nav.back() })
            if (existing != null) DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { closeMenu(); confirmDelete = true })
        },
    ) {
        Field(t.title, { t = t.copy(title = it) }, "Название")
        if (existing == null) TemplateChip(t) { t = it as TaskItem }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Dropdown("Приоритет", Ui.priorityNames, t.priority, { t = t.copy(priority = it) }, Modifier.weight(1f))
            Dropdown("Статус", TaskStatus.entries.map { it.title }, t.status.ordinal, { i ->
                val s = TaskStatus.entries[i]
                t = t.copy(status = s, percent = if (s == TaskStatus.DONE) 100 else if (t.percent == 100) 0 else t.percent, completedAt = if (s == TaskStatus.DONE) now() else 0L)
            }, Modifier.weight(1f))
        }
        Text("Выполнено: ${t.percent}%", style = MaterialTheme.typography.bodyMedium)
        Slider(value = t.percent.toFloat(), onValueChange = { v ->
            val pc = (v / 10).toInt() * 10
            t = t.copy(percent = pc, status = when { pc == 100 -> TaskStatus.DONE; pc > 0 && t.status == TaskStatus.NOT_STARTED -> TaskStatus.IN_PROGRESS; pc < 100 && t.status == TaskStatus.DONE -> TaskStatus.IN_PROGRESS; else -> t.status })
        }, valueRange = 0f..100f, steps = 9)
        if (subtasks.isNotEmpty()) {
            val children = alive.filter { it.parentId.isNotBlank() }.groupBy { it.parentId }
            Text("По подзадачам: ${Tasks.effectivePercent(t, children)}%", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        DateTimeField("Начало", t.start, { t = t.copy(start = it) }, clearable = true)
        DateTimeField("Срок", t.due, { t = t.copy(due = it) }, clearable = true)
        DateTimeField("Напоминание", t.reminderAt, { t = t.copy(reminderAt = it) }, clearable = true)
        RecurrenceEditor(if (t.due > 0) t.due else t.start, t.recurSpec, { t = t.withRecur(it) }, allowExceptions = false)
        if (t.recurrence != Recurrence.NONE) {
            Text("После выполнения будет создана следующая задача со сдвинутым сроком.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        val parentOpts = listOf("— Нет (корневая) —") + parents.map { it.displayTitle() }
        val pIdx = parents.indexOfFirst { it.id == t.parentId } + 1
        Dropdown("Родительская задача", parentOpts, pIdx, { i -> t = t.copy(parentId = if (i == 0) "" else parents[i - 1].id) })
        MarkdownEditor(t.notes, { t = t.copy(notes = it) }, "Заметки", minLines = 3, onAttach = { a -> t = t.copy(attachments = t.attachments + a) }, attachments = t.attachments)
        AttachmentsSection(t.attachments) { t = t.copy(attachments = it); save() }
        TagsField(t.tags) { t = t.copy(tags = it) }

        SectionTitle("Подзадачи (${subtasks.size})")
        subtasks.forEach { s ->
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().clickable { save(); nav.go(Route.EditTask(s.id)) }) {
                Checkbox(checked = s.done, onCheckedChange = { Tasks.toggleDone(s) })
                Text(s.displayTitle(), Modifier.weight(1f), textDecoration = if (s.done) TextDecoration.LineThrough else null)
            }
        }
        var newSub by remember { mutableStateOf("") }
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(newSub, { newSub = it }, placeholder = { Text("Новая подзадача") }, singleLine = true, modifier = Modifier.weight(1f))
            IconButton(onClick = {
                if (newSub.isNotBlank()) {
                    if (existing == null && t.title.isBlank()) t = t.copy(title = "Новая задача")
                    save()
                    Repo.save(TaskItem(parentId = t.id, title = newSub.trim(), priority = t.priority))
                    newSub = ""
                }
            }) { Icon(Icons.Filled.Add, "Добавить подзадачу") }
        }
        LinksSection(t.ref, t.links, { t = t.copy(links = it) }, beforeOpen = { save() })
        if (existing != null) Text("Создана: ${Fmt.dateTime(t.created)}" + if (t.completedAt > 0) " · выполнена: ${Fmt.dateTime(t.completedAt)}" else "",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    if (confirmDelete) ConfirmDialog("Удалить задачу?", "Задача и все подзадачи будут перемещены в корзину.", "Удалить", onConfirm = { Repo.delete(t.ref); nav.back() }, onDismiss = { confirmDelete = false })
}
