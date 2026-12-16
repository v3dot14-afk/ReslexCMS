package com.epim.android.ui

import com.epim.android.ui.theme.SharpShapes
import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.epim.android.ui.theme.ButtonShape

// ---------------- Таблицы ----------------

/** Редактируемая таблица: start/end — границы в тексте (-1 — новая таблица). */
data class TableEdit(val start: Int, val end: Int, val rows: List<List<String>>)

object MdTables {
    private val sepRe = Regex("^\\|?\\s*:?-{2,}:?\\s*(\\|\\s*:?-{2,}:?\\s*)*\\|?\\s*$")

    /** Таблица Markdown, в которой стоит курсор, или null. */
    fun at(text: String, pos: Int): TableEdit? {
        val lines = text.split('\n')
        var off = 0
        var cur = -1
        val starts = IntArray(lines.size)
        lines.forEachIndexed { i, l -> starts[i] = off; if (pos >= off && pos <= off + l.length && cur < 0) cur = i; off += l.length + 1 }
        if (cur < 0 || !lines[cur].trimStart().startsWith("|")) return null
        var a = cur; while (a > 0 && lines[a - 1].trimStart().startsWith("|")) a--
        var b = cur; while (b < lines.size - 1 && lines[b + 1].trimStart().startsWith("|")) b++
        val rows = (a..b).map { lines[it].trim() }.filter { !sepRe.matches(it) }.map { r -> r.trim().removePrefix("|").removeSuffix("|").split('|').map { it.trim() } }
        val cols = rows.maxOfOrNull { it.size } ?: 1
        return TableEdit(starts[a], starts[b] + lines[b].length, rows.map { r -> List(cols) { r.getOrElse(it) { "" } } })
    }

    fun toMarkdown(rows: List<List<String>>): String {
        val cols = rows.maxOfOrNull { it.size } ?: 1
        fun cell(s: String) = s.replace("|", "/").replace("\n", " ").trim()
        val sb = StringBuilder()
        rows.forEachIndexed { i, r ->
            sb.append("| ").append((0 until cols).joinToString(" | ") { cell(r.getOrElse(it) { "" }) }).append(" |")
            if (i == 0) sb.append("\n|").append((0 until cols).joinToString("|") { "---" }).append("|")
            if (i < rows.size - 1) sb.append('\n')
        }
        return sb.toString()
    }
}

/** Визуальный редактор таблицы: ячейки-поля, добавление/удаление строк и столбцов. */
@Composable
fun TableEditorDialog(initial: TableEdit, onDismiss: () -> Unit, onSave: (List<List<String>>) -> Unit) {
    val grid = remember { mutableStateListOf<SnapshotStateList<String>>().apply { initial.rows.forEach { add(it.toMutableStateList()) } } }
    val cols = grid.firstOrNull()?.size ?: 0
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(shape = MaterialTheme.shapes.large, modifier = Modifier.fillMaxWidth(0.96f).fillMaxHeight(0.85f)) {
            Column(Modifier.padding(12.dp)) {
                Text(if (initial.start >= 0) "Редактировать таблицу" else "Новая таблица", style = MaterialTheme.typography.titleLarge)
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    AssistChip(onClick = { grid.add(MutableList(cols) { "" }.toMutableStateList()) }, label = { Text("+ строка") })
                    AssistChip(onClick = { grid.forEachIndexed { i, r -> r.add(if (i == 0) "Столбец ${r.size + 1}" else "") } }, label = { Text("+ столбец") })
                    AssistChip(enabled = grid.size > 2, onClick = { grid.removeAt(grid.lastIndex) }, label = { Text("− строка") })
                    AssistChip(enabled = cols > 1, onClick = { grid.forEach { it.removeAt(it.lastIndex) } }, label = { Text("− столбец") })
                }
                Text("Первая строка — заголовок.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Box(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).horizontalScroll(rememberScrollState())) {
                    Column {
                        grid.forEachIndexed { ri, row ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                row.forEachIndexed { ci, v ->
                                    OutlinedTextField(
                                        v, { row[ci] = it }, singleLine = true,
                                        textStyle = MaterialTheme.typography.bodyMedium.copy(fontWeight = if (ri == 0) FontWeight.Bold else FontWeight.Normal),
                                        modifier = Modifier.width(140.dp).padding(2.dp),
                                    )
                                }
                                if (ri > 0) IconButton(onClick = { grid.removeAt(ri) }) { Icon(Icons.Filled.Close, "Удалить строку", Modifier.size(18.dp)) }
                            }
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") }
                    TextButton(shape = ButtonShape, onClick = { onSave(grid.map { it.toList() }) }) { Text("Готово") }
                }
            }
        }
    }
}

// ---------------- Рисунки ----------------

private data class Stroke2(val points: List<Offset>, val color: Color, val width: Float)

private val drawColors = listOf(Color.Black, Color(0xFFE53935), Color(0xFF1E88E5), Color(0xFF43A047), Color(0xFFF57C00), Color(0xFF8E24AA), Color(0xFFFFEB3B))

/** Холст для рисования от руки (как «рисунки» в заметках EssentialPIM). Результат — PNG. */
@Composable
fun DrawingDialog(onDismiss: () -> Unit, onSave: (ByteArray) -> Unit) {
    val strokes = remember { mutableStateListOf<Stroke2>() }
    var current by remember { mutableStateOf<List<Offset>>(emptyList()) }
    var color by remember { mutableStateOf(Color.Black) }
    var width by remember { mutableFloatStateOf(6f) }
    var eraser by remember { mutableStateOf(false) }
    var size by remember { mutableStateOf(IntSize(1, 1)) }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(shape = MaterialTheme.shapes.large, modifier = Modifier.fillMaxWidth(0.96f).fillMaxHeight(0.9f)) {
            Column(Modifier.padding(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Рисунок", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                    IconButton(enabled = strokes.isNotEmpty(), onClick = { strokes.removeAt(strokes.lastIndex) }) { Icon(Icons.Filled.Undo, "Отменить") }
                    IconButton(enabled = strokes.isNotEmpty(), onClick = { strokes.clear() }) { Icon(Icons.Filled.DeleteSweep, "Очистить") }
                }
                Row(Modifier.horizontalScroll(rememberScrollState()), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    drawColors.forEach { c ->
                        Box(Modifier.size(30.dp).clip(SharpShapes.medium).background(c)
                            .border(if (c == color && !eraser) 3.dp else 1.dp, if (c == color && !eraser) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline, SharpShapes.medium)
                            .clickable { color = c; eraser = false })
                    }
                    FilterChip(eraser, { eraser = !eraser }, label = { Text("Ластик") })
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Толщина", style = MaterialTheme.typography.labelMedium)
                    Slider(width, { width = it }, valueRange = 2f..30f, modifier = Modifier.weight(1f).padding(horizontal = 8.dp))
                }
                Box(
                    Modifier.weight(1f).fillMaxWidth().clip(MaterialTheme.shapes.medium).background(Color.White)
                        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium)
                        .onSizeChanged { size = it }
                        .pointerInput(color, width, eraser) {
                            detectDragGestures(
                                onDragStart = { current = listOf(it) },
                                onDrag = { change, _ -> current = current + change.position },
                                onDragEnd = { if (current.size > 1) strokes += Stroke2(current, if (eraser) Color.White else color, if (eraser) width * 3 else width); current = emptyList() },
                                onDragCancel = { current = emptyList() },
                            )
                        }
                        .pointerInput(color, width, eraser) {
                            detectTapGestures { p -> strokes += Stroke2(listOf(p, p + Offset(0.5f, 0.5f)), if (eraser) Color.White else color, if (eraser) width * 3 else width) }
                        },
                ) {
                    Canvas(Modifier.fillMaxSize()) {
                        (strokes + listOfNotNull(current.takeIf { it.size > 1 }?.let { Stroke2(it, if (eraser) Color.White else color, if (eraser) width * 3 else width) })).forEach { s ->
                            val path = Path().apply { moveTo(s.points[0].x, s.points[0].y); s.points.drop(1).forEach { lineTo(it.x, it.y) } }
                            drawPath(path, s.color, style = Stroke(width = s.width, cap = StrokeCap.Round, join = StrokeJoin.Round))
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") }
                    TextButton(shape = ButtonShape, enabled = strokes.isNotEmpty(), onClick = { onSave(render(strokes, size)) }) { Text("Вставить") }
                }
            }
        }
    }
}

private fun render(strokes: List<Stroke2>, size: IntSize): ByteArray {
    val w = size.width.coerceAtLeast(1); val h = size.height.coerceAtLeast(1)
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val c = android.graphics.Canvas(bmp)
    c.drawColor(android.graphics.Color.WHITE)
    strokes.forEach { s ->
        val p = android.graphics.Paint().apply {
            isAntiAlias = true; style = android.graphics.Paint.Style.STROKE; strokeCap = android.graphics.Paint.Cap.ROUND
            strokeJoin = android.graphics.Paint.Join.ROUND; strokeWidth = s.width; color = s.color.toArgb()
        }
        val path = android.graphics.Path().apply { moveTo(s.points[0].x, s.points[0].y); s.points.drop(1).forEach { lineTo(it.x, it.y) } }
        c.drawPath(path, p)
    }
    val out = java.io.ByteArrayOutputStream()
    bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
    return out.toByteArray()
}
