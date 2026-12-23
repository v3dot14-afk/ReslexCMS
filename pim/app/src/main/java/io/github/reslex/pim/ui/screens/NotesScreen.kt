@file:OptIn(ExperimentalMaterial3Api::class)

package io.github.reslex.pim.ui.screens

import io.github.reslex.pim.ui.theme.SharpShapes
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.NoteColorsDark
import io.github.reslex.pim.ui.theme.NoteColorsLight
import kotlinx.coroutines.launch
import java.time.LocalDate

@Composable
fun noteColor(i: Int): Color = (if (isDark()) NoteColorsDark else NoteColorsLight).getOrElse(i) { Color.Transparent }

@Composable
fun NotesScreen() {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    var view by remember { mutableIntStateOf(Prefs.noteView) }
    var query by remember { mutableStateOf("") }
    val tagF = tagFilterOf(ItemType.NOTE)
    val expanded = remember { mutableStateMapOf<String, Boolean>() }
    val all = db.notes.alive()
    val ids = all.map { it.id }.toSet()
    val children = remember(db) { all.filter { it.parentId.isNotBlank() && it.parentId in ids }.groupBy { it.parentId } }

    val selection = rememberSelection()
    val matched = all.filterTag(tagF).filter { query.isBlank() || it.title.contains(query, true) || it.content.contains(query, true) || it.tags.any { t -> t.contains(query, true) } }
    // видимые записи для «Выбрать все»: в дереве — с родителями, показанными ради иерархии
    fun visibleRefs(): List<String> {
        if (view != 0) return matched.map { it.ref }
        val byId = all.associateBy { it.id }
        val out = LinkedHashSet<String>()
        matched.forEach { n -> var cur: NoteItem? = n; var g = 0; while (cur != null && g++ < 50) { out += cur.ref; cur = byId[cur.parentId] } }
        return out.toList()
    }

    ModuleScaffold(
        "Заметки",
        selection = selection,
        selectionItems = { visibleRefs() },
        actions = { TagFilterAction(ItemType.NOTE) },
        fab = { FloatingActionButton(onClick = { nav.go(Route.EditNote(newId())) }) { Icon(Icons.Filled.Add, "Новая заметка") } },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            TabRow(selectedTabIndex = view) {
                Tab(selected = view == 0, onClick = { view = 0; Prefs.noteView = 0 }, text = { Text("Дерево") }, icon = { Icon(Icons.Filled.AccountTree, null) })
                Tab(selected = view == 1, onClick = { view = 1; Prefs.noteView = 1 }, text = { Text("Карточки") }, icon = { Icon(Icons.Filled.GridView, null) })
                Tab(selected = view == 2, onClick = { view = 2; Prefs.noteView = 2 }, text = { Text("Недавние") }, icon = { Icon(Icons.Filled.History, null) })
            }
            SearchBox(query, { query = it }, "Поиск в заметках")
            TagFilterBar(ItemType.NOTE)
            if (matched.isEmpty()) EmptyState(Icons.Filled.Description, "Заметок нет")
            when (view) {
                0 -> {
                    val byId = all.associateBy { it.id }
                    val visible = HashSet<String>()
                    matched.forEach { n -> var cur: NoteItem? = n; var g = 0; while (cur != null && g++ < 50) { visible += cur.id; cur = byId[cur.parentId] } }
                    val rows = ArrayList<Pair<NoteItem, Int>>()
                    fun walk(list: List<NoteItem>, depth: Int) {
                        list.filter { it.id in visible }.sortedWith(compareBy({ !it.pinned }, { it.displayTitle().lowercase() })).forEach { n ->
                            rows += n to depth
                            if ((expanded[n.id] ?: true) && depth < 30) walk(children[n.id].orEmpty(), depth + 1)
                        }
                    }
                    walk(all.filter { it.parentId.isBlank() || it.parentId !in ids }, 0)
                    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 88.dp)) {
                        items(rows, key = { it.first.id }) { (n, depth) ->
                            val hasCh = children[n.id].orEmpty().isNotEmpty()
                            Row(
                                Modifier.fillMaxWidth().selectableItem(n.ref) { nav.go(Route.EditNote(n.id)) }.padding(start = (8 + depth * 20).dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                if (hasCh) IconButton(onClick = { expanded[n.id] = !(expanded[n.id] ?: true) }, modifier = Modifier.size(32.dp)) {
                                    Icon(if (expanded[n.id] ?: true) Icons.Filled.ExpandMore else Icons.Filled.ChevronRight, null)
                                } else Spacer(Modifier.width(32.dp))
                                Icon(if (hasCh) Icons.Filled.Folder else Icons.Filled.Description, null, tint = if (n.color > 0) noteColor(n.color).copy(alpha = 1f) else MaterialTheme.colorScheme.primary)
                                Spacer(Modifier.width(10.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(n.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Medium)
                                    Text(snippet(n), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    ItemMeta(n)
                                }
                                if (n.pinned) Icon(Icons.Filled.PushPin, "Закреплена", Modifier.size(16.dp), tint = MaterialTheme.colorScheme.tertiary)
                                IconButton(onClick = { nav.go(Route.EditNote(newId(), parentId = n.id)) }) { Icon(Icons.Filled.NoteAdd, "Вложенная заметка", tint = MaterialTheme.colorScheme.outline) }
                            }
                        }
                    }
                }
                1 -> LazyVerticalGrid(GridCells.Adaptive(160.dp), contentPadding = PaddingValues(8.dp, 8.dp, 8.dp, 88.dp), modifier = Modifier.fillMaxSize()) {
                    items(matched.sortedWith(compareBy({ !it.pinned }, { -it.modified })), key = { it.id }) { n -> NoteCard(n) { nav.go(Route.EditNote(n.id)) } }
                }
                else -> LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 88.dp)) {
                    items(matched.sortedByDescending { it.modified }, key = { it.id }) { n ->
                        ListItem(
                            headlineContent = { Text(n.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            supportingContent = { Column { Text(snippet(n), maxLines = 2, overflow = TextOverflow.Ellipsis); ItemMeta(n) } },
                            trailingContent = { Text(Fmt.smart(n.modified), style = MaterialTheme.typography.bodySmall) },
                            leadingContent = { SelectionLeading(n.ref) { Box(Modifier.size(12.dp).clip(CircleShape).background(if (n.color > 0) noteColor(n.color) else MaterialTheme.colorScheme.outlineVariant)) } },
                            modifier = Modifier.selectableItem(n.ref) { nav.go(Route.EditNote(n.id)) },
                        )
                    }
                }
            }
        }
    }
}

private fun snippet(n: NoteItem) = n.content.lineSequence().map { it.trim().trimStart('#', '-', '>', '*', ' ') }.firstOrNull { it.isNotBlank() && it != n.title } ?: ""

@Composable
private fun NoteCard(n: NoteItem, onClick: () -> Unit) {
    val bg = if (n.color > 0) noteColor(n.color) else MaterialTheme.colorScheme.surfaceVariant
    Card(
        Modifier.padding(4.dp).fillMaxWidth().heightIn(min = 120.dp).selectableItem(n.ref, onClick),
        colors = CardDefaults.cardColors(containerColor = bg),
    ) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(n.displayTitle(), fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                if (n.pinned) Icon(Icons.Filled.PushPin, null, Modifier.size(14.dp))
            }
            Spacer(Modifier.height(4.dp))
            Text(n.content.replace(Regex("[#*>`]"), "").trim().take(300), style = MaterialTheme.typography.bodySmall, maxLines = 7, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(4.dp))
            ItemMeta(n)
        }
    }
}

@Composable
fun NoteEditor(r: Route.EditNote) {
    val nav = LocalNav.current
    val db by Repo.db.collectAsState()
    val existing = remember { Repo.db.value.notes.find { it.id == r.id } }
    var n by remember { mutableStateOf(existing ?: NoteItem(id = r.id, parentId = r.parentId, links = NewItemLinks.of(r.id), tags = NewItemLinks.tagsOf(r.id))) }
    var reading by remember { mutableStateOf(false) }
    var props by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var tocOpen by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    fun valid() = n.title.isNotBlank() || n.content.isNotBlank() || n.attachments.isNotEmpty() || existing != null
    fun save() { if (valid() && n != Repo.db.value.notes.find { it.id == n.id }) Repo.save(n.copy(modified = now())) }
    fun close() { save(); nav.back() }

    val blocks = remember(n.content) { parseMarkdown(n.content) }
    val headings = blocks.withIndex().filter { it.value is MdHeading }

    EditorScaffold(
        if (existing == null) "Новая заметка" else "Заметка",
        onBack = { close() }, onSave = { close() },
        scrollable = !reading,
        actions = {
            if (reading && headings.isNotEmpty()) Box {
                IconButton(onClick = { tocOpen = true }) { Icon(Icons.Filled.Toc, "Оглавление") }
                DropdownMenu(tocOpen, { tocOpen = false }) {
                    headings.forEach { (idx, b) ->
                        val h = b as MdHeading
                        DropdownMenuItem(text = { Text("  ".repeat(h.level - 1) + h.text, maxLines = 1) }, onClick = {
                            tocOpen = false; scope.launch { listState.animateScrollToItem(idx + 1) }
                        })
                    }
                }
            }
            IconButton(onClick = { reading = !reading }) {
                Icon(if (reading) Icons.Filled.Edit else Icons.Filled.ChromeReaderMode, if (reading) "Редактировать" else "Режим чтения")
            }
        },
        menu = { closeMenu ->
            DropdownShareItem({ n }, closeMenu)
            DropdownMenuItem(text = { Text(if (n.pinned) "Открепить стикер" else "Закрепить стикер") }, leadingIcon = { Icon(Icons.Filled.PushPin, null) }, onClick = { closeMenu(); n = n.copy(pinned = !n.pinned) })
            DropdownMenuItem(text = { Text("Преобразовать в задачу") }, leadingIcon = { Icon(Icons.Filled.TaskAlt, null) }, onClick = {
                closeMenu(); save()
                val t = TaskItem(title = n.displayTitle(), notes = n.content, tags = n.tags, links = listOf(n.ref))
                Repo.save(t); nav.replace(Route.EditTask(t.id))
            })
            DropdownMenuItem(text = { Text("Сделать карту мыслей") }, leadingIcon = { Icon(Icons.Filled.AccountTree, null) }, onClick = {
                closeMenu(); save()
                val mm = MindOps.fromMarkdown(n.content, n.displayTitle()).copy(tags = n.tags, links = listOf(n.ref))
                Repo.save(mm); nav.go(Route.EditMindMap(mm.id))
            })
            DropdownMenuItem(text = { Text("Дублировать") }, leadingIcon = { Icon(Icons.Filled.ContentCopy, null) }, onClick = {
                closeMenu(); save()
                val c = n.copy(id = newId(), title = n.displayTitle() + " (копия)", links = emptyList(), attachments = Repo.cloneAttachments(n.attachments), created = now())
                Repo.save(c); nav.replace(Route.EditNote(c.id))
            })
            DropdownTemplateItems({ n }, { n = it as NoteItem }, closeMenu)
            DropdownPrintItem({ n }, closeMenu)
            DropdownMenuItem(text = { Text("Отменить изменения") }, leadingIcon = { Icon(Icons.Filled.Undo, null) }, onClick = { closeMenu(); nav.back() })
            if (existing != null) DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { closeMenu(); confirmDelete = true })
        },
    ) {
        if (reading) {
            val bg = if (n.color > 0) noteColor(n.color) else Color.Transparent
            LazyColumn(state = listState, modifier = Modifier.fillMaxSize().background(bg), contentPadding = PaddingValues(16.dp)) {
                item { Text(n.displayTitle(), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold) }
                itemsIndexed(blocks) { _, b -> MdBlockView(b, { line -> n = n.copy(content = toggleCheckLine(n.content, line)) }, n.attachments) }
                if (blocks.isEmpty()) item { Text("Пустая заметка. Нажмите ✎, чтобы редактировать.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                item { Column { Spacer(Modifier.height(16.dp)); TagRow(n.tags) } }
                item { Column { AttachmentsSection(n.attachments) { n = n.copy(attachments = it); save() } } }
                item {
                    Column {
                        LinksSection(n.ref, n.links, { n = n.copy(links = it) }, beforeOpen = { save() })
                        Text("Изменена: ${Fmt.dateTime(n.modified)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        } else {
            OutlinedTextField(
                n.title, { n = n.copy(title = it) }, placeholder = { Text("Заголовок") }, singleLine = true,
                textStyle = MaterialTheme.typography.titleLarge, modifier = Modifier.fillMaxWidth(),
            )
            if (existing == null) TemplateChip(n) { n = it as NoteItem }
            MarkdownEditor(n.content, { n = n.copy(content = it) }, "Текст", minLines = 10, fullToolbar = true, onAttach = { a -> n = n.copy(attachments = n.attachments + a) }, attachments = n.attachments)
            AttachmentsSection(n.attachments) { n = n.copy(attachments = it); save() }
            TagsField(n.tags) { n = n.copy(tags = it) }
            LinksSection(n.ref, n.links, { n = n.copy(links = it) }, beforeOpen = { save() })
            // редко используемые свойства — в свёрнутом блоке, чтобы форма была короче
            val alive = db.notes.alive()
            val parentTitle = alive.find { it.id == n.parentId }?.displayTitle()
            Surface(onClick = { props = !props }, shape = RoundedCornerShape(4.dp), color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f), modifier = Modifier.fillMaxWidth()) {
                Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Tune, null)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Цвет, стикер, папка")
                        Text(listOfNotNull(if (n.pinned) "закреплена" else null, parentTitle?.let { "в «$it»" } ?: "корневая").joinToString(" · "),
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Icon(if (props) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore, null)
                }
            }
            if (props) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    (0 until NoteColorsLight.size).forEach { i ->
                        Box(
                            Modifier.size(30.dp).clip(SharpShapes.medium).background(if (i == 0) MaterialTheme.colorScheme.surface else noteColor(i))
                                .border(if (n.color == i) 2.dp else 1.dp, if (n.color == i) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline, SharpShapes.medium)
                                .clickable { n = n.copy(color = i) },
                        )
                    }
                }
                SwitchRow("Закрепить (стикер на виджете и «Сегодня»)", n.pinned, { n = n.copy(pinned = it) })
                val excluded = remember(db) { Repo.descendants(alive.map { it.id to it.parentId }, n.id) + n.id }
                val parents = alive.filter { it.id !in excluded }
                Dropdown("Родительская заметка", listOf("— Нет (корневая) —") + parents.map { it.displayTitle() }, parents.indexOfFirst { it.id == n.parentId } + 1,
                    { i -> n = n.copy(parentId = if (i == 0) "" else parents[i - 1].id) })
            }
        }
    }
    if (confirmDelete) ConfirmDialog("Удалить заметку?", "Заметка и вложенные заметки будут перемещены в корзину.", "Удалить", onConfirm = { Repo.delete(n.ref); nav.back() }, onDismiss = { confirmDelete = false })
}
