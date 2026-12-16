@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class, ExperimentalFoundationApi::class)

package io.github.reslex.pim.ui.screens

import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.automirrored.filled.Redo
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.mindmap.*
import io.github.reslex.pim.ui.theme.ButtonShape
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.math.min

private val SmallShape = RoundedCornerShape(4.dp)

/** Значки узлов. */
private val NodeIcons = listOf("⭐", "❗", "❓", "💡", "✅", "❌", "🔥", "🎯", "📌", "📅", "💰", "👤", "⚠️", "🚀", "❤️", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣")

@Composable
fun mindColors(): MindColors {
    val cs = MaterialTheme.colorScheme
    return MindColors(
        background = cs.background, text = cs.onBackground, muted = cs.onSurfaceVariant, surface = cs.surface,
        selection = cs.primary, grid = cs.onBackground.copy(alpha = 0.09f), font = MaterialTheme.typography.bodyMedium.fontFamily,
    )
}

/** Текст узла с украшениями: статус связанной задачи, значок, признак связи и заметки. */
private fun nodeLabel(db: Db, n: MindNode): String = buildString {
    if (n.ref.startsWith("T:")) (db.find(n.ref) as? TaskItem)?.let { append(if (it.done) "☑ " else "☐ ") }
    if (n.icon.isNotBlank()) append(n.icon).append(' ')
    append(n.text)
    if (n.ref.isNotBlank() && !n.ref.startsWith("T:")) append("  ↗")
    if (n.note.isNotBlank()) append("  ✎")
}

// =====================================================================
// Список карт
// =====================================================================

@Composable
fun MindMapsScreen() {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    var query by remember { mutableStateOf("") }
    var create by remember { mutableStateOf(false) }
    val tagF = tagFilterOf(ItemType.MINDMAP)
    val list = db.mindmaps.alive().filterTag(tagF)
        .filter { query.isBlank() || it.searchText().contains(query, true) || it.tags.any { t -> t.contains(query, true) } }
        .sortedByDescending { it.modified }

    val selection = rememberSelection()
    ModuleScaffold(
        "Карты мыслей",
        selection = selection,
        selectionItems = { list.map { it.ref } },
        subtitle = if (db.mindmaps.alive().isEmpty()) null else "Карт: ${db.mindmaps.alive().size}",
        actions = { TagFilterAction(ItemType.MINDMAP) },
        fab = { ExtendedFloatingActionButton(onClick = { create = true }, icon = { Icon(Icons.Filled.Add, null) }, text = { Text("Новая карта") }) },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            SearchBox(query, { query = it }, "Поиск по картам и узлам")
            TagFilterBar(ItemType.MINDMAP)
            if (list.isEmpty()) {
                Column(Modifier.fillMaxSize().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                    Icon(Icons.Filled.AccountTree, null, Modifier.size(56.dp), tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.height(12.dp))
                    Text(if (query.isBlank() && tagF == null) "Здесь будут ваши карты мыслей" else "Ничего не найдено", style = MaterialTheme.typography.titleMedium)
                    Text(
                        "Записывайте идеи деревом: главная тема в центре, ветви вокруг. Узлы можно связывать с задачами, заметками и событиями.",
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                    Spacer(Modifier.height(16.dp))
                    Button(shape = ButtonShape, onClick = { create = true }) { Text("Создать карту") }
                }
            } else {
                LazyVerticalGrid(
                    GridCells.Adaptive(170.dp), Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(start = 12.dp, end = 12.dp, top = 4.dp, bottom = 96.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(list, key = { it.id }) { m -> MindCard(m, linkCountOf(db, m)) { nav.go(Route.EditMindMap(m.id)) } }
                }
            }
        }
    }
    if (create) NewMindMapDialog(onDismiss = { create = false }) { m ->
        create = false
        Repo.save(m)
        nav.go(Route.EditMindMap(m.id))
    }
}

@Composable
private fun MindCard(m: MindMap, links: Int, onClick: () -> Unit) {
    OutlinedCard(shape = SmallShape, modifier = Modifier.fillMaxWidth().clip(SmallShape).selectableItem(m.ref, onClick)) {
        MindPreview(m, Modifier.fillMaxWidth().height(118.dp))
        Column(Modifier.padding(horizontal = 10.dp, vertical = 8.dp)) {
            Text(m.displayTitle(), fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("Узлов: ${m.nodes.size} · ${Fmt.date(m.modified)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (m.tags.isNotEmpty() || links > 0) { Spacer(Modifier.height(4.dp)); TagRow(m.tags, links) }
        }
    }
}

/** Миниатюра карты (первые уровни), вписанная в прямоугольник. */
@Composable
fun MindPreview(m: MindMap, modifier: Modifier = Modifier) {
    val measurer = rememberTextMeasurer(cacheSize = 64)
    val density = LocalDensity.current
    val colors = mindColors()
    val db by Repo.db.collectAsState()
    val lay = remember(m.nodes, m.layout, m.style, colors) {
        val shallow = MindOps.outline(m, includeCollapsed = false).filter { it.second <= 2 }.map { it.first }
        layoutMind(m.copy(nodes = shallow.take(60)), measurer, density, colors) { nodeLabel(db, it) }
    }
    Canvas(modifier.background(colors.background)) {
        if (lay.boxes.isEmpty()) return@Canvas
        val pad = 8.dp.toPx()
        val k = min((size.width - 2 * pad) / lay.bounds.width, (size.height - 2 * pad) / lay.bounds.height).coerceAtMost(0.8f)
        withTransform({
            translate(size.width / 2 - lay.bounds.center.x * k, size.height / 2 - lay.bounds.center.y * k)
            scale(k, k, Offset.Zero)
        }) { drawMind(lay, colors, measurer) }
    }
}

@Composable
private fun NewMindMapDialog(onDismiss: () -> Unit, onCreate: (MindMap) -> Unit) {
    val ctx = LocalContext.current
    var pickNote by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Filled.AccountTree, null) },
        title = { Text("Новая карта мыслей") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                MindOps.templates.forEach { (name, make) ->
                    Row(
                        Modifier.fillMaxWidth().clip(SmallShape).clickable { onCreate(make()) }.padding(vertical = 10.dp, horizontal = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(if (name == "Пустая карта") Icons.Filled.Add else Icons.Filled.AccountTree, null, tint = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.width(12.dp))
                        Text(name)
                    }
                }
                HorizontalDivider(Modifier.padding(vertical = 6.dp))
                Row(
                    Modifier.fillMaxWidth().clip(SmallShape).clickable { pickNote = true }.padding(vertical = 10.dp, horizontal = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.Description, null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text("Из заметки…")
                        Text("Заголовки и списки станут ветвями", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Row(
                    Modifier.fillMaxWidth().clip(SmallShape).clickable {
                        val cm = ctx.getSystemService(android.content.ClipboardManager::class.java)
                        val text = cm?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(ctx)?.toString().orEmpty()
                        if (text.isBlank()) toast(ctx, "Буфер обмена пуст") else onCreate(MindOps.fromMarkdown(text.take(200_000), "Карта"))
                    }.padding(vertical = 10.dp, horizontal = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.ContentPaste, null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text("Из буфера обмена")
                        Text("Текст или Markdown-список", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
    if (pickNote) LinkPickerDialog(exclude = emptySet(), filter = ItemType.NOTE, onDismiss = { pickNote = false }, onPick = { ref ->
        pickNote = false
        val n = Repo.db.value.find(ref) as? NoteItem
        if (n != null) onCreate(MindOps.fromMarkdown(n.content, n.displayTitle()).copy(links = listOf(n.ref), tags = n.tags))
    })
}

// =====================================================================
// Редактор карты
// =====================================================================

@Composable
fun MindMapEditor(id: String) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    val db by Repo.db.collectAsState()
    val existing = remember { Repo.db.value.mindmaps.find { it.id == id } }
    var m by remember {
        mutableStateOf(existing ?: MindOps.create("Главная идея").copy(id = id, links = NewItemLinks.of(id), tags = NewItemLinks.tagsOf(id)))
    }
    var saved by remember { mutableStateOf(existing) }
    val undo = remember { ArrayDeque<MindMap>() }
    val redo = remember { ArrayDeque<MindMap>() }
    var histVer by remember { mutableIntStateOf(0) }
    var sel by remember { mutableStateOf<String?>(null) }
    var editing by remember { mutableStateOf<String?>(null) }
    var editNew by remember { mutableStateOf(false) }
    var editText by remember { mutableStateOf(TextFieldValue("")) }
    var outline by remember { mutableStateOf(false) }
    var props by remember { mutableStateOf<String?>(null) }
    var details by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    val st = remember { MindViewState() }
    val measurer = rememberTextMeasurer(cacheSize = 256)
    val colors = mindColors()

    fun change(nm: MindMap, keepHistory: Boolean = true) {
        if (nm == m) return
        if (keepHistory) { undo.addLast(m); if (undo.size > 100) undo.removeFirst(); redo.clear(); histVer++ }
        m = nm
    }
    fun valid() = existing != null || saved != null || m.nodes.size > 1 || m.root?.text != "Главная идея" || m.tags.isNotEmpty() || m.attachments.isNotEmpty()
    fun save() {
        if (!valid() || m == saved) return
        val out = m.copy(modified = now())
        Repo.save(out); saved = m
    }
    fun close() { save(); nav.back() }

    // автосохранение через секунду после последнего изменения
    LaunchedEffect(m) { delay(1200); save() }

    val taskKey = m.nodes.filter { it.ref.startsWith("T:") }.map { (db.find(it.ref) as? TaskItem)?.done }
    val lay = remember(m.nodes, m.layout, m.style, colors, taskKey) { layoutMind(m, measurer, density, colors) { nodeLabel(db, it) } }
    val margin = with(density) { 56.dp.toPx() }
    LaunchedEffect(sel, lay) { sel?.let { s -> lay.byId[s]?.let { st.reveal(it.rect, margin) } } }

    fun startEdit(nodeId: String, isNew: Boolean) {
        val n = m.nodes.firstOrNull { it.id == nodeId } ?: return
        sel = nodeId; editing = nodeId; editNew = isNew
        editText = TextFieldValue(n.text, TextRange(0, n.text.length))
    }
    fun commitEdit(): MindMap {
        val e = editing ?: return m
        editing = null
        val txt = editText.text.trim()
        val node = m.nodes.firstOrNull { it.id == e } ?: return m
        return if (txt.isEmpty() && editNew && node.parentId.isNotEmpty()) {
            sel = node.parentId
            // пустой новый узел не оставляем; в историю не попадает
            val nm = MindOps.delete(m, e); m = nm; nm
        } else {
            change(MindOps.update(m, e) { it.copy(text = txt) }); m
        }
    }
    fun addChild(parent: String) {
        if (m.nodes.size >= MindOps.MAX_NODES) { toast(ctx, "Слишком много узлов"); return }
        val (nm, n) = MindOps.addChild(m, parent); change(nm); startEdit(n.id, true)
    }
    fun addSibling(of: String) {
        if (m.nodes.size >= MindOps.MAX_NODES) { toast(ctx, "Слишком много узлов"); return }
        val (nm, n) = MindOps.addSibling(m, of); change(nm); startEdit(n.id, true)
    }

    val pngSaver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")) { uri: Uri? ->
        if (uri != null) scope.launch {
            val ok = withContext(Dispatchers.IO) {
                runCatching {
                    val bmp = renderMindBitmap(lay, colors, measurer, density).asAndroidBitmap()
                    ctx.contentResolver.openOutputStream(uri, "wt")?.use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
                }.isSuccess
            }
            toast(ctx, if (ok) "Изображение сохранено" else "Не удалось сохранить изображение")
        }
    }
    fun shareImage() = scope.launch {
        val f = withContext(Dispatchers.IO) {
            runCatching {
                val dir = File(ctx.cacheDir, "export").apply { mkdirs() }
                val f = File(dir, safeFileName(m.displayTitle()) + ".png")
                val bmp = renderMindBitmap(lay, colors, measurer, density).asAndroidBitmap()
                f.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
                f
            }.getOrNull()
        }
        if (f != null) shareFiles(ctx, listOf(f), "image/png", m.displayTitle(), null) else toast(ctx, "Не удалось подготовить изображение")
    }

    EditorScaffold(
        m.displayTitle(),
        onBack = { if (editing != null) commitEdit() else if (sel != null && !outline) sel = null else close() },
        scrollable = false,
        actions = {
            key(histVer) {
                IconButton(onClick = { if (editing != null) commitEdit(); undo.removeLastOrNull()?.let { redo.addLast(m); m = it; histVer++ } }, enabled = undo.isNotEmpty()) {
                    Icon(Icons.AutoMirrored.Filled.Undo, "Отменить")
                }
                IconButton(onClick = { redo.removeLastOrNull()?.let { undo.addLast(m); m = it; histVer++ } }, enabled = redo.isNotEmpty()) {
                    Icon(Icons.AutoMirrored.Filled.Redo, "Повторить")
                }
            }
            IconButton(onClick = { outline = !outline }) {
                Icon(if (outline) Icons.Filled.AccountTree else Icons.AutoMirrored.Filled.List, if (outline) "Карта" else "Структура")
            }
        },
        menu = { closeMenu ->
            DropdownMenuItem(text = { Text("Сведения, теги, вложения") }, leadingIcon = { Icon(Icons.Filled.Info, null) }, onClick = { closeMenu(); details = true })
            DropdownMenuItem(text = { Text("Развернуть все ветви") }, leadingIcon = { Icon(Icons.Filled.UnfoldMore, null) }, onClick = {
                closeMenu(); change(m.copy(nodes = m.nodes.map { it.copy(collapsed = false) }))
            })
            DropdownMenuItem(text = { Text("Свернуть до 1-го уровня") }, leadingIcon = { Icon(Icons.Filled.UnfoldLess, null) }, onClick = {
                closeMenu()
                val root = m.root?.id
                val hasKids = m.nodes.map { it.parentId }.toSet()
                change(m.copy(nodes = m.nodes.map { if (it.parentId == root && it.id in hasKids) it.copy(collapsed = true) else it }))
            })
            HorizontalDivider()
            DropdownMenuItem(text = { Text("Сохранить как PNG…") }, leadingIcon = { Icon(Icons.Filled.Image, null) }, onClick = {
                closeMenu(); pngSaver.launch(safeFileName(m.displayTitle()) + ".png")
            })
            DropdownMenuItem(text = { Text("Поделиться изображением") }, leadingIcon = { Icon(Icons.Filled.Share, null) }, onClick = { closeMenu(); shareImage() })
            DropdownMenuItem(text = { Text("Поделиться текстом (Markdown)") }, leadingIcon = { Icon(Icons.Filled.Article, null) }, onClick = {
                closeMenu(); shareText(ctx, m.displayTitle(), MindOps.toMarkdown(m))
            })
            DropdownMenuItem(text = { Text("Создать заметку из карты") }, leadingIcon = { Icon(Icons.Filled.Description, null) }, onClick = {
                closeMenu(); save()
                val n = NoteItem(title = m.displayTitle(), content = MindOps.toMarkdown(m).substringAfter("\n").trim(), tags = m.tags, links = listOf(m.ref))
                Repo.save(n); m = m.copy(links = (m.links + n.ref).distinct()); saved = m
                nav.go(Route.EditNote(n.id))
            })
            DropdownPrintItem({ m }, closeMenu)
            DropdownMenuItem(text = { Text("Дублировать") }, leadingIcon = { Icon(Icons.Filled.ContentCopy, null) }, onClick = {
                closeMenu(); save()
                val c = m.copy(id = newId(), title = m.displayTitle() + " (копия)", links = emptyList(), attachments = Repo.cloneAttachments(m.attachments), created = now(), modified = now())
                    .let { MindOps.update(it, it.root?.id ?: "") { r -> r.copy(text = r.text + " (копия)") } }
                Repo.save(c); nav.replace(Route.EditMindMap(c.id))
            })
            if (existing != null || saved != null) DropdownMenuItem(text = { Text("Удалить карту") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { closeMenu(); confirmDelete = true })
        },
    ) {
        Box(Modifier.fillMaxSize()) {
            if (outline) {
                MindOutline(m, lay, sel, db, onSelect = { sel = it }, onEdit = { startEdit(it, false) }, onToggle = { tid ->
                    change(MindOps.update(m, tid) { it.copy(collapsed = !it.collapsed) })
                })
            } else {
                MindCanvas(
                    lay, st, colors, measurer, sel, Modifier.fillMaxSize(),
                    onTap = { hit -> if (editing != null) commitEdit(); sel = hit },
                    onDoubleTap = { hit -> startEdit(hit, false) },
                    onToggle = { tid -> change(MindOps.update(m, tid) { it.copy(collapsed = !it.collapsed) }) },
                    onMove = { a, b -> change(MindOps.move(m, a, b)); sel = a; toast(ctx, "Узел перенесён") },
                )
                // масштаб
                Column(
                    Modifier.align(Alignment.TopEnd).padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    ZoomButton(Icons.Filled.ZoomIn, "Увеличить") { st.zoomCenter(1.25f) }
                    ZoomButton(Icons.Filled.ZoomOut, "Уменьшить") { st.zoomCenter(0.8f) }
                    ZoomButton(Icons.Filled.CenterFocusStrong, "Вся карта") { st.fit(lay.bounds) }
                }
                if (sel == null && editing == null) {
                    Text(
                        "Нажмите на узел, чтобы выбрать · двойное нажатие — правка · удерживайте и тяните, чтобы перенести ветвь",
                        style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.align(Alignment.BottomCenter).padding(horizontal = 24.dp, vertical = 12.dp)
                            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.85f), SmallShape).padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }
            val selNode = sel?.let { s -> m.nodes.firstOrNull { it.id == s } }
            Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth()) {
                if (editing != null) {
                    EditBar(
                        editText, { editText = it },
                        isRoot = m.nodes.firstOrNull { it.id == editing }?.parentId?.isEmpty() == true,
                        onDone = { commitEdit() },
                        onNext = {
                            val e = editing
                            val nm = commitEdit()
                            val node = nm.nodes.firstOrNull { it.id == e }
                            when {
                                node == null -> {}
                                node.parentId.isEmpty() -> addChild(node.id)
                                else -> addSibling(node.id)
                            }
                        },
                        onChild = { val e = editing; commitEdit(); if (e != null && m.nodes.any { it.id == e }) addChild(e) },
                    )
                } else if (selNode != null) {
                    val hasKids = m.nodes.any { it.parentId == selNode.id }
                    val isRoot = selNode.parentId.isEmpty()
                    NodeToolbar {
                        ToolButton(Icons.Filled.SubdirectoryArrowRight, "Дочерний") { addChild(selNode.id) }
                        if (!isRoot) ToolButton(Icons.Filled.Add, "Соседний") { addSibling(selNode.id) }
                        ToolButton(Icons.Filled.Edit, "Текст") { startEdit(selNode.id, false) }
                        ToolButton(Icons.Filled.Palette, "Свойства") { props = selNode.id }
                        if (hasKids) ToolButton(if (selNode.collapsed) Icons.Filled.UnfoldMore else Icons.Filled.UnfoldLess, if (selNode.collapsed) "Развернуть" else "Свернуть") {
                            change(MindOps.update(m, selNode.id) { it.copy(collapsed = !it.collapsed) })
                        }
                        if (selNode.ref.isNotBlank()) ToolButton(Icons.Filled.OpenInNew, "Открыть") {
                            save()
                            if (selNode.ref.startsWith(ExtLink.URL) || selNode.ref.startsWith(ExtLink.FILE)) openExtLink(ctx, selNode.ref)
                            else if (Repo.db.value.find(selNode.ref)?.isAlive == true) nav.open(selNode.ref) else toast(ctx, "Связанный элемент удалён")
                        }
                        if (!isRoot) {
                            ToolButton(Icons.Filled.ArrowUpward, "Выше") { change(MindOps.reorder(m, selNode.id, -1)) }
                            ToolButton(Icons.Filled.ArrowDownward, "Ниже") { change(MindOps.reorder(m, selNode.id, 1)) }
                            ToolButton(Icons.Filled.FormatIndentDecrease, "Уровень ↑") { change(MindOps.outdent(m, selNode.id)) }
                            ToolButton(Icons.Filled.FormatIndentIncrease, "Уровень ↓") { change(MindOps.indent(m, selNode.id)) }
                            ToolButton(Icons.Filled.Delete, "Удалить") {
                                val n = MindOps.descendants(m, selNode.id).size
                                change(MindOps.delete(m, selNode.id)); sel = selNode.parentId
                                if (n > 0) toast(ctx, "Удалена ветвь ($n подузлов) — можно отменить")
                            }
                        }
                    }
                }
            }
        }
    }

    val propsId = props
    val propsNode = propsId?.let { p -> m.nodes.firstOrNull { it.id == p } }
    if (propsId != null && propsNode != null) {
        val pid: String = propsId
        NodePropsDialog(
            propsNode, MindPalettes.of(m.style), m,
            onDismiss = { props = null },
            onSave = { nn, newLink ->
                props = null
                var nm = MindOps.update(m, pid) { nn }
                if (newLink != null && newLink !in nm.links && !newLink.startsWith(ExtLink.URL)) nm = nm.copy(links = nm.links + newLink)
                change(nm)
                if (newLink != null) save()
            },
        )
    }
    if (details) MindDetailsSheet(m, onDismiss = { details = false }, onChange = { change(it, keepHistory = false) }, beforeOpen = { save() })
    if (confirmDelete) ConfirmDialog("Удалить карту?", "Карта «${m.displayTitle()}» будет перемещена в корзину.", "Удалить",
        onConfirm = { confirmDelete = false; save(); Repo.delete(m.ref); nav.back() }, onDismiss = { confirmDelete = false })
}

private fun safeFileName(s: String) = s.replace(Regex("[\\\\/:*?\"<>|\\n\\r\\t]"), "_").take(60).ifBlank { "mindmap" }

@Composable
private fun ZoomButton(icon: ImageVector, desc: String, onClick: () -> Unit) {
    Surface(
        onClick = onClick, shape = SmallShape, color = MaterialTheme.colorScheme.surface.copy(alpha = 0.92f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant), shadowElevation = 2.dp,
    ) { Icon(icon, desc, Modifier.padding(8.dp).size(22.dp)) }
}

@Composable
private fun NodeToolbar(content: @Composable RowScope.() -> Unit) {
    Surface(color = MaterialTheme.colorScheme.surface, shadowElevation = 8.dp, tonalElevation = 2.dp) {
        Row(
            Modifier.fillMaxWidth().navigationBarsPadding().horizontalScroll(rememberScrollState()).padding(horizontal = 4.dp, vertical = 4.dp),
            content = content,
        )
    }
}

@Composable
private fun ToolButton(icon: ImageVector, label: String, onClick: () -> Unit) {
    Column(
        Modifier.width(68.dp).clip(SmallShape).clickable(onClick = onClick).padding(vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
        Spacer(Modifier.height(2.dp))
        Text(label, style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** Панель быстрого ввода: «Далее» на клавиатуре сохраняет узел и сразу создаёт следующий. */
@Composable
private fun EditBar(
    value: TextFieldValue, onValue: (TextFieldValue) -> Unit, isRoot: Boolean,
    onDone: () -> Unit, onNext: () -> Unit, onChild: () -> Unit,
) {
    val fr = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { fr.requestFocus() } }
    Surface(color = MaterialTheme.colorScheme.surface, shadowElevation = 8.dp, tonalElevation = 2.dp) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value, onValue, singleLine = true, placeholder = { Text(if (isRoot) "Главная идея" else "Текст узла") },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                    keyboardActions = KeyboardActions(onNext = { onNext() }),
                    shape = SmallShape,
                    modifier = Modifier.weight(1f).focusRequester(fr),
                )
                Spacer(Modifier.width(6.dp))
                FilledIconButton(onClick = onDone, shape = SmallShape) { Icon(Icons.Filled.Check, "Готово") }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 4.dp)) {
                AssistChip(onClick = onNext, label = { Text(if (isRoot) "+ ветвь" else "+ соседний") }, shape = SmallShape)
                AssistChip(onClick = onChild, label = { Text("+ дочерний") }, shape = SmallShape)
                Text(
                    "«Далее» на клавиатуре — следующий узел", style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.align(Alignment.CenterVertically),
                )
            }
        }
    }
}

/** Структура карты списком (удобно для длинных текстов и навигации). */
@Composable
private fun MindOutline(m: MindMap, lay: MindLayout, sel: String?, db: Db, onSelect: (String) -> Unit, onEdit: (String) -> Unit, onToggle: (String) -> Unit) {
    val rows = remember(m.nodes) { MindOps.outline(m, includeCollapsed = false) }
    val hasKids = remember(m.nodes) { m.nodes.map { it.parentId }.toSet() }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(top = 4.dp, bottom = 160.dp)) {
        items(rows, key = { it.first.id }) { (n, d) ->
            val color = lay.byId[n.id]?.color ?: MaterialTheme.colorScheme.primary
            val selected = n.id == sel
            Row(
                Modifier.fillMaxWidth()
                    .background(if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.10f) else Color.Transparent)
                    .combinedClickable(onClick = { onSelect(n.id) }, onDoubleClick = { onEdit(n.id) })
                    .padding(start = (12 + d * 20).dp, end = 8.dp, top = 6.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (n.id in hasKids) {
                    Icon(
                        if (n.collapsed) Icons.Filled.ChevronRight else Icons.Filled.ExpandMore, if (n.collapsed) "Развернуть" else "Свернуть",
                        Modifier.size(22.dp).clip(SmallShape).clickable { onToggle(n.id) },
                    )
                } else Spacer(Modifier.width(22.dp))
                Spacer(Modifier.width(4.dp))
                Box(Modifier.size(if (d <= 1) 12.dp else 8.dp).background(color, RoundedCornerShape(if (d == 0) 2.dp else 6.dp)))
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        nodeLabel(db, n).ifBlank { "Новая идея" },
                        style = when (d) { 0 -> MaterialTheme.typography.titleMedium; 1 -> MaterialTheme.typography.bodyLarge; else -> MaterialTheme.typography.bodyMedium },
                        fontWeight = if (d <= 1) FontWeight.SemiBold else FontWeight.Normal,
                    )
                    if (n.note.isNotBlank()) Text(n.note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable
private fun NodePropsDialog(node: MindNode, pal: MindPalette, m: MindMap, onDismiss: () -> Unit, onSave: (MindNode, String?) -> Unit) {
    val ctx = LocalContext.current
    val db by Repo.db.collectAsState()
    var n by remember { mutableStateOf(node) }
    var newLink by remember { mutableStateOf<String?>(null) }
    var pick by remember { mutableStateOf(false) }
    var urlAsk by remember { mutableStateOf(false) }
    val isRoot = node.parentId.isEmpty()
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (isRoot) "Главная идея" else "Узел") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(n.text, { n = n.copy(text = it.take(MindOps.MAX_TEXT)) }, label = { Text("Текст") }, shape = SmallShape, modifier = Modifier.fillMaxWidth())
                if (!isRoot) {
                    SectionTitle("Цвет ветви")
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Box(
                            Modifier.size(32.dp).clip(SmallShape).border(if (n.color < 0) 2.dp else 1.dp, if (n.color < 0) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline, SmallShape)
                                .clickable { n = n.copy(color = -1) },
                            contentAlignment = Alignment.Center,
                        ) { Text("А", fontSize = 12.sp) }
                        pal.branches.forEachIndexed { i, c ->
                            Box(
                                Modifier.size(32.dp).clip(SmallShape).background(c)
                                    .border(if (n.color == i) 3.dp else 0.dp, MaterialTheme.colorScheme.onSurface, SmallShape)
                                    .clickable { n = n.copy(color = i) },
                                contentAlignment = Alignment.Center,
                            ) { if (n.color == i) Icon(Icons.Filled.Check, null, tint = contrastOn(c), modifier = Modifier.size(18.dp)) }
                        }
                    }
                }
                SectionTitle("Значок")
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    FilterChip(n.icon.isEmpty(), { n = n.copy(icon = "") }, label = { Text("нет") }, shape = SmallShape)
                    NodeIcons.forEach { e ->
                        Box(
                            Modifier.size(36.dp).clip(SmallShape)
                                .background(if (n.icon == e) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f) else Color.Transparent)
                                .clickable { n = n.copy(icon = if (n.icon == e) "" else e) },
                            contentAlignment = Alignment.Center,
                        ) { Text(e, fontSize = 18.sp) }
                    }
                }
                OutlinedTextField(n.note, { n = n.copy(note = it.take(20_000)) }, label = { Text("Заметка к узлу") }, minLines = 2, shape = SmallShape, modifier = Modifier.fillMaxWidth())
                SectionTitle("Связь")
                if (n.ref.isNotBlank()) {
                    val item = if (n.ref.startsWith(ExtLink.URL) || n.ref.startsWith(ExtLink.FILE)) null else db.find(n.ref)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(item?.let { typeIcon(it.type) } ?: Icons.Filled.Language, null, tint = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.width(8.dp))
                        Text(item?.displayTitle() ?: extLinkTitle(ctx, n.ref), Modifier.weight(1f), maxLines = 2, overflow = TextOverflow.Ellipsis)
                        IconButton(onClick = { n = n.copy(ref = ""); newLink = null }) { Icon(Icons.Filled.LinkOff, "Убрать связь") }
                    }
                } else {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        AssistChip(onClick = { pick = true }, label = { Text("С элементом…") }, leadingIcon = { Icon(Icons.Filled.Link, null, Modifier.size(18.dp)) }, shape = SmallShape)
                        AssistChip(onClick = { urlAsk = true }, label = { Text("Веб-адрес…") }, leadingIcon = { Icon(Icons.Filled.Language, null, Modifier.size(18.dp)) }, shape = SmallShape)
                        AssistChip(onClick = {
                            val t = TaskItem(title = n.text.ifBlank { "Задача" }, links = listOf(m.ref), tags = m.tags)
                            Repo.save(t); n = n.copy(ref = t.ref); newLink = t.ref
                            toast(ctx, "Задача создана")
                        }, label = { Text("Создать задачу") }, leadingIcon = { Icon(Icons.Filled.TaskAlt, null, Modifier.size(18.dp)) }, shape = SmallShape)
                        AssistChip(onClick = {
                            val note = NoteItem(title = n.text.ifBlank { "Заметка" }, content = n.note, links = listOf(m.ref), tags = m.tags)
                            Repo.save(note); n = n.copy(ref = note.ref); newLink = note.ref
                            toast(ctx, "Заметка создана")
                        }, label = { Text("Создать заметку") }, leadingIcon = { Icon(Icons.Filled.Description, null, Modifier.size(18.dp)) }, shape = SmallShape)
                    }
                }
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { onSave(n, newLink) }) { Text("Готово") } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
    if (pick) LinkPickerDialog(exclude = setOf(m.ref), onDismiss = { pick = false }, onPick = { r -> pick = false; n = n.copy(ref = r); newLink = r })
    if (urlAsk) {
        var url by remember { mutableStateOf("https://") }
        AlertDialog(
            onDismissRequest = { urlAsk = false },
            title = { Text("Веб-адрес") },
            text = { OutlinedTextField(url, { url = it }, singleLine = true, shape = SmallShape, modifier = Modifier.fillMaxWidth()) },
            confirmButton = {
                TextButton(shape = ButtonShape, onClick = {
                    val u = url.trim()
                    if (u.length > 8 && (u.startsWith("https://") || u.startsWith("http://"))) { n = n.copy(ref = ExtLink.URL + u); newLink = n.ref }
                    else if (u.isNotEmpty() && "://" !in u) { n = n.copy(ref = ExtLink.URL + "https://" + u); newLink = n.ref }
                    urlAsk = false
                }) { Text("OK") }
            },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { urlAsk = false }) { Text("Отмена") } },
        )
    }
}

/** Сведения о карте: раскладка, палитра, теги, связи, вложения. */
@Composable
private fun MindDetailsSheet(m: MindMap, onDismiss: () -> Unit, onChange: (MindMap) -> Unit, beforeOpen: () -> Unit) {
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = state, shape = RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp)) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(m.displayTitle(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            SectionTitle("Раскладка")
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                listOf("Сбалансированная", "Вправо", "Дерево вниз").forEachIndexed { i, t ->
                    FilterChip(m.layout == i, { onChange(m.copy(layout = i)) }, label = { Text(t) }, shape = SmallShape)
                }
            }
            SectionTitle("Палитра")
            MindPalettes.all.forEachIndexed { i, p ->
                Row(
                    Modifier.fillMaxWidth().clip(SmallShape)
                        .border(if (m.style == i) 2.dp else 1.dp, if (m.style == i) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant, SmallShape)
                        .clickable { onChange(m.copy(style = i)) }.padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(22.dp).background(p.root, SmallShape))
                    Spacer(Modifier.width(6.dp))
                    p.branches.forEach { c -> Box(Modifier.padding(end = 3.dp).size(14.dp).background(c, RoundedCornerShape(2.dp))) }
                    Spacer(Modifier.width(8.dp))
                    Text(p.name, Modifier.weight(1f))
                    if (m.style == i) Icon(Icons.Filled.Check, null, tint = MaterialTheme.colorScheme.primary)
                }
            }
            TagsField(m.tags) { onChange(m.copy(tags = it)) }
            AttachmentsSection(m.attachments) { onChange(m.copy(attachments = it)) }
            LinksSection(m.ref, m.links, { onChange(m.copy(links = it)) }, beforeOpen = beforeOpen)
            Text(
                "Узлов: ${m.nodes.size} · создана ${Fmt.dateTime(m.created)} · изменена ${Fmt.dateTime(m.modified)}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
