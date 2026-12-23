package io.github.reslex.pim.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.coerceIn
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.Attachment
import io.github.reslex.pim.data.ImageSeg
import io.github.reslex.pim.data.MdAlign
import io.github.reslex.pim.data.MdImageData
import io.github.reslex.pim.data.MdSeg
import io.github.reslex.pim.data.MdSegments
import io.github.reslex.pim.data.MdTableData
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.data.TableSeg
import io.github.reslex.pim.data.TextSeg
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/*
 * Визуальный редактор: заметка — это текстовые участки, таблицы и картинки. Текст правится как
 * раньше (оформление видно сразу, разметка скрыта), таблица — сеткой ячеек, картинка видна
 * целиком. В Markdown всё записывается так же, как в режиме «Markdown».
 */

/** Поле с курсором: текст [segId] или ячейка [row]/[col] таблицы [segId]. */
data class MdFocus(val segId: Long, val row: Int = -1, val col: Int = -1) {
    val cell: Boolean get() = row >= 0
}

@Stable
class BlockDoc(initial: String) {
    private var nextId = 0L
    fun newId(): Long = ++nextId

    var segs by mutableStateOf<List<MdSeg>>(emptyList())
        private set
    /** Курсор и выделение: «t:<id>» — текст, «c:<id>:<строка>:<столбец>» — ячейка. */
    private val sel = mutableStateMapOf<String, TextFieldValue>()
    /** Последнее поле с курсором — сюда вставляются таблицы и картинки, к нему применяется панель. */
    var focus by mutableStateOf<MdFocus?>(null)
        private set
    var hasFocus by mutableStateOf(false)
        private set
    /** Выбранная картинка (показаны её настройки). */
    var selected by mutableStateOf(-1L)
    /** Поле, которое получит фокус после правки. */
    var pendingFocus by mutableStateOf<MdFocus?>(null)
    var text: String = initial
        private set

    /** Проверка нового текста (false — отклонить), уведомление о новом тексте. */
    var accept: (String) -> Boolean = { true }
    var notify: (String) -> Unit = {}

    init { load(initial) }

    fun load(s: String) {
        segs = MdSegments.split(s, ::newId)
        sel.clear(); focus = null; hasFocus = false; selected = -1L; pendingFocus = null
        text = s
    }

    private fun update(newSegs: List<MdSeg>): Boolean {
        val t = MdSegments.join(newSegs)
        if (t != text && !accept(t)) return false
        segs = newSegs
        if (t != text) { text = t; notify(t) }
        return true
    }

    private fun seg(id: Long) = segs.firstOrNull { it.id == id }

    fun fieldFocus(f: MdFocus, focused: Boolean) {
        if (focused) { focus = f; hasFocus = true; selected = -1L } else if (focus == f) hasFocus = false
    }

    // ---- текст ----

    fun textValue(s: TextSeg): TextFieldValue {
        val v = sel["t:${s.id}"]
        return if (v != null && v.text == s.text) v else TextFieldValue(s.text, TextRange(s.text.length))
    }

    fun setText(id: Long, v: TextFieldValue) {
        val s = seg(id) as? TextSeg ?: return
        if (v.text == s.text) { sel["t:$id"] = v; return }
        if (update(MdSegments.replace(segs, s.copy(text = v.text, virtual = v.text.isEmpty())))) sel["t:$id"] = v
    }

    // ---- таблицы ----

    fun cellValue(s: TableSeg, r: Int, c: Int): TextFieldValue {
        val t = s.table.cell(r, c)
        val v = sel["c:${s.id}:$r:$c"]
        return if (v != null && v.text == t) v else TextFieldValue(t, TextRange(t.length))
    }

    fun setCell(id: Long, r: Int, c: Int, v: TextFieldValue) {
        val s = seg(id) as? TableSeg ?: return
        val clean = v.text.replace("\r", "").replace('\n', ' ')
        val nv = if (clean == v.text) v else TextFieldValue(clean, TextRange(v.selection.start.coerceAtMost(clean.length)))
        if (clean == s.table.cell(r, c)) { sel["c:$id:$r:$c"] = nv; return }
        if (update(MdSegments.replace(segs, s.edit(s.table.setCell(r, c, clean))))) sel["c:$id:$r:$c"] = nv
    }

    /** Меняет таблицу; null от [f] — удалить таблицу. */
    fun editTable(id: Long, f: (MdTableData) -> MdTableData?) {
        val s = seg(id) as? TableSeg ?: return
        val t = f(s.table) ?: return removeBlock(id)
        sel.keys.filter { it.startsWith("c:$id:") }.forEach { sel.remove(it) }
        update(MdSegments.replace(segs, s.edit(t)))
    }

    /** Следующая ячейка (по строкам) или текст после таблицы. */
    fun focusNextCell(id: Long, r: Int, c: Int) {
        val s = seg(id) as? TableSeg ?: return
        pendingFocus = when {
            c + 1 < s.table.cols -> MdFocus(id, r, c + 1)
            r + 1 < s.table.rows.size -> MdFocus(id, r + 1, 0)
            else -> textAfter(id)?.let { MdFocus(it) }
        }
    }

    private fun textAfter(blockId: Long): Long? {
        val k = segs.indexOfFirst { it.id == blockId }
        return (segs.getOrNull(k + 1) as? TextSeg)?.id
    }

    // ---- картинки ----

    fun editImage(id: Long, f: (MdImageData) -> MdImageData) {
        val s = seg(id) as? ImageSeg ?: return
        val i = f(s.image)
        if (i != s.image) update(MdSegments.replace(segs, s.edit(i)))
    }

    // ---- блоки ----

    fun removeBlock(id: Long) {
        val (res, focusId) = MdSegments.removeBlock(segs, id, ::newId)
        if (update(res)) {
            selected = -1L
            pendingFocus = focusId?.let { MdFocus(it) }
        }
    }

    /** Вставляет блок у курсора (в ячейке — после таблицы; без курсора — в конец). */
    fun insert(block: MdSeg) {
        val f = focus
        val lastText = segs.lastOrNull { it is TextSeg } as? TextSeg ?: return
        val (targetId, pos) = when {
            f == null -> lastText.id to lastText.text.length
            f.cell -> (textAfter(f.segId) ?: lastText.id).let { id -> id to 0 }
            else -> (seg(f.segId) as? TextSeg)?.let { it.id to textValue(it).selection.max } ?: (lastText.id to lastText.text.length)
        }
        val (res, afterId) = MdSegments.insertBlock(segs, targetId, pos, block, ::newId)
        if (!update(res)) return
        val after = res.firstOrNull { it.id == afterId } as? TextSeg
        if (after != null) sel["t:$afterId"] = TextFieldValue(after.text, TextRange(0))
        if (block is TableSeg) {
            // заголовок первого столбца выделен — ввод заменит «Столбец 1»
            val h = block.table.cell(0, 0)
            sel["c:${block.id}:0:0"] = TextFieldValue(h, TextRange(0, h.length))
            pendingFocus = MdFocus(block.id, 0, 0)
        } else {
            selected = -1L
            pendingFocus = MdFocus(afterId)
        }
    }

    /** Курсор в конец заметки (нажатие на пустое место под текстом). */
    fun focusEnd() {
        val last = segs.lastOrNull { it is TextSeg } as? TextSeg ?: return
        sel["t:${last.id}"] = TextFieldValue(last.text, TextRange(last.text.length))
        selected = -1L
        pendingFocus = MdFocus(last.id)
    }

    /**
     * Действие панели форматирования над полем с курсором. [lines] — действие над строками
     * (заголовок, список, цитата): в ячейках таблицы не применяется.
     */
    fun applyEdit(lines: Boolean = false, f: (TextFieldValue) -> TextFieldValue) {
        val fc = focus
        if (fc != null && fc.cell) {
            if (lines) return
            val s = seg(fc.segId) as? TableSeg ?: return
            setCell(fc.segId, fc.row, fc.col, f(cellValue(s, fc.row, fc.col)))
            if (!hasFocus) pendingFocus = fc
            return
        }
        val s = (fc?.let { seg(it.segId) } as? TextSeg) ?: (segs.lastOrNull { it is TextSeg } as? TextSeg) ?: return
        val v = if (fc?.segId == s.id) textValue(s) else TextFieldValue(s.text, TextRange(s.text.length))
        setText(s.id, f(v))
        if (!hasFocus || fc?.segId != s.id) pendingFocus = MdFocus(s.id)
    }
}

// ---------------- редактор ----------------

@Composable
fun MdBlocksEditor(
    doc: BlockDoc, label: String, minLines: Int, reveal: Boolean, colors: MdColors,
    attachments: List<Attachment>, modifier: Modifier = Modifier,
) {
    val cs = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(4.dp)
    val focused = doc.hasFocus
    Column(
        modifier.fillMaxWidth()
            .heightIn(min = (minLines * 24 + 36).dp)
            .border(if (focused) 2.dp else 1.dp, if (focused) cs.primary else cs.outline, shape)
            .pointerInput(doc) { detectTapGestures(onTap = { doc.focusEnd() }) }
            .padding(horizontal = 14.dp, vertical = 8.dp),
    ) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = if (focused) cs.primary else cs.onSurfaceVariant)
        val segs = doc.segs
        segs.forEachIndexed { i, s ->
            key(s.id) {
                when (s) {
                    is TextSeg -> TextSegField(doc, s, reveal, colors, minHeight = if (segs.size == 1) (minLines * 24).dp else if (i == segs.lastIndex) 28.dp else 20.dp)
                    is TableSeg -> TableSegEditor(doc, s, colors)
                    is ImageSeg -> ImageSegEditor(doc, s, attachments)
                }
            }
        }
    }
}

@Composable
private fun TextSegField(doc: BlockDoc, s: TextSeg, reveal: Boolean, colors: MdColors, minHeight: Dp) {
    val me = MdFocus(s.id)
    val v = doc.textValue(s)
    val fr = remember { FocusRequester() }
    var focused by remember { mutableStateOf(false) }
    val active = if (focused && reveal) lineBounds(v.text, v.selection.min).first to lineBounds(v.text, v.selection.max).second else -1 to -1
    val tr = remember(active, colors) { LiveMarkdownTransformation(active.first, active.second, colors) }
    val pending = doc.pendingFocus
    LaunchedEffect(pending) {
        if (pending == me) { withFrameNanos { }; runCatching { fr.requestFocus() }; doc.pendingFocus = null }
    }
    BasicTextField(
        value = v,
        onValueChange = { doc.setText(s.id, MdEdit.processInput(v, it, visual = true, wysiwyg = !reveal)) },
        textStyle = MaterialTheme.typography.bodyLarge.copy(color = MaterialTheme.colorScheme.onSurface),
        cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
        visualTransformation = tr,
        modifier = Modifier.fillMaxWidth().heightIn(min = minHeight).padding(vertical = 2.dp)
            .focusRequester(fr)
            .onFocusChanged { focused = it.isFocused; doc.fieldFocus(me, it.isFocused) },
    )
}

// ---------------- таблица ----------------

/** Ширина столбцов по самой длинной ячейке (без переноса), в пределах [min]..[max]. */
@Composable
fun rememberColumnWidths(rows: List<List<String>>, cols: Int, style: TextStyle, min: Dp = 64.dp, max: Dp = 240.dp, padding: Dp = 16.dp): List<Dp> {
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val codeBg = MaterialTheme.colorScheme.surfaceVariant
    val link = MaterialTheme.colorScheme.primary
    return remember(rows, cols, style, density) {
        List(cols) { c ->
            var px = 0
            rows.forEachIndexed { r, row ->
                val cell = row.getOrElse(c) { "" }
                if (cell.isNotEmpty()) {
                    val st = if (r == 0) style.copy(fontWeight = FontWeight.Bold) else style
                    val w = measurer.measure(mdInline(cell, codeBg, link), style = st, softWrap = false, maxLines = 1).size.width
                    if (w > px) px = w
                }
            }
            with(density) { (px.toDp() + padding + 4.dp).coerceIn(min, max) }
        }
    }
}

fun mdTextAlign(a: MdAlign?): TextAlign = when (a) { MdAlign.CENTER -> TextAlign.Center; MdAlign.RIGHT -> TextAlign.End; else -> TextAlign.Start }

@Composable
private fun TableSegEditor(doc: BlockDoc, s: TableSeg, colors: MdColors) {
    val t = s.table
    val cs = MaterialTheme.colorScheme
    val style = MaterialTheme.typography.bodyMedium
    val widths = rememberColumnWidths(t.rows, t.cols, style)
    val fc = doc.focus
    val active = doc.hasFocus && fc != null && fc.cell && fc.segId == s.id
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        Box(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState())) {
            Column(Modifier.border(1.dp, cs.outline.copy(alpha = 0.7f))) {
                t.rows.forEachIndexed { r, _ ->
                    Row(Modifier.height(IntrinsicSize.Min)) {
                        for (c in 0 until t.cols) key(r, c) { CellField(doc, s, r, c, widths.getOrElse(c) { 64.dp }, colors) }
                    }
                }
            }
        }
        if (active && fc != null) TableTools(doc, s, fc)
    }
}

@Composable
private fun CellField(doc: BlockDoc, s: TableSeg, r: Int, c: Int, width: Dp, colors: MdColors) {
    val cs = MaterialTheme.colorScheme
    val me = MdFocus(s.id, r, c)
    val fr = remember { FocusRequester() }
    val v = doc.cellValue(s, r, c)
    val here = doc.hasFocus && doc.focus == me
    val tr = remember(colors) { LiveMarkdownTransformation(-1, -1, colors) }
    val pending = doc.pendingFocus
    LaunchedEffect(pending) {
        if (pending == me) { withFrameNanos { }; runCatching { fr.requestFocus() }; doc.pendingFocus = null }
    }
    Box(
        Modifier.width(width).fillMaxHeight()
            .background(if (r == 0) cs.surfaceVariant else Color.Transparent)
            .border(if (here) 2.dp else 0.5.dp, if (here) cs.primary else cs.outline.copy(alpha = 0.7f))
            .padding(horizontal = 8.dp, vertical = 6.dp),
    ) {
        BasicTextField(
            value = v,
            onValueChange = { nv ->
                // Enter — в следующую ячейку: перевод строки в ячейке Markdown невозможен
                if (nv.text.contains('\n')) { doc.setCell(s.id, r, c, nv); doc.focusNextCell(s.id, r, c) }
                else doc.setCell(s.id, r, c, nv)
            },
            textStyle = MaterialTheme.typography.bodyMedium.copy(
                color = cs.onSurface, fontWeight = if (r == 0) FontWeight.Bold else FontWeight.Normal,
                textAlign = mdTextAlign(s.table.aligns.getOrNull(c)),
            ),
            cursorBrush = SolidColor(cs.primary),
            visualTransformation = tr,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
            keyboardActions = KeyboardActions(onNext = { doc.focusNextCell(s.id, r, c) }),
            modifier = Modifier.fillMaxWidth().focusRequester(fr).onFocusChanged { doc.fieldFocus(me, it.isFocused) },
        )
    }
}

@Composable
private fun TableTools(doc: BlockDoc, s: TableSeg, fc: MdFocus) {
    val r = fc.row
    val c = fc.col
    val align = s.table.aligns.getOrNull(c) ?: MdAlign.NONE
    Row(
        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(top = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
        AssistChip(onClick = { doc.editTable(s.id) { it.insertRow(r) }; doc.pendingFocus = MdFocus(s.id, maxOf(r, 0) + 1, c) },
            label = { Text("Строка") }, leadingIcon = { Icon(Icons.Filled.Add, null, Modifier.size(16.dp)) })
        AssistChip(onClick = { doc.editTable(s.id) { it.insertCol(c) }; doc.pendingFocus = MdFocus(s.id, r, c + 1) },
            label = { Text("Столбец") }, leadingIcon = { Icon(Icons.Filled.Add, null, Modifier.size(16.dp)) })
        AlignBtn(Icons.Filled.FormatAlignLeft, "По левому краю", align == MdAlign.NONE || align == MdAlign.LEFT) {
            doc.editTable(s.id) { it.setAlign(c, MdAlign.NONE) }; doc.pendingFocus = fc
        }
        AlignBtn(Icons.Filled.FormatAlignCenter, "По центру", align == MdAlign.CENTER) { doc.editTable(s.id) { it.setAlign(c, MdAlign.CENTER) }; doc.pendingFocus = fc }
        AlignBtn(Icons.Filled.FormatAlignRight, "По правому краю", align == MdAlign.RIGHT) { doc.editTable(s.id) { it.setAlign(c, MdAlign.RIGHT) }; doc.pendingFocus = fc }
        AssistChip(enabled = s.table.rows.size > 1, onClick = {
            doc.editTable(s.id) { it.deleteRow(r) }
            doc.pendingFocus = MdFocus(s.id, minOf(r, s.table.rows.size - 2).coerceAtLeast(0), c)
        }, label = { Text("Строка") }, leadingIcon = { Icon(Icons.Filled.Remove, null, Modifier.size(16.dp)) })
        AssistChip(enabled = s.table.cols > 1, onClick = {
            doc.editTable(s.id) { it.deleteCol(c) }
            doc.pendingFocus = MdFocus(s.id, r, minOf(c, s.table.cols - 2).coerceAtLeast(0))
        }, label = { Text("Столбец") }, leadingIcon = { Icon(Icons.Filled.Remove, null, Modifier.size(16.dp)) })
        AssistChip(onClick = { doc.removeBlock(s.id) }, label = { Text("Удалить таблицу") },
            leadingIcon = { Icon(Icons.Filled.Delete, null, Modifier.size(16.dp)) })
    }
}

@Composable
private fun AlignBtn(icon: androidx.compose.ui.graphics.vector.ImageVector, desc: String, on: Boolean, onClick: () -> Unit) {
    val cs = MaterialTheme.colorScheme
    IconButton(onClick = onClick, modifier = Modifier.size(36.dp).clip(RoundedCornerShape(4.dp)).background(if (on) cs.secondaryContainer else Color.Transparent)) {
        Icon(icon, desc, Modifier.size(18.dp), tint = if (on) cs.onSecondaryContainer else cs.onSurfaceVariant)
    }
}

/** Таблица в режиме просмотра: те же размеры и выравнивание, что в редакторе. */
@Composable
fun MdTableView(rows: List<List<String>>, aligns: List<MdAlign>) {
    val cs = MaterialTheme.colorScheme
    val style = MaterialTheme.typography.bodyMedium
    val cols = maxOf(rows.maxOfOrNull { it.size } ?: 0, aligns.size)
    if (cols == 0) return
    val widths = rememberColumnWidths(rows, cols, style)
    val codeBg = cs.surfaceVariant
    Box(Modifier.fillMaxWidth().padding(vertical = 6.dp).horizontalScroll(rememberScrollState())) {
        Column(Modifier.border(1.dp, cs.outline.copy(alpha = 0.7f))) {
            rows.forEachIndexed { r, row ->
                Row(Modifier.height(IntrinsicSize.Min)) {
                    for (c in 0 until cols) {
                        Box(
                            Modifier.width(widths[c]).fillMaxHeight()
                                .background(if (r == 0) cs.surfaceVariant else Color.Transparent)
                                .border(0.5.dp, cs.outline.copy(alpha = 0.7f))
                                .padding(horizontal = 8.dp, vertical = 6.dp),
                        ) {
                            Text(
                                mdInline(row.getOrElse(c) { "" }, codeBg, cs.primary),
                                style = style.copy(fontWeight = if (r == 0) FontWeight.Bold else FontWeight.Normal, textAlign = mdTextAlign(aligns.getOrNull(c))),
                                color = cs.onSurface, modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }
            }
        }
    }
}

// ---------------- картинки ----------------

/** Картинка для показа: уменьшенный bitmap и размеры исходного файла (с учётом поворота). */
class MdLoadedImage(val bitmap: ImageBitmap, val width: Int, val height: Int)

fun findAttachment(src: String, attachments: List<Attachment>): Attachment? =
    attachments.firstOrNull { "att:" + it.id == src } ?: attachmentOfSrc(src)

@Composable
fun rememberMdImage(a: Attachment?): State<MdLoadedImage?> = produceState<MdLoadedImage?>(null, a?.id, a?.created) {
    value = if (a == null) null else withContext(Dispatchers.IO) {
        runCatching {
            val f = Repo.attachmentFile(a)
            val (w, h) = imageSize(f.path)
            decodeSampled(f.path, 1600)?.let { MdLoadedImage(it.asImageBitmap(), w, h) }
        }.getOrNull()
    }
}

/** Подпись показывается, если её задали (имя файла, которое ставится при вставке, — не подпись). */
fun mdCaption(alt: String, a: Attachment?): String? {
    val t = alt.trim()
    if (t.isEmpty()) return null
    if (a != null && (t == a.name || t == a.name.substringBeforeLast('.'))) return null
    return t
}

/**
 * Картинка в тексте: естественный размер, но не шире текста, или [widthPct] процентов
 * ширины; пропорции сохраняются, ничего не обрезается.
 */
@Composable
fun MdPicture(img: MdLoadedImage?, missing: String, widthPct: Int, selected: Boolean = false, onClick: (() -> Unit)? = null) {
    val cs = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(4.dp)
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val full = maxWidth
        if (img == null) {
            Text(
                "🖼 $missing", color = cs.outline,
                modifier = Modifier.fillMaxWidth().clip(shape).background(cs.surfaceVariant)
                    .then(if (selected) Modifier.border(2.dp, cs.primary, shape) else Modifier)
                    .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
                    .padding(16.dp),
            )
        } else {
            val natural = with(LocalDensity.current) { img.width.toDp() }
            val w = if (widthPct in 1..100) full * (widthPct / 100f) else if (natural < full) natural else full
            val ratio = img.width.toFloat() / img.height.coerceAtLeast(1)
            Image(
                img.bitmap, null, contentScale = ContentScale.Fit,
                modifier = Modifier.width(w).aspectRatio(ratio.coerceIn(0.05f, 20f)).clip(shape)
                    .then(if (selected) Modifier.border(3.dp, cs.primary, shape) else Modifier)
                    .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
            )
        }
    }
}

@Composable
private fun ImageSegEditor(doc: BlockDoc, s: ImageSeg, attachments: List<Attachment>) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val a = remember(s.image.src, attachments) { findAttachment(s.image.src, attachments) }
    val img by rememberMdImage(a)
    val selected = doc.selected == s.id
    val caption = mdCaption(s.image.alt, a)
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        MdPicture(img, s.image.alt.ifBlank { a?.name ?: "картинка не найдена" }, s.image.width, selected) {
            focusManager.clearFocus()
            doc.selected = if (selected) -1L else s.id
        }
        if (!selected) {
            if (caption != null) Text(caption, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 2.dp))
        } else {
            var cap by remember(s.id) { mutableStateOf(caption ?: "") }
            OutlinedTextField(
                cap, { v -> cap = v; doc.editImage(s.id) { it.withAlt(v) } },
                label = { Text("Подпись") }, singleLine = true, modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
            )
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(top = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically,
            ) {
                listOf(0 to "Авто", 25 to "25%", 50 to "50%", 75 to "75%", 100 to "100%").forEach { (w, l) ->
                    FilterChip(selected = s.image.width == w, onClick = { doc.editImage(s.id) { it.withWidth(w) } }, label = { Text(l, fontSize = 12.sp) })
                }
                if (a != null) AssistChip(onClick = {
                    scope.launch {
                        withContext(Dispatchers.IO) { runCatching { Repo.attachmentFile(a) } }.onSuccess { openAttachmentFile(ctx, it, a.mime) }
                    }
                }, label = { Text("Открыть") }, leadingIcon = { Icon(Icons.Filled.OpenInNew, null, Modifier.size(16.dp)) })
                AssistChip(onClick = { doc.removeBlock(s.id) }, label = { Text("Удалить") },
                    leadingIcon = { Icon(Icons.Filled.Delete, null, Modifier.size(16.dp)) })
            }
            Text(
                "Картинка удаляется из текста, файл остаётся во вложениях.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
