package io.github.reslex.pim.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.background
import io.github.reslex.pim.data.Attachment
import io.github.reslex.pim.data.Fmt
import io.github.reslex.pim.data.ImageSeg
import io.github.reslex.pim.data.MdImageData
import io.github.reslex.pim.data.MdTableData
import io.github.reslex.pim.data.TableSeg
import io.github.reslex.pim.data.Prefs
import io.github.reslex.pim.data.Repo
import kotlinx.coroutines.launch
import java.time.LocalDate

/**
 * Редактор Markdown, используемый во всех модулях.
 *
 * Визуальный режим (по умолчанию) — «что видишь, то и получишь»: заголовки крупнее, **жирный**,
 * *курсив*, списки с маркерами «•», чекбоксы «☐/☑», цитаты, ссылки; служебные символы скрыты.
 * Таблицы редактируются прямо в тексте сеткой ячеек (строки и столбцы добавляются кнопками под
 * таблицей), картинки и рисунки видны целиком; нажатие на картинку открывает подпись, размер
 * и удаление. Нажатие на «☐» отмечает пункт. Enter продолжает список, Enter на пустом пункте
 * завершает его.
 *
 * Режим «Markdown»: исходный текст моноширинным шрифтом. Выбранный режим запоминается для всех полей.
 */
@Composable
fun MarkdownEditor(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    minLines: Int = 3,
    fullToolbar: Boolean = false,
    /** Если задано — доступны картинки и рисунки внутри текста (сохраняются как вложения элемента). */
    onAttach: ((Attachment) -> Unit)? = null,
    /** Вложения элемента — для показа картинок, вставленных в текст. */
    attachments: List<Attachment> = emptyList(),
) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    var colorMenu by remember { mutableStateOf(false) }
    var tableEdit by remember { mutableStateOf<TableEdit?>(null) }
    var drawing by remember { mutableStateOf(false) }
    var tf by remember { mutableStateOf(TextFieldValue(value)) }
    val cur = if (tf.text == value) tf else TextFieldValue(value, TextRange(value.length))
    var code by remember { mutableStateOf(Prefs.mdCode) }
    var focused by remember { mutableStateOf(false) }
    /** Пользователь ставил курсор в текст — вставлять картинки/таблицы туда, иначе в конец. */
    var hadCursor by remember { mutableStateOf(false) }
    /** Вложения, добавленные в этом редакторе (элемент ещё может быть не сохранён). */
    val added = remember { mutableStateListOf<Attachment>() }
    val allAttachments = remember(attachments, added.toList()) { attachments + added.filter { a -> attachments.none { it.id == a.id } } }
    val cs = MaterialTheme.colorScheme
    val colors = MdColors(marker = cs.outline, accent = cs.primary, codeBg = cs.surfaceVariant, muted = cs.onSurfaceVariant)
    // WYSIWYG (по умолчанию): разметка не видна нигде; по желанию — показывать её в строке с курсором
    val reveal = Prefs.mdReveal
    val aStart = if (focused) cur.selection.min else -1
    val aEnd = if (focused) cur.selection.max else -1
    val activeLines = remember(cur.text, aStart, aEnd, reveal) { if (aStart < 0 || !reveal) -1 to -1 else lineBounds(cur.text, aStart).first to lineBounds(cur.text, aEnd).second }
    val transformation = remember(code, activeLines, colors) {
        if (code) VisualTransformation.None else LiveMarkdownTransformation(activeLines.first, activeLines.second, colors)
    }
    fun tooLong(new: String, old: String): Boolean {
        if (new.length > Repo.MAX_TEXT_CHARS && new.length > old.length) {
            toast(ctx, "Слишком длинный текст: не больше ${Repo.MAX_TEXT_CHARS / 1000} тыс. символов в одном поле")
            return true
        }
        return false
    }
    // визуальный режим: заметка из блоков — текст, таблицы, картинки
    val doc = remember { BlockDoc(value) }
    doc.accept = { t -> !tooLong(t, doc.text) }
    doc.notify = onValueChange
    if (!code && doc.text != value) doc.load(value)  // текст изменён снаружи или в режиме «Markdown»
    val anyFocus = if (code) focused else doc.hasFocus

    fun set(v: TextFieldValue) {
        if (tooLong(v.text, cur.text)) return
        tf = v
        if (v.text != value) onValueChange(v.text)
    }
    /** Действие над текстом у курсора: в визуальном режиме — над полем с курсором. */
    fun edit(lines: Boolean = false, f: (TextFieldValue) -> TextFieldValue) = if (code) set(f(cur)) else doc.applyEdit(lines, f)
    fun insertImage(a: Attachment) {
        added += a
        val alt = a.name.substringBeforeLast('.')
        if (!code) { doc.insert(ImageSeg(doc.newId(), MdImageData(MdImageData.cleanAlt(alt), "att:${a.id}"))); return }
        val c = if (tf.text == value) tf else TextFieldValue(value, TextRange(value.length))
        val p = if (hadCursor) c.selection.max else c.text.length  // без курсора — в конец текста
        val before = if (p > 0 && c.text[p - 1] != '\n') "\n\n" else if (p > 0 && !c.text.substring(0, p).endsWith("\n\n")) "\n" else ""
        set(MdEdit.insert(c.copy(selection = TextRange(p)), before + MdImageData(MdImageData.cleanAlt(alt), "att:${a.id}").toLine() + "\n\n"))
    }
    val imagePicker = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.GetContent()) { uri ->
        if (uri != null && onAttach != null) scope.launch {
            kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { runCatching { Repo.addAttachment(uri) } }
                .onSuccess { a -> onAttach(a); insertImage(a) }.onFailure { toast(ctx, "Не удалось добавить: ${it.message}") }
        }
    }
    val fieldUi: @Composable () -> Unit = {
        if (code) OutlinedTextField(
            value = cur,
            onValueChange = { set(MdEdit.processInput(cur, it, visual = false, wysiwyg = false)) },
            label = { Text(label) },
            minLines = minLines,
            visualTransformation = transformation,
            textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
            modifier = Modifier.fillMaxWidth().onFocusChanged { focused = it.isFocused; if (it.isFocused) hadCursor = true },
        ) else MdBlocksEditor(doc, label, minLines, reveal, colors, allAttachments)
    }
    val toolbarUi: @Composable () -> Unit = {
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), verticalAlignment = Alignment.CenterVertically) {
            // переключатель режима виден всегда, кнопки форматирования — при редактировании
            FilterChip(
                selected = code,
                onClick = { code = !code; Prefs.mdCode = code; if (!code) doc.load(value) },
                label = { Text(if (code) "Markdown" else "Визуально", fontSize = 12.sp) },
                leadingIcon = { Icon(if (code) Icons.Filled.Code else Icons.Filled.Visibility, null, Modifier.size(16.dp)) },
            )
            Spacer(Modifier.width(4.dp))
            if (fullToolbar || anyFocus) {
                ToolBtn(Icons.Filled.Title, "Заголовок") { edit(lines = true) { MdEdit.cycleHeading(it) } }
                ToolBtn(Icons.Filled.FormatBold, "Жирный") { edit { MdEdit.wrap(it, "**") } }
                ToolBtn(Icons.Filled.FormatItalic, "Курсив") { edit { MdEdit.wrap(it, "*") } }
                ToolBtn(Icons.Filled.FormatStrikethrough, "Зачёркнутый") { edit { MdEdit.wrap(it, "~~") } }
                ToolBtn(Icons.Filled.FormatUnderlined, "Подчёркнутый") { edit { MdEdit.wrap(it, "++") } }
                ToolBtn(Icons.Filled.BorderColor, "Выделение маркером") { edit { MdEdit.wrap(it, "==") } }
                Box {
                    ToolBtn(Icons.Filled.FormatColorText, "Цвет текста") { colorMenu = true }
                    DropdownMenu(colorMenu, { colorMenu = false }) {
                        MdTextColors.forEach { (k, c) ->
                            DropdownMenuItem(
                                text = { Text(MdColorNames[k] ?: k, color = c) },
                                leadingIcon = { Box(Modifier.size(16.dp).background(c, androidx.compose.foundation.shape.CircleShape)) },
                                onClick = { colorMenu = false; edit { MdEdit.wrap(it, "[", "]{.$k}") } },
                            )
                        }
                    }
                }
                ToolBtn(Icons.Filled.FormatListBulleted, "Список") { edit(lines = true) { MdEdit.toggleLinePrefix(it, "- ") } }
                ToolBtn(Icons.Filled.FormatListNumbered, "Нумерованный список") { edit(lines = true) { MdEdit.toggleLinePrefix(it, "1. ") } }
                ToolBtn(Icons.Filled.CheckBox, "Чекбокс") { edit(lines = true) { MdEdit.toggleLinePrefix(it, "- [ ] ") } }
                ToolBtn(Icons.Filled.FormatQuote, "Цитата") { edit(lines = true) { MdEdit.toggleLinePrefix(it, "> ") } }
                ToolBtn(Icons.Filled.Code, "Код в строке") { edit { MdEdit.wrap(it, "`") } }
                ToolBtn(Icons.Filled.Link, "Ссылка") { edit { MdEdit.wrap(it, "[", "](https://)") } }
                if (onAttach != null) {
                    ToolBtn(Icons.Filled.Image, "Картинка") { imagePicker.launch("image/*") }
                    ToolBtn(Icons.Filled.Draw, "Рисунок") { drawing = true }
                }
                if (fullToolbar) {
                    ToolBtn(Icons.Filled.TableChart, "Таблица") {
                        // в визуальном режиме таблица появляется сразу и правится в тексте
                        if (!code) doc.insert(TableSeg(doc.newId(), MdTableData.blank()))
                        else tableEdit = MdTables.at(cur.text, cur.selection.min) ?: TableEdit(-1, -1, listOf(listOf("Столбец 1", "Столбец 2"), listOf("", "")))
                    }
                    ToolBtn(Icons.Filled.HorizontalRule, "Линия") { edit(lines = true) { MdEdit.insert(it, "\n---\n") } }
                    ToolBtn(Icons.Filled.Today, "Дата") { edit { MdEdit.insert(it, Fmt.dateLong(LocalDate.now())) } }
                }
            }
        }
    }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        // в заметках (полная панель) инструменты над текстом — всегда под рукой и в длинных заметках
        if (fullToolbar) { toolbarUi(); fieldUi() } else { fieldUi(); toolbarUi() }
    }
    tableEdit?.let { te ->
        TableEditorDialog(te, onDismiss = { tableEdit = null }) { rows ->
            val c = if (tf.text == value) tf else TextFieldValue(value, TextRange(value.length))
            val md = MdTables.toMarkdown(rows)
            if (te.start >= 0) {
                val nt = c.text.substring(0, te.start) + md + c.text.substring(te.end)
                set(TextFieldValue(nt, TextRange(te.start + md.length)))
            } else {
                val p = if (hadCursor) c.selection.max else c.text.length
                val before = if (p > 0 && c.text[p - 1] != '\n') "\n\n" else if (p > 0) "\n" else ""
                set(MdEdit.insert(c.copy(selection = TextRange(p)), before + md + "\n"))
            }
            tableEdit = null
        }
    }
    if (drawing && onAttach != null) DrawingDialog(onDismiss = { drawing = false }) { png ->
        drawing = false
        scope.launch {
            kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                runCatching { Repo.addAttachment("Рисунок ${java.text.SimpleDateFormat("yyyy-MM-dd HH-mm", java.util.Locale.US).format(java.util.Date())}.png", "image/png", png) }
            }.onSuccess { a -> onAttach(a); insertImage(a) }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
        }
    }
}

@Composable
private fun ToolBtn(icon: androidx.compose.ui.graphics.vector.ImageVector, desc: String, onClick: () -> Unit) {
    IconButton(onClick = onClick, modifier = Modifier.size(40.dp)) { Icon(icon, desc, Modifier.size(20.dp)) }
}

/** Начало и конец строки, содержащей позицию p. */
fun lineBounds(text: String, p: Int): Pair<Int, Int> {
    val pos = p.coerceIn(0, text.length)
    val s = if (pos == 0) 0 else text.lastIndexOf('\n', pos - 1) + 1
    val e = text.indexOf('\n', pos).let { if (it < 0) text.length else it }
    return s to e
}

// ---------------- Операции редактирования ----------------

object MdEdit {
    private val listPrefixRe = Regex("^(\\s*)([-*+] \\[[ xX]] |[-*+] |(\\d+)[.)] |> )")
    private val checkRe = Regex("^(\\s*)[-*+]\\s+\\[([ xX])]")

    /** Обработка ввода: продолжение списков по Enter и отметка чекбоксов нажатием на «☐». */
    fun processInput(old: TextFieldValue, new: TextFieldValue, visual: Boolean, wysiwyg: Boolean = false): TextFieldValue {
        if (wysiwyg) wysiwygBackspace(old, new)?.let { return it }
        // нажатие на чекбокс в визуальном режиме (курсор попал точно на «☐»)
        if (visual && new.text == old.text && new.selection.collapsed && new.selection != old.selection) {
            val p = new.selection.start
            val (ls, le) = lineBounds(new.text, p)
            val m = checkRe.find(new.text.substring(ls, le))
            if (m != null && p == ls + m.groupValues[1].length) {
                val boxAt = ls + m.range.last - 1 // символ внутри скобок
                val ch = if (new.text[boxAt] == ' ') 'x' else ' '
                val t = new.text.substring(0, boxAt) + ch + new.text.substring(boxAt + 1)
                return TextFieldValue(t, TextRange(le))
            }
        }
        // Enter: вставлен один перевод строки в позицию курсора
        if (new.text.length == old.text.length + 1 && new.selection.collapsed && old.selection.collapsed) {
            val p = new.selection.start
            if (p > 0 && new.text[p - 1] == '\n' && p - 1 == old.selection.start &&
                new.text.regionMatches(0, old.text, 0, p - 1) && new.text.regionMatches(p, old.text, p - 1, old.text.length - (p - 1))
            ) {
                val (ls, _) = lineBounds(old.text, p - 1)
                val prevLine = old.text.substring(ls, p - 1)
                val m = listPrefixRe.find(prevLine) ?: return new
                val prefix = m.value
                if (prevLine.substring(prefix.length).isBlank() && p - 1 == ls + prevLine.length) {
                    // пустой пункт — завершить список
                    val t = old.text.substring(0, ls) + old.text.substring(ls + prefix.length)
                    return TextFieldValue(t, TextRange(ls))
                }
                val indent = m.groupValues[1]
                val marker = m.groupValues[2]
                val next = when {
                    marker.contains('[') -> indent + marker[0] + " [ ] "
                    m.groupValues[3].isNotEmpty() -> indent + ((m.groupValues[3].toIntOrNull() ?: 0) + 1) + marker.substring(m.groupValues[3].length)
                    else -> indent + marker
                }
                val t = new.text.substring(0, p) + next + new.text.substring(p)
                return TextFieldValue(t, TextRange(p + next.length))
            }
        }
        return new
    }

    private val pairMarks = listOf("**", "~~", "++", "==", "*", "`")

    /**
     * Backspace в режиме WYSIWYG: служебные символы не видны, поэтому стирать их «вслепую» нельзя.
     *  • перед курсором скрытый префикс строки (# заголовок) — снимаем оформление строки целиком;
     *  • скрытый маркер внутри строки (**, ~~, ссылка…) — стираем ближайший видимый символ перед ним;
     *  • опустевшую пару маркеров («****») убираем.
     */
    fun wysiwygBackspace(old: TextFieldValue, new: TextFieldValue): TextFieldValue? {
        if (!old.selection.collapsed || !new.selection.collapsed) return null
        val k = old.selection.start
        if (k <= 0 || new.text.length != old.text.length - 1 || new.selection.start != k - 1) return null
        if (!new.text.regionMatches(0, old.text, 0, k - 1) || !new.text.regionMatches(k - 1, old.text, k, old.text.length - k)) return null
        val t = old.text
        val hidden = hiddenMask(t)
        if (!hidden[k - 1]) return cleanupEmptyPair(new)
        var runStart = k - 1
        while (runStart > 0 && hidden[runStart - 1]) runStart--
        val (ls, _) = lineBounds(t, k - 1)
        if (runStart == ls || t.substring(ls, runStart).isBlank()) {
            // скрытый префикс в начале строки — убрать его (строка становится обычным абзацем)
            val nt = t.substring(0, runStart) + t.substring(k)
            return TextFieldValue(nt, TextRange(runStart))
        }
        val q = runStart - 1 // видимый символ перед скрытыми маркерами
        if (q < 0) return old
        val nt = t.substring(0, q) + t.substring(q + 1)
        return cleanupEmptyPair(TextFieldValue(nt, TextRange(q)))
    }

    private fun cleanupEmptyPair(v: TextFieldValue): TextFieldValue {
        val p = v.selection.start; val t = v.text
        for (m in pairMarks) {
            if (p >= m.length && t.startsWith(m, p - m.length) && t.startsWith(m, p)) {
                // не трогаем «**» внутри «****» у курсивных пар и т.п. — только точная пустая пара
                val nt = t.substring(0, p - m.length) + t.substring(p + m.length)
                return TextFieldValue(nt, TextRange(p - m.length))
            }
        }
        return v
    }

    fun insert(v: TextFieldValue, str: String): TextFieldValue {
        val s = v.selection.min; val e = v.selection.max
        return TextFieldValue(v.text.substring(0, s) + str + v.text.substring(e), TextRange(s + str.length))
    }

    /** Обрамить выделение (или вставить пару маркеров); повторное нажатие снимает оформление. */
    fun wrap(v: TextFieldValue, prefix: String, suffix: String = prefix): TextFieldValue {
        val s = v.selection.min; val e = v.selection.max
        val t = v.text
        if (s >= prefix.length && t.startsWith(prefix, s - prefix.length) && t.startsWith(suffix, e) && prefix != "[") {
            val nt = t.substring(0, s - prefix.length) + t.substring(s, e) + t.substring(e + suffix.length)
            return TextFieldValue(nt, TextRange(s - prefix.length, e - prefix.length))
        }
        val nt = t.substring(0, s) + prefix + t.substring(s, e) + suffix + t.substring(e)
        return TextFieldValue(nt, TextRange(s + prefix.length, e + prefix.length))
    }

    /** Поставить/снять префикс строки (список, чекбокс, цитата) для всех выделенных строк. */
    fun toggleLinePrefix(v: TextFieldValue, prefix: String): TextFieldValue {
        val t = v.text
        val first = lineBounds(t, v.selection.min).first
        val last = lineBounds(t, v.selection.max).second
        val lines = t.substring(first, last).split('\n')
        val norm = { p: String -> p.trim().replace(Regex("\\d+"), "1").replace("[x]", "[ ]").replace("[X]", "[ ]") }
        val allHave = lines.all { l -> listPrefixRe.find(l)?.let { norm(it.groupValues[2]) == norm(prefix) } == true }
        var n = 1
        val out = lines.map { l ->
            val m = listPrefixRe.find(l)
            val indent = m?.groupValues?.get(1) ?: l.takeWhile { it == ' ' }
            val body = if (m != null) l.substring(m.value.length) else l.substring(indent.length)
            if (allHave) indent + body
            else indent + (if (prefix == "1. ") "${n++}. " else prefix) + body
        }.joinToString("\n")
        val nt = t.substring(0, first) + out + t.substring(last)
        val delta = out.length - (last - first)
        val cur = (v.selection.max + delta).coerceIn(first, first + out.length)
        return TextFieldValue(nt, if (v.selection.collapsed) TextRange(cur) else TextRange(first, first + out.length))
    }

    /** Заголовок текущей строки: нет → H1 → H2 → H3 → нет. */
    fun cycleHeading(v: TextFieldValue): TextFieldValue {
        val t = v.text
        val (ls, le) = lineBounds(t, v.selection.min)
        val line = t.substring(ls, le)
        val m = Regex("^(#{1,6})\\s+").find(line)
        val level = m?.groupValues?.get(1)?.length ?: 0
        val body = if (m != null) line.substring(m.value.length) else line
        val nextLevel = if (level >= 3) 0 else level + 1
        val nl = (if (nextLevel > 0) "#".repeat(nextLevel) + " " else "") + body
        val nt = t.substring(0, ls) + nl + t.substring(le)
        val delta = nl.length - line.length
        return TextFieldValue(nt, TextRange((v.selection.start + delta).coerceIn(ls, ls + nl.length)))
    }
}

// ---------------- Визуальное оформление «на лету» ----------------

data class MdColors(val marker: Color, val accent: Color, val codeBg: Color, val muted: Color)

/**
 * Преобразование отображения: исходный Markdown остаётся в поле, а на экране
 * служебные символы скрыты (кроме строк activeStart..activeEnd, где они приглушены),
 * текст оформлен. OffsetMapping переводит позиции курсора между исходным и показанным текстом.
 */
class LiveMarkdownTransformation(private val activeStart: Int, private val activeEnd: Int, private val c: MdColors) : VisualTransformation {
    private var cacheKey: String? = null
    private var cache: TransformedText? = null

    override fun filter(text: AnnotatedString): TransformedText {
        val src = text.text
        if (src == cacheKey) cache?.let { return it }
        val r = LiveMd(src, activeStart, activeEnd, c).build()
        cacheKey = src; cache = r
        return r
    }

    override fun equals(other: Any?): Boolean =
        other is LiveMarkdownTransformation && other.activeStart == activeStart && other.activeEnd == activeEnd && other.c == c

    override fun hashCode(): Int = (activeStart * 31 + activeEnd) * 31 + c.hashCode()
}

/** Какие символы скрыты в режиме WYSIWYG (без строки с курсором). */
fun hiddenMask(src: String): BooleanArray =
    LiveMd(src, -1, -1, MdColors(Color.Gray, Color.Gray, Color.Gray, Color.Gray)).mask()

private class LiveMd(val src: String, val aStart: Int, val aEnd: Int, val c: MdColors) {
    private val n = src.length
    private val hidden = BooleanArray(n)
    private val repl = HashMap<Int, Char>()
    private val spans = ArrayList<Triple<Int, Int, SpanStyle>>()
    private val markerStyle = SpanStyle(color = c.marker, fontWeight = FontWeight.Normal, fontStyle = FontStyle.Normal)
    private val codeStyle = SpanStyle(fontFamily = FontFamily.Monospace, background = c.codeBg, fontSize = 14.sp)

    private fun style(s: Int, e: Int, st: SpanStyle) { if (e > s) spans += Triple(s, e, st) }
    private fun hide(s: Int, e: Int, act: Boolean) {
        if (act) style(s, e, markerStyle) else for (i in s until e.coerceAtMost(n)) hidden[i] = true
    }

    fun mask(): BooleanArray { build(); return hidden }

    fun build(): TransformedText {
        var ls = 0
        var inCode = false
        while (ls <= n) {
            var le = src.indexOf('\n', ls)
            if (le < 0) le = n
            val act = aStart >= 0 && ls <= aEnd && le >= aStart
            inCode = line(ls, le, act, inCode)
            if (le >= n) break
            ls = le + 1
        }
        val sb = StringBuilder(n)
        val o2t = IntArray(n + 1)
        val t2o = IntArray(n + 1)
        var m = 0
        for (i in 0 until n) {
            o2t[i] = m
            if (!hidden[i]) {
                sb.append(repl[i] ?: src[i])
                t2o[m] = i
                m++
            }
        }
        o2t[n] = m
        t2o[m] = n
        val total = m
        val b = AnnotatedString.Builder(sb.toString())
        for ((s, e, st) in spans) {
            val ts = o2t[s.coerceIn(0, n)]
            val te = o2t[e.coerceIn(0, n)]
            if (te > ts) b.addStyle(st, ts, te)
        }
        val mapping = object : OffsetMapping {
            override fun originalToTransformed(offset: Int): Int = o2t[offset.coerceIn(0, n)]
            override fun transformedToOriginal(offset: Int): Int = t2o[offset.coerceIn(0, total)]
        }
        return TransformedText(b.toAnnotatedString(), mapping)
    }

    /** Разметка одной строки. Возвращает признак «внутри блока кода» для следующей строки. */
    private fun line(ls: Int, le: Int, act: Boolean, inCode: Boolean): Boolean {
        val line = src.substring(ls, le)
        val t = line.trimStart()
        val ms = ls + (line.length - t.length)
        if (t.startsWith("```")) { style(ls, le, codeStyle.merge(SpanStyle(color = c.marker))); return !inCode }
        if (inCode) { style(ls, le, codeStyle); return true }
        if (t.isEmpty()) return false

        Regex("^!\\[([^\\]]*)]\\(([^)\\s]+)\\)\\s*$").find(t)?.let { m ->
            // картинка: показываем «▣ подпись», ссылка скрыта (видна в строке с курсором)
            val altStart = ms + 2
            val altEnd = altStart + m.groupValues[1].length
            if (act) { style(ms, le, markerStyle) } else {
                repl[ms] = '▣'
                hidden[ms + 1] = true
                for (i in altEnd until le) hidden[i] = true
                style(ms, altEnd, SpanStyle(color = c.accent, fontStyle = FontStyle.Italic))
                if (m.groupValues[1].isEmpty()) { /* только значок */ }
            }
            return false
        }
        if (t.startsWith("|")) {
            val sep = Regex("^\\|?\\s*:?-{2,}:?\\s*(\\|\\s*:?-{2,}:?\\s*)*\\|?\\s*$").matches(t)
            val lineEnd = ls + line.trimEnd().length
            for (i in ms until lineEnd) {
                when {
                    src[i] == '|' && !act && (i == ms || i == lineEnd - 1) -> hidden[i] = true
                    src[i] == '|' -> { repl[i] = '│'; style(i, i + 1, SpanStyle(color = c.marker)) }
                    sep && src[i] == '-' -> repl[i] = '─'
                }
            }
            if (sep) style(ms, le, SpanStyle(color = c.marker))
            else {
                // первая строка таблицы — заголовок
                val prevLineStart = if (ls == 0) -1 else src.lastIndexOf('\n', ls - 2) + 1
                val isHeader = prevLineStart < 0 || !src.substring(prevLineStart, ls).trimStart().startsWith("|")
                if (isHeader) style(ms, le, SpanStyle(fontWeight = FontWeight.Bold))
                inline(ms, le, act)
            }
            return false
        }

        Regex("^(#{1,6})\\s+").find(t)?.let { m ->
            val me = ms + m.value.length
            hide(ms, me, act)
            val level = m.groupValues[1].length
            style(me, le, SpanStyle(fontWeight = FontWeight.Bold, fontSize = when (level) { 1 -> 24.sp; 2 -> 21.sp; 3 -> 18.sp; else -> 17.sp }))
            inline(me, le, act)
            return false
        }
        if (Regex("^([-*_])\\1{2,}\\s*$").matches(t)) {
            for (i in ms until le) if (!src[i].isWhitespace()) repl[i] = '─'
            style(ms, le, SpanStyle(color = c.marker))
            return false
        }
        Regex("^[-*+]\\s+\\[([ xX])]\\s?").find(t)?.let { m ->
            val me = ms + m.value.length
            val checked = m.groupValues[1] != " "
            repl[ms] = if (checked) '☑' else '☐'
            style(ms, ms + 1, SpanStyle(color = c.accent, fontSize = 19.sp))
            for (i in ms + 1 until me - 1) hidden[i] = true
            if (src[me - 1] != ' ') hidden[me - 1] = true
            if (checked) style(me, le, SpanStyle(color = c.marker, textDecoration = TextDecoration.LineThrough))
            inline(me, le, act)
            return false
        }
        Regex("^[-*+]\\s+").find(t)?.let { m ->
            repl[ms] = '•'
            style(ms, ms + 1, SpanStyle(color = c.accent, fontWeight = FontWeight.Bold))
            inline(ms + m.value.length, le, act)
            return false
        }
        Regex("^\\d+[.)]\\s+").find(t)?.let { m ->
            style(ms, ms + m.value.length, SpanStyle(color = c.accent, fontWeight = FontWeight.SemiBold))
            inline(ms + m.value.length, le, act)
            return false
        }
        if (t.startsWith(">")) {
            repl[ms] = '┃'
            style(ms, ms + 1, SpanStyle(color = c.accent, fontWeight = FontWeight.Bold))
            style(ms + 1, le, SpanStyle(fontStyle = FontStyle.Italic, color = c.muted))
            inline(ms + 1, le, act)
            return false
        }
        inline(ms, le, act)
        return false
    }

    private fun inline(s: Int, e: Int, act: Boolean) {
        var i = s
        while (i < e) {
            val ch = src[i]
            if (src.startsWith("**", i)) {
                val end = src.indexOf("**", i + 2)
                if (end >= i + 3 && end + 2 <= e) {
                    hide(i, i + 2, act); hide(end, end + 2, act)
                    style(i + 2, end, SpanStyle(fontWeight = FontWeight.Bold))
                    inline(i + 2, end, act)
                    i = end + 2; continue
                }
            } else if (src.startsWith("~~", i)) {
                val end = src.indexOf("~~", i + 2)
                if (end >= i + 3 && end + 2 <= e) {
                    hide(i, i + 2, act); hide(end, end + 2, act)
                    style(i + 2, end, SpanStyle(textDecoration = TextDecoration.LineThrough))
                    inline(i + 2, end, act)
                    i = end + 2; continue
                }
            } else if (src.startsWith("==", i) || src.startsWith("++", i)) {
                val mk = src.substring(i, i + 2)
                val end = src.indexOf(mk, i + 2)
                if (end >= i + 3 && end + 2 <= e) {
                    hide(i, i + 2, act); hide(end, end + 2, act)
                    style(i + 2, end, if (mk == "==") SpanStyle(background = Color(0x66FFEB3B)) else SpanStyle(textDecoration = TextDecoration.Underline))
                    inline(i + 2, end, act)
                    i = end + 2; continue
                }
            } else if (ch == '[' && colorSpanAt(src.substring(0, e), i) != null) {
                val (inner, color, end) = colorSpanAt(src.substring(0, e), i)!!
                val innerEnd = i + 1 + inner.length
                hide(i, i + 1, act); hide(innerEnd, end, act)
                style(i + 1, innerEnd, SpanStyle(color = MdTextColors[color] ?: c.accent))
                inline(i + 1, innerEnd, act)
                i = end; continue
            } else if (ch == '*' && i + 1 < e && src[i + 1] != ' ') {
                val end = src.indexOf('*', i + 1)
                if (end >= i + 2 && end < e) {
                    hide(i, i + 1, act); hide(end, end + 1, act)
                    style(i + 1, end, SpanStyle(fontStyle = FontStyle.Italic))
                    i = end + 1; continue
                }
            } else if (ch == '`') {
                val end = src.indexOf('`', i + 1)
                if (end >= i + 2 && end < e) {
                    hide(i, i + 1, act); hide(end, end + 1, act)
                    style(i + 1, end, codeStyle)
                    i = end + 1; continue
                }
            } else if (ch == '[') {
                val mid = src.indexOf("](", i)
                val close = if (mid > 0) src.indexOf(')', mid) else -1
                if (mid > i && mid < e && close > mid && close < e) {
                    hide(i, i + 1, act); hide(mid, close + 1, act)
                    style(i + 1, mid, SpanStyle(color = c.accent, textDecoration = TextDecoration.Underline))
                    i = close + 1; continue
                }
            }
            i++
        }
    }
}
