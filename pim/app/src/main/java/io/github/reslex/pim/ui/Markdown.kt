package io.github.reslex.pim.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.toArgb
import kotlinx.coroutines.launch
import androidx.compose.runtime.remember
import io.github.reslex.pim.data.Attachment
import io.github.reslex.pim.data.MdAlign
import io.github.reslex.pim.data.MdImageData
import io.github.reslex.pim.data.MdTableData
import io.github.reslex.pim.data.Repo

sealed interface MdBlock { val line: Int }
data class MdHeading(val level: Int, val text: String, override val line: Int) : MdBlock
data class MdPara(val text: String, override val line: Int) : MdBlock
data class MdBullet(val text: String, val indent: Int, override val line: Int) : MdBlock
data class MdNumbered(val num: String, val text: String, val indent: Int, override val line: Int) : MdBlock
data class MdCheck(val checked: Boolean, val text: String, val indent: Int, override val line: Int) : MdBlock
data class MdQuote(val text: String, override val line: Int) : MdBlock
data class MdCode(val text: String, override val line: Int) : MdBlock
data class MdRule(override val line: Int) : MdBlock
data class MdTable(val rows: List<List<String>>, override val line: Int, val aligns: List<MdAlign> = emptyList()) : MdBlock
/** Картинка в тексте: ![подпись](att:<id вложения>) или ![подпись](https://…), {width=50%} — ширина. */
data class MdImage(val alt: String, val src: String, override val line: Int, val width: Int = 0) : MdBlock

/** Цвета текста для [текст]{.red} — цветной текст в заметках. */
val MdTextColors = linkedMapOf(
    "red" to Color(0xFFE53935), "orange" to Color(0xFFF57C00), "green" to Color(0xFF43A047),
    "blue" to Color(0xFF1E88E5), "purple" to Color(0xFF8E24AA), "gray" to Color(0xFF757575),
)
val MdColorNames = mapOf("red" to "Красный", "orange" to "Оранжевый", "green" to "Зелёный", "blue" to "Синий", "purple" to "Фиолетовый", "gray" to "Серый")
private val HighlightColor = Color(0x66FFEB3B)

private val headingRe = Regex("^(#{1,6})\\s+(.*)$")
private val numRe = Regex("^(\\d+)[.)]\\s+(.*)$")
private val checkRe = Regex("^[-*+]\\s+\\[([ xX])]\\s?(.*)$")
private val bulletRe = Regex("^[-*+]\\s+(.*)$")

fun parseMarkdown(src: String): List<MdBlock> {
    val lines = src.lines()
    val out = ArrayList<MdBlock>()
    var i = 0
    fun special(t: String) = t.isEmpty() || t.startsWith("```") || MdImageData.parse(t) != null || headingRe.matches(t) || t.startsWith(">") || t.startsWith("|") ||
        bulletRe.matches(t) || numRe.matches(t) || t == "---" || t == "***"
    while (i < lines.size) {
        val l = lines[i].trimEnd()
        val t = l.trimStart()
        val indent = (l.length - t.length) / 2
        when {
            t.startsWith("```") -> {
                val start = i; i++
                val sb = StringBuilder()
                while (i < lines.size && !lines[i].trimStart().startsWith("```")) { if (sb.isNotEmpty()) sb.append('\n'); sb.append(lines[i]); i++ }
                i++
                out += MdCode(sb.toString(), start)
            }
            t.isEmpty() -> i++
            MdImageData.parse(t) != null -> { val m = MdImageData.parse(t)!!; out += MdImage(m.alt, m.src, i, m.width); i++ }
            headingRe.matches(t) -> { val m = headingRe.find(t)!!; out += MdHeading(m.groupValues[1].length, m.groupValues[2], i); i++ }
            t == "---" || t == "***" || t == "___" -> { out += MdRule(i); i++ }
            checkRe.matches(t) -> { val m = checkRe.find(t)!!; out += MdCheck(m.groupValues[1] != " ", m.groupValues[2], indent, i); i++ }
            bulletRe.matches(t) -> { out += MdBullet(bulletRe.find(t)!!.groupValues[1], indent, i); i++ }
            numRe.matches(t) -> { val m = numRe.find(t)!!; out += MdNumbered(m.groupValues[1], m.groupValues[2], indent, i); i++ }
            t.startsWith(">") -> {
                val start = i; val sb = StringBuilder()
                while (i < lines.size && lines[i].trimStart().startsWith(">")) { if (sb.isNotEmpty()) sb.append('\n'); sb.append(lines[i].trimStart().removePrefix(">").trimStart()); i++ }
                out += MdQuote(sb.toString(), start)
            }
            t.startsWith("|") -> {
                val start = i
                while (i < lines.size && lines[i].trimStart().startsWith("|")) i++
                val t = MdTableData.parseLoose(lines.subList(start, i))
                out += MdTable(t.rows, start, t.aligns)
            }
            else -> {
                val start = i; val sb = StringBuilder(t); i++
                while (i < lines.size && !special(lines[i].trim())) { sb.append('\n').append(lines[i].trim()); i++ }
                out += MdPara(sb.toString(), start)
            }
        }
    }
    return out
}

fun mdInline(text: String, codeBg: Color, linkColor: Color): AnnotatedString = buildAnnotatedString {
    var i = 0
    while (i < text.length) {
        var handled = false
        if (text.startsWith("**", i)) {
            val end = text.indexOf("**", i + 2)
            if (end > i + 2) { withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(mdInline(text.substring(i + 2, end), codeBg, linkColor)) }; i = end + 2; handled = true }
        } else if (text.startsWith("~~", i)) {
            val end = text.indexOf("~~", i + 2)
            if (end > i + 2) { withStyle(SpanStyle(textDecoration = TextDecoration.LineThrough)) { append(mdInline(text.substring(i + 2, end), codeBg, linkColor)) }; i = end + 2; handled = true }
        } else if (text.startsWith("==", i)) {
            val end = text.indexOf("==", i + 2)
            if (end > i + 2) { withStyle(SpanStyle(background = HighlightColor)) { append(mdInline(text.substring(i + 2, end), codeBg, linkColor)) }; i = end + 2; handled = true }
        } else if (text.startsWith("++", i)) {
            val end = text.indexOf("++", i + 2)
            if (end > i + 2) { withStyle(SpanStyle(textDecoration = TextDecoration.Underline)) { append(mdInline(text.substring(i + 2, end), codeBg, linkColor)) }; i = end + 2; handled = true }
        } else if (text[i] == '[' && colorSpanAt(text, i) != null) {
            val (inner, color, end) = colorSpanAt(text, i)!!
            withStyle(SpanStyle(color = MdTextColors[color] ?: linkColor)) { append(mdInline(inner, codeBg, linkColor)) }; i = end; handled = true
        } else if (text[i] == '*') {
            val end = text.indexOf('*', i + 1)
            if (end > i + 1) { withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(mdInline(text.substring(i + 1, end), codeBg, linkColor)) }; i = end + 1; handled = true }
        } else if (text[i] == '`') {
            val end = text.indexOf('`', i + 1)
            if (end > i + 1) { withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = codeBg)) { append(text.substring(i + 1, end)) }; i = end + 1; handled = true }
        } else if (text[i] == '[') {
            val mid = text.indexOf("](", i)
            val end = if (mid > 0) text.indexOf(')', mid) else -1
            if (mid > i && end > mid) { withStyle(SpanStyle(color = linkColor, textDecoration = TextDecoration.Underline)) { append(text.substring(i + 1, mid)) }; i = end + 1; handled = true }
        }
        if (!handled) { append(text[i]); i++ }
    }
}

/** [текст]{.цвет} в позиции i: (текст, цвет, позиция после «}») или null. */
fun colorSpanAt(text: String, i: Int): Triple<String, String, Int>? {
    if (text.getOrNull(i) != '[') return null
    val close = text.indexOf("]{.", i)
    if (close < 0) return null
    val end = text.indexOf('}', close)
    if (end < 0) return null
    val color = text.substring(close + 3, end)
    if (color !in MdTextColors) return null
    val inner = text.substring(i + 1, close)
    if (inner.contains('[') || inner.contains('\n')) return null
    return Triple(inner, color, end + 1)
}

@Composable
fun MdBlockView(b: MdBlock, onToggle: (Int) -> Unit, attachments: List<Attachment> = emptyList()) {
    val codeBg = MaterialTheme.colorScheme.surfaceVariant
    val link = MaterialTheme.colorScheme.primary
    fun il(s: String) = mdInline(s, codeBg, link)
    when (b) {
        is MdHeading -> Text(
            il(b.text), fontWeight = FontWeight.Bold,
            style = when (b.level) { 1 -> MaterialTheme.typography.headlineSmall; 2 -> MaterialTheme.typography.titleLarge; 3 -> MaterialTheme.typography.titleMedium; else -> MaterialTheme.typography.titleSmall },
            modifier = Modifier.padding(top = if (b.level <= 2) 12.dp else 6.dp, bottom = 2.dp),
        )
        is MdPara -> Text(il(b.text), style = MaterialTheme.typography.bodyLarge, modifier = Modifier.padding(vertical = 3.dp))
        is MdBullet -> Row(Modifier.padding(start = (b.indent * 16).dp, top = 1.dp, bottom = 1.dp)) {
            Text("•  ", style = MaterialTheme.typography.bodyLarge); Text(il(b.text), style = MaterialTheme.typography.bodyLarge)
        }
        is MdNumbered -> Row(Modifier.padding(start = (b.indent * 16).dp, top = 1.dp, bottom = 1.dp)) {
            Text("${b.num}. ", style = MaterialTheme.typography.bodyLarge); Text(il(b.text), style = MaterialTheme.typography.bodyLarge)
        }
        is MdCheck -> Row(
            Modifier.padding(start = (b.indent * 16).dp).clip(RoundedCornerShape(4.dp)).clickable { onToggle(b.line) }.padding(vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(if (b.checked) "☑" else "☐", fontSize = 20.sp, color = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(8.dp))
            Text(il(b.text), style = MaterialTheme.typography.bodyLarge, textDecoration = if (b.checked) TextDecoration.LineThrough else null,
                color = if (b.checked) MaterialTheme.colorScheme.outline else MaterialTheme.colorScheme.onSurface)
        }
        is MdQuote -> Row(Modifier.padding(vertical = 4.dp).height(IntrinsicSize.Min)) {
            Box(Modifier.width(4.dp).fillMaxHeight().background(MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)))
            Text(il(b.text), fontStyle = FontStyle.Italic, modifier = Modifier.padding(start = 10.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        is MdCode -> Text(
            b.text, fontFamily = FontFamily.Monospace, fontSize = 13.sp,
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(4.dp)).background(codeBg)
                .horizontalScroll(rememberScrollState()).padding(10.dp),
        )
        is MdRule -> HorizontalDivider(Modifier.padding(vertical = 8.dp))
        is MdImage -> MdImageView(b, attachments)
        is MdTable -> MdTableView(b.rows, b.aligns)
    }
}

/** Переключает чекбокс в строке Markdown. */
fun toggleCheckLine(content: String, line: Int): String {
    val lines = content.lines().toMutableList()
    if (line !in lines.indices) return content
    val l = lines[line]
    lines[line] = when {
        l.contains("[ ]") -> l.replaceFirst("[ ]", "[x]")
        l.contains("[x]") -> l.replaceFirst("[x]", "[ ]")
        l.contains("[X]") -> l.replaceFirst("[X]", "[ ]")
        else -> l
    }
    return lines.joinToString("\n")
}

private fun htmlEsc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

/** Строчная разметка Markdown → HTML (для печати). */
fun mdInlineHtml(text: String): String {
    var s = htmlEsc(text)
    s = s.replace(Regex("`([^`]+)`"), "<code>$1</code>")
    s = s.replace(Regex("\\*\\*(.+?)\\*\\*"), "<b>$1</b>")
    s = s.replace(Regex("~~(.+?)~~"), "<s>$1</s>")
    s = s.replace(Regex("==(.+?)=="), "<mark>$1</mark>")
    s = s.replace(Regex("\\+\\+(.+?)\\+\\+"), "<u>$1</u>")
    s = s.replace(Regex("\\[([^\\[\\]]+)]\\{\\.(red|orange|green|blue|purple|gray)}")) { m ->
        val c = MdTextColors[m.groupValues[2]]!!
        "<span style=\"color:#%06X\">%s</span>".format(c.toArgb() and 0xFFFFFF, m.groupValues[1])
    }
    s = s.replace(Regex("(?<![*\\w])\\*(?!\\s)(.+?)\\*"), "<i>$1</i>")
    s = s.replace(Regex("\\[([^\\]]+)]\\(([^)]+)\\)"), "<a href=\"$2\">$1</a>")
    return s
}

/** Markdown → HTML (для печати и PDF). */
fun mdToHtml(src: String): String = buildString {
    parseMarkdown(src).forEach { b ->
        when (b) {
            is MdHeading -> append("<h${b.level + 1}>").append(mdInlineHtml(b.text)).append("</h${b.level + 1}>")
            is MdPara -> append("<p>").append(mdInlineHtml(b.text).replace("\n", "<br>")).append("</p>")
            is MdBullet -> append("<div style=\"margin-left:${b.indent * 16 + 8}px\">• ").append(mdInlineHtml(b.text)).append("</div>")
            is MdNumbered -> append("<div style=\"margin-left:${b.indent * 16 + 8}px\">${b.num}. ").append(mdInlineHtml(b.text)).append("</div>")
            is MdCheck -> append("<div style=\"margin-left:${b.indent * 16 + 8}px\">${if (b.checked) "☑" else "☐"} ").append(mdInlineHtml(b.text)).append("</div>")
            is MdQuote -> append("<blockquote>").append(mdInlineHtml(b.text).replace("\n", "<br>")).append("</blockquote>")
            is MdCode -> append("<pre>").append(htmlEsc(b.text)).append("</pre>")
            is MdRule -> append("<hr>")
            is MdImage -> append(imageHtml(b))
            is MdTable -> {
                append("<table class=\"md\">")
                b.rows.forEachIndexed { i, row ->
                    append("<tr>")
                    row.forEachIndexed { ci, c ->
                        val tag = if (i == 0) "th" else "td"
                        val al = when (b.aligns.getOrNull(ci)) { MdAlign.CENTER -> " style=\"text-align:center\""; MdAlign.RIGHT -> " style=\"text-align:right\""; MdAlign.LEFT -> " style=\"text-align:left\""; else -> "" }
                        append("<$tag$al>").append(mdInlineHtml(c)).append("</$tag>")
                    }
                    append("</tr>")
                }
                append("</table>")
            }
        }
    }
}

/** Картинка для печати: вложение встраивается как data: URI (уменьшенное до 1200 px). */
fun imageHtml(b: MdImage): String {
    val size = if (b.width in 1..100) "width:${b.width}%" else "max-width:100%"
    val a = attachmentOfSrc(b.src) ?: return if (b.src.startsWith("http")) "<p><img src=\"${htmlEsc(b.src)}\" style=\"$size\"></p>" else "<p>[${htmlEsc(b.alt)}]</p>"
    val bytes = runCatching {
        val f = Repo.attachmentFile(a)
        val bmp = decodeSampled(f.path, 1200) ?: return@runCatching null
        val out = java.io.ByteArrayOutputStream()
        bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, out)
        out.toByteArray()
    }.getOrNull() ?: return "<p>[${htmlEsc(b.alt.ifBlank { a.name })}]</p>"
    val cap = mdCaption(b.alt, a)?.let { "<br><small>${htmlEsc(it)}</small>" } ?: ""
    return "<p><img src=\"data:image/jpeg;base64,${android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)}\" style=\"$size\">$cap</p>"
}

/** Вложение по ссылке «att:<id>» среди всех элементов базы. */
fun attachmentOfSrc(src: String): Attachment? {
    if (!src.startsWith("att:")) return null
    val id = src.removePrefix("att:")
    Repo.db.value.all().forEach { i -> i.attachments.firstOrNull { it.id == id }?.let { return it } }
    return null
}

/** Поворот фотографии по EXIF (0, 90, 180, 270). */
fun exifRotation(path: String): Int = runCatching {
    when (android.media.ExifInterface(path).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, android.media.ExifInterface.ORIENTATION_NORMAL)) {
        android.media.ExifInterface.ORIENTATION_ROTATE_90, android.media.ExifInterface.ORIENTATION_TRANSPOSE -> 90
        android.media.ExifInterface.ORIENTATION_ROTATE_180 -> 180
        android.media.ExifInterface.ORIENTATION_ROTATE_270, android.media.ExifInterface.ORIENTATION_TRANSVERSE -> 270
        else -> 0
    }
}.getOrDefault(0)

/** Размер картинки в пикселях, как её видно (с учётом поворота по EXIF). */
fun imageSize(path: String): Pair<Int, Int> {
    val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
    android.graphics.BitmapFactory.decodeFile(path, o)
    return if (exifRotation(path) % 180 == 90) o.outHeight to o.outWidth else o.outWidth to o.outHeight
}

/** Уменьшенная копия картинки (сторона не меньше [maxSide]), повёрнутая по EXIF. */
fun decodeSampled(path: String, maxSide: Int): android.graphics.Bitmap? {
    val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
    android.graphics.BitmapFactory.decodeFile(path, o)
    if (o.outWidth <= 0) return null
    var s = 1
    while (maxOf(o.outWidth, o.outHeight) / (s * 2) >= maxSide) s *= 2
    val bmp = android.graphics.BitmapFactory.decodeFile(path, android.graphics.BitmapFactory.Options().apply { inSampleSize = s }) ?: return null
    val rot = exifRotation(path)
    if (rot == 0) return bmp
    val m = android.graphics.Matrix().apply { postRotate(rot.toFloat()) }
    return runCatching { android.graphics.Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true) }.getOrDefault(bmp)
}

@Composable
fun MdImageView(b: MdImage, attachments: List<Attachment>) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    val a = remember(b.src, attachments) { findAttachment(b.src, attachments) }
    val img by rememberMdImage(a)
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        MdPicture(img, b.alt.ifBlank { a?.name ?: "картинка не найдена" }, b.width, onClick = if (a == null) null else ({
            scope.launch {
                kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { runCatching { Repo.attachmentFile(a) } }.onSuccess { openAttachmentFile(ctx, it, a.mime) }
            }
        }))
        mdCaption(b.alt, a)?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 2.dp)) }
    }
}
