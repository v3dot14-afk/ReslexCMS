package io.github.reslex.pim.ui.mindmap

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.MindMap
import io.github.reslex.pim.data.MindNode
import io.github.reslex.pim.data.MindOps
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// ---------------- Палитры ----------------

class MindPalette(val name: String, val root: Color, val branches: List<Color>)

object MindPalettes {
    private fun c(v: Long) = Color(v)
    val all = listOf(
        MindPalette("Reslex", c(0xFFC21020), listOf(0xFFE8590C, 0xFFF08C00, 0xFF2F9E44, 0xFF1971C2, 0xFF6741D9, 0xFFC2255C, 0xFF0C8599, 0xFF5C940D).map(::c)),
        MindPalette("Радуга", c(0xFF343A40), listOf(0xFFE03131, 0xFFF76707, 0xFFF59F00, 0xFF37B24D, 0xFF1C7ED6, 0xFF7048E8, 0xFFAE3EC9, 0xFF12B886).map(::c)),
        MindPalette("Пастель", c(0xFF495057), listOf(0xFFFFA8A8, 0xFFFFC078, 0xFFFFE066, 0xFF8CE99A, 0xFF74C0FC, 0xFFB197FC, 0xFFFAA2C1, 0xFF66D9E8).map(::c)),
        MindPalette("Океан", c(0xFF0B3954), listOf(0xFF0B7285, 0xFF1864AB, 0xFF0CA678, 0xFF3B5BDB, 0xFF1098AD, 0xFF5C7CFA, 0xFF099268, 0xFF4263EB).map(::c)),
        MindPalette("Графит", c(0xFFC21020), listOf(0xFF343A40, 0xFF495057, 0xFF5C677D, 0xFF212529, 0xFF6C757D, 0xFF3D4451, 0xFF525A66, 0xFF2B3036).map(::c)),
    )
    fun of(i: Int) = all.getOrElse(i) { all[0] }
}

/** Цвет текста, читаемый на фоне [bg]. */
fun contrastOn(bg: Color): Color = if (bg.luminance() > 0.55f) Color(0xFF1C1B1F) else Color.White

/** Цвета холста, зависящие от темы приложения. */
data class MindColors(
    val background: Color,
    val text: Color,
    val muted: Color,
    val surface: Color,
    val selection: Color,
    val grid: Color,
    val font: FontFamily? = null,
)

// ---------------- Раскладка ----------------

class MindBox(
    val node: MindNode,
    val depth: Int,
    val color: Color,
    val text: TextLayoutResult,
    val w: Float,
    val h: Float,
    val padH: Float,
    val padV: Float,
    /** Число скрытых потомков у свёрнутого узла (иначе 0). */
    val hidden: Int,
    /** Подчёркнутый стиль (узлы 3-го уровня и глубже в горизонтальных раскладках). */
    val underline: Boolean,
) {
    var x = 0f
    var y = 0f
    /** 1 — ветвь вправо, -1 — влево, 0 — корень или раскладка «вниз». */
    var side = 0
    val right get() = x + w
    val bottom get() = y + h
    val cx get() = x + w / 2
    val cy get() = y + h / 2
    val rect get() = Rect(x, y, x + w, y + h)
}

class MindLayout(val boxes: List<MindBox>, val byId: Map<String, MindBox>, val bounds: Rect, val vertical: Boolean, val palette: MindPalette) {
    companion object { val EMPTY = MindLayout(emptyList(), emptyMap(), Rect.Zero, false, MindPalettes.of(0)) }
}

private class Metrics(d: Density) {
    val badgeR = with(d) { 10.dp.toPx() }
    val badgeGap = with(d) { 12.dp.toPx() }
    val hGapRoot = with(d) { 56.dp.toPx() }
    val hGap = with(d) { 40.dp.toPx() }
    val vGap1 = with(d) { 18.dp.toPx() }
    val vGap = with(d) { 8.dp.toPx() }
    val vRow = with(d) { 44.dp.toPx() }
    val hGapV = with(d) { 14.dp.toPx() }
    val corner = with(d) { 4.dp.toPx() }
}

/**
 * Раскладка видимых узлов карты (свёрнутые ветви скрыты).
 * [display] — текст узла с украшениями (значок, статус задачи, признак связи).
 */
fun layoutMind(
    m: MindMap,
    measurer: TextMeasurer,
    density: Density,
    colors: MindColors,
    display: (MindNode) -> String,
): MindLayout {
    val root = m.root ?: return MindLayout.EMPTY
    val mt = Metrics(density)
    val pal = MindPalettes.of(m.style)
    val vertical = m.layout == 2
    val idx = MindOps.childIndex(m)

    // размеры поддеревьев (для счётчика скрытых узлов)
    val sizes = HashMap<String, Int>()
    fun size(id: String, guard: Int): Int {
        val s = 1 + if (guard > 300) 0 else (idx[id]?.sumOf { size(it.id, guard + 1) } ?: 0)
        sizes[id] = s
        return s
    }
    size(root.id, 0)

    val boxes = LinkedHashMap<String, MindBox>()
    val kids = HashMap<String, List<String>>()
    with(density) {
        fun measure(n: MindNode, depth: Int, branch: Color) {
            val color = when {
                depth == 0 -> pal.root
                n.color in pal.branches.indices -> pal.branches[n.color]
                else -> branch
            }
            val underline = depth >= 2 && !vertical
            val (fs, fw, maxW) = when (depth) {
                0 -> Triple(20.sp, FontWeight.Bold, 240.dp)
                1 -> Triple(16.sp, FontWeight.SemiBold, 220.dp)
                else -> Triple(14.sp, FontWeight.Normal, 200.dp)
            }
            val padH = when { depth == 0 -> 20.dp; depth == 1 -> 14.dp; underline -> 4.dp; else -> 10.dp }.toPx()
            val padV = when { depth == 0 -> 14.dp; depth == 1 -> 9.dp; underline -> 5.dp; else -> 7.dp }.toPx()
            val label = display(n).ifBlank { "Новая идея" }
            val tl = measurer.measure(
                AnnotatedString(label),
                style = TextStyle(fontSize = fs, fontWeight = fw, fontFamily = colors.font, lineHeight = fs * 1.25f),
                constraints = Constraints(maxWidth = maxW.roundToPx()),
            )
            val hidden = if (n.collapsed) (sizes[n.id] ?: 1) - 1 else 0
            boxes[n.id] = MindBox(n, depth, color, tl, tl.size.width + 2 * padH, tl.size.height + 2 * padV, padH, padV, hidden, underline)
            val ch = if (n.collapsed || depth > 200) emptyList() else idx[n.id].orEmpty()
            kids[n.id] = ch.map { it.id }
            ch.forEachIndexed { i, c -> measure(c, depth + 1, if (depth == 0) pal.branches[i % pal.branches.size] else color) }
        }
        measure(root, 0, pal.root)
    }

    val rootBox = boxes.getValue(root.id)
    fun gapFor(depth: Int) = if (depth <= 1) mt.vGap1 else mt.vGap

    if (!vertical) {
        val ext = HashMap<String, Float>()
        fun extent(id: String): Float = ext.getOrPut(id) {
            val b = boxes.getValue(id)
            val c = kids[id].orEmpty()
            val sum = c.sumOf { extent(it).toDouble() }.toFloat() + gapFor(b.depth + 1) * max(0, c.size - 1)
            max(b.h, sum)
        }
        fun place(id: String, anchor: Float, top: Float, side: Int) {
            val b = boxes.getValue(id)
            b.side = side
            val e = extent(id)
            b.x = if (side > 0) anchor else anchor - b.w
            b.y = top + (e - b.h) / 2
            val c = kids[id].orEmpty()
            if (c.isEmpty()) return
            val gap = gapFor(b.depth + 1)
            val sum = c.sumOf { extent(it).toDouble() }.toFloat() + gap * (c.size - 1)
            var cy = top + (e - sum) / 2
            val next = if (side > 0) b.right + mt.hGap else b.x - mt.hGap
            c.forEach { place(it, next, cy, side); cy += extent(it) + gap }
        }
        rootBox.x = -rootBox.w / 2; rootBox.y = -rootBox.h / 2
        val rk = kids[root.id].orEmpty()
        val right = ArrayList<String>(); val left = ArrayList<String>()
        if (m.layout == 1) right += rk else {
            val total = rk.sumOf { extent(it).toDouble() }.toFloat()
            var acc = 0f
            rk.forEach { if (right.isEmpty() || acc + extent(it) / 2 <= total / 2) { right += it; acc += extent(it) } else left += it }
        }
        fun block(list: List<String>, side: Int) {
            if (list.isEmpty()) return
            val sum = list.sumOf { extent(it).toDouble() }.toFloat() + mt.vGap1 * (list.size - 1)
            var top = -sum / 2
            val anchor = if (side > 0) rootBox.right + mt.hGapRoot else rootBox.x - mt.hGapRoot
            list.forEach { place(it, anchor, top, side); top += extent(it) + mt.vGap1 }
        }
        block(right, 1); block(left, -1)
    } else {
        val maxH = HashMap<Int, Float>()
        boxes.values.forEach { maxH[it.depth] = max(maxH[it.depth] ?: 0f, it.h) }
        val rowY = HashMap<Int, Float>()
        var yy = 0f
        (0..(maxH.keys.maxOrNull() ?: 0)).forEach { d -> rowY[d] = yy; yy += (maxH[d] ?: 0f) + mt.vRow }
        val ext = HashMap<String, Float>()
        fun extent(id: String): Float = ext.getOrPut(id) {
            val b = boxes.getValue(id)
            val c = kids[id].orEmpty()
            max(b.w, c.sumOf { extent(it).toDouble() }.toFloat() + mt.hGapV * max(0, c.size - 1))
        }
        fun place(id: String, left: Float) {
            val b = boxes.getValue(id)
            val e = extent(id)
            b.x = left + (e - b.w) / 2
            b.y = rowY.getValue(b.depth) + ((maxH[b.depth] ?: b.h) - b.h) / 2
            val c = kids[id].orEmpty()
            val sum = c.sumOf { extent(it).toDouble() }.toFloat() + mt.hGapV * max(0, c.size - 1)
            var cx = left + (e - sum) / 2
            c.forEach { place(it, cx); cx += extent(it) + mt.hGapV }
        }
        place(root.id, -extent(root.id) / 2)
        val dy = rootBox.cy
        boxes.values.forEach { it.y -= dy }
    }

    var l = Float.MAX_VALUE; var t = Float.MAX_VALUE; var r = -Float.MAX_VALUE; var b = -Float.MAX_VALUE
    boxes.values.forEach { l = min(l, it.x); t = min(t, it.y); r = max(r, it.right); b = max(b, it.bottom) }
    val pad = mt.badgeGap + mt.badgeR * 2
    return MindLayout(boxes.values.toList(), boxes, Rect(l - pad, t - pad, r + pad, b + pad), vertical, pal)
}

// ---------------- Геометрия ветвей и значков ----------------

private fun anchorOut(p: MindBox, side: Int, vertical: Boolean): Offset = when {
    vertical -> Offset(p.cx, p.bottom)
    p.underline -> Offset(if (side > 0) p.right else p.x, p.bottom)
    p.depth == 0 -> Offset(p.cx + (if (side > 0) p.w / 2 else -p.w / 2) * 0.85f, p.cy)
    else -> Offset(if (side > 0) p.right else p.x, p.cy)
}

private fun anchorIn(b: MindBox, vertical: Boolean): Offset = when {
    vertical -> Offset(b.cx, b.y)
    b.underline -> Offset(if (b.side > 0) b.x else b.right, b.bottom)
    else -> Offset(if (b.side > 0) b.x else b.right, b.cy)
}

/** Центр кружка-счётчика у свёрнутого узла. */
fun badgeCenter(b: MindBox, lay: MindLayout, density: Density): Offset {
    val gap = with(density) { 14.dp.toPx() }
    return when {
        lay.vertical -> Offset(b.cx, b.bottom + gap)
        b.depth == 0 -> Offset(b.right + gap, b.cy)
        else -> { val a = anchorOut(b, if (b.side == 0) 1 else b.side, false); Offset(a.x + (if (b.side < 0) -gap else gap), a.y) }
    }
}

fun hitNode(lay: MindLayout, p: Offset, density: Density): MindBox? {
    val pad = with(density) { 6.dp.toPx() }
    return lay.boxes.lastOrNull { it.rect.inflate(pad).contains(p) }
}

fun hitBadge(lay: MindLayout, p: Offset, density: Density): MindBox? {
    val r = with(density) { 16.dp.toPx() }
    return lay.boxes.firstOrNull { it.hidden > 0 && (badgeCenter(it, lay, density) - p).getDistance() <= r }
}

// ---------------- Отрисовка ----------------

fun DrawScope.drawMind(
    lay: MindLayout,
    colors: MindColors,
    measurer: TextMeasurer,
    selected: String? = null,
    dropTarget: String? = null,
    dragging: String? = null,
) {
    val corner = CornerRadius(4.dp.toPx())
    val shadow = Color.Black.copy(alpha = if (colors.background.luminance() < 0.5f) 0.35f else 0.12f)
    // ветви
    lay.boxes.forEach { b ->
        val p = lay.byId[b.node.parentId] ?: return@forEach
        val s = anchorOut(p, b.side, lay.vertical)
        val e = anchorIn(b, lay.vertical)
        val path = Path().apply {
            moveTo(s.x, s.y)
            if (lay.vertical) {
                val my = (s.y + e.y) / 2
                cubicTo(s.x, my, e.x, my, e.x, e.y)
            } else {
                val mx = (s.x + e.x) / 2
                cubicTo(mx, s.y, mx, e.y, e.x, e.y)
            }
        }
        val w = when (b.depth) { 1 -> 4.5.dp; 2 -> 2.5.dp; else -> 1.8.dp }.toPx()
        val alpha = if (b.node.id == dragging) 0.3f else 1f
        drawPath(path, b.color.copy(alpha = alpha), style = Stroke(width = w, cap = StrokeCap.Round))
    }
    // узлы
    lay.boxes.forEach { b ->
        val ghost = b.node.id == dragging
        val a = if (ghost) 0.35f else 1f
        val tl = Offset(b.x, b.y)
        val sz = Size(b.w, b.h)
        if (b.node.id == dropTarget) {
            val r = b.rect.inflate(6.dp.toPx())
            drawRoundRect(colors.selection.copy(alpha = 0.16f), r.topLeft, r.size, corner)
            drawRoundRect(colors.selection, r.topLeft, r.size, corner, style = Stroke(2.dp.toPx()))
        }
        val textColor: Color
        when {
            b.depth <= 1 -> {
                drawRoundRect(shadow.copy(alpha = shadow.alpha * a), tl + Offset(0f, 2.dp.toPx()), sz, corner)
                drawRoundRect(b.color.copy(alpha = a), tl, sz, corner)
                if (b.depth == 0) drawRoundRect(Color.White.copy(alpha = 0.22f * a), tl, sz, corner, style = Stroke(1.dp.toPx()))
                textColor = contrastOn(b.color)
            }
            b.underline -> {
                drawLine(b.color.copy(alpha = a), Offset(b.x, b.bottom), Offset(b.right, b.bottom), 2.5.dp.toPx(), StrokeCap.Round)
                textColor = colors.text
            }
            else -> {
                drawRoundRect(colors.surface.copy(alpha = a), tl, sz, corner)
                drawRoundRect(b.color.copy(alpha = a), tl, sz, corner, style = Stroke(1.5.dp.toPx()))
                textColor = colors.text
            }
        }
        val blank = b.node.text.isBlank() && b.node.icon.isBlank()
        drawText(b.text, color = textColor.copy(alpha = (if (blank) 0.5f else 1f) * a), topLeft = Offset(b.x + b.padH, b.y + b.padV))
        if (b.hidden > 0) {
            val c = badgeCenter(b, lay, this)
            val r = 10.dp.toPx()
            val from = when {
                lay.vertical -> Offset(b.cx, b.bottom)
                b.depth == 0 -> Offset(b.right, b.cy)
                else -> anchorOut(b, if (b.side == 0) 1 else b.side, false)
            }
            drawLine(b.color.copy(alpha = a), from, c, 1.8.dp.toPx())
            drawCircle(b.color.copy(alpha = a), r, c)
            val label = if (b.hidden > 99) "99+" else b.hidden.toString()
            val t = measurer.measure(AnnotatedString(label), TextStyle(fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = colors.font))
            drawText(t, color = contrastOn(b.color), topLeft = c - Offset(t.size.width / 2f, t.size.height / 2f))
        }
        if (b.node.id == selected) {
            val r = b.rect.inflate(5.dp.toPx())
            drawRoundRect(colors.selection, r.topLeft, r.size, CornerRadius(4.dp.toPx()),
                style = Stroke(2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(8.dp.toPx(), 5.dp.toPx()))))
        }
    }
}

/** Точечная сетка фона (в мировых координатах, видимая область). */
private fun DrawScope.drawGrid(st: MindViewState, color: Color) {
    var step = 28.dp.toPx() * st.scale
    while (step < 14.dp.toPx()) step *= 2
    val ox = ((st.offset.x % step) + step) % step
    val oy = ((st.offset.y % step) + step) % step
    val pts = ArrayList<Offset>()
    var x = ox
    while (x < size.width) {
        var y = oy
        while (y < size.height) { pts += Offset(x, y); y += step }
        x += step
    }
    drawPoints(pts, PointMode.Points, color, strokeWidth = 2.dp.toPx(), cap = StrokeCap.Round)
}

/** Карта целиком в растровое изображение (для экспорта PNG). */
fun renderMindBitmap(lay: MindLayout, colors: MindColors, measurer: TextMeasurer, density: Density, maxSide: Int = 4096): ImageBitmap {
    val bw = lay.bounds.width.coerceAtLeast(1f)
    val bh = lay.bounds.height.coerceAtLeast(1f)
    val pad = with(density) { 24.dp.toPx() }
    // масштаб 1.5 для чёткости, но не больше maxSide и ~24 Мпикс
    var k = 1.5f
    k = min(k, maxSide / (bw + 2 * pad))
    k = min(k, maxSide / (bh + 2 * pad))
    val area = (bw + 2 * pad) * (bh + 2 * pad) * k * k
    if (area > 24_000_000f) k *= kotlin.math.sqrt(24_000_000f / area)
    val w = ((bw + 2 * pad) * k).roundToInt().coerceAtLeast(1)
    val h = ((bh + 2 * pad) * k).roundToInt().coerceAtLeast(1)
    val img = ImageBitmap(w, h)
    val canvas = androidx.compose.ui.graphics.Canvas(img)
    CanvasDrawScope().draw(density, LayoutDirection.Ltr, canvas, Size(w.toFloat(), h.toFloat())) {
        drawRect(colors.background)
        withTransform({
            scale(k, k, Offset.Zero)
            translate(pad - lay.bounds.left, pad - lay.bounds.top)
        }) { drawMind(lay, colors, measurer) }
    }
    return img
}

// ---------------- Холст с жестами ----------------

class MindViewState {
    var scale by mutableFloatStateOf(1f)
    var offset by mutableStateOf(Offset.Zero)
    var size by mutableStateOf(IntSize.Zero)
    var dragId by mutableStateOf<String?>(null)
    var dragPos by mutableStateOf(Offset.Zero)
    var dropId by mutableStateOf<String?>(null)
    var fitted = false

    fun toWorld(p: Offset) = (p - offset) / scale
    fun toScreen(p: Offset) = p * scale + offset

    fun zoomAt(c: Offset, z: Float) {
        val ns = (scale * z).coerceIn(0.15f, 4f)
        offset = c - (c - offset) * (ns / scale)
        scale = ns
    }

    fun zoomCenter(z: Float) = zoomAt(Offset(size.width / 2f, size.height / 2f), z)

    fun fit(bounds: Rect) {
        if (size.width == 0 || size.height == 0 || bounds.width <= 0f) return
        val s = min(size.width / bounds.width, size.height / bounds.height).coerceIn(0.15f, 1.4f)
        scale = s
        offset = Offset(size.width / 2f, size.height / 2f) - bounds.center * s
    }

    fun centerOn(p: Offset) { offset = Offset(size.width / 2f, size.height / 2f) - p * scale }

    /** Показать точку, если она за краем экрана. */
    fun reveal(r: Rect, margin: Float) {
        val tl = toScreen(r.topLeft); val br = toScreen(r.bottomRight)
        var dx = 0f; var dy = 0f
        if (tl.x < margin) dx = margin - tl.x else if (br.x > size.width - margin) dx = size.width - margin - br.x
        if (tl.y < margin) dy = margin - tl.y else if (br.y > size.height - margin) dy = size.height - margin - br.y
        if (dx != 0f || dy != 0f) offset += Offset(dx, dy)
    }
}

@Composable
fun MindCanvas(
    lay: MindLayout,
    st: MindViewState,
    colors: MindColors,
    measurer: TextMeasurer,
    selected: String?,
    modifier: Modifier = Modifier,
    onTap: (String?) -> Unit,
    onDoubleTap: (String) -> Unit,
    onToggle: (String) -> Unit,
    onMove: (String, String) -> Unit,
) {
    val haptic = LocalHapticFeedback.current
    val curLay by rememberUpdatedState(lay)
    val tap by rememberUpdatedState(onTap)
    val dbl by rememberUpdatedState(onDoubleTap)
    val toggle by rememberUpdatedState(onToggle)
    val move by rememberUpdatedState(onMove)
    LaunchedEffect(lay, st.size) {
        if (!st.fitted && st.size.width > 0 && lay.boxes.isNotEmpty()) {
            st.fit(lay.bounds)
            // слишком мелко — показываем корень в читаемом масштабе
            // при открытии видна вся карта; только очень большая карта открывается на корне в читаемом масштабе
            if (st.scale < 0.45f) { st.scale = 0.6f; st.centerOn(lay.boxes.first().rect.center) }
            st.fitted = true
        }
    }
    Canvas(
        modifier
            .onSizeChanged { st.size = it }
            .pointerInput(Unit) {
                var lastTapAt = 0L
                var lastTapId: String? = null
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val downPos = down.position
                    val slop = viewConfiguration.touchSlop
                    val lpTimeout = viewConfiguration.longPressTimeoutMillis
                    var moved = false
                    var dragging: String? = null
                    var multi = false
                    while (true) {
                        val remaining = lpTimeout - (android.os.SystemClock.uptimeMillis() - down.uptimeMillis)
                        val ev = if (!moved && !multi && dragging == null && remaining > 0) withTimeoutOrNull(remaining) { awaitPointerEvent() } else awaitPointerEvent()
                        if (ev == null) {
                            // долгое нажатие: перетаскивание узла на другой узел
                            val w = st.toWorld(downPos)
                            val hit = hitNode(curLay, w, this)
                            if (hit != null && hit.depth > 0) {
                                dragging = hit.node.id
                                st.dragId = dragging; st.dragPos = downPos; st.dropId = null
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            } else moved = true // долгое нажатие на пустом месте — просто панорама
                            continue
                        }
                        val pressed = ev.changes.filter { it.pressed }
                        if (pressed.isEmpty()) {
                            val up = ev.changes.firstOrNull()?.position ?: downPos
                            val dragged = dragging
                            if (dragged != null) {
                                val target = st.dropId
                                st.dragId = null; st.dropId = null
                                if (target != null) move(dragged, target)
                            } else if (!moved && !multi) {
                                val w = st.toWorld(up)
                                val badge = hitBadge(curLay, w, this)
                                if (badge != null) toggle(badge.node.id)
                                else {
                                    val hit = hitNode(curLay, w, this)?.node?.id
                                    val t = android.os.SystemClock.uptimeMillis()
                                    if (hit != null && hit == lastTapId && t - lastTapAt < 350) { dbl(hit); lastTapAt = 0L }
                                    else { tap(hit); lastTapAt = t; lastTapId = hit }
                                }
                            }
                            break
                        }
                        if (pressed.size >= 2 && dragging == null) {
                            multi = true; moved = true
                            val z = ev.calculateZoom(); val pan = ev.calculatePan(); val c = ev.calculateCentroid(useCurrent = true)
                            if (c != Offset.Unspecified) st.zoomAt(c, z)
                            st.offset += pan
                            ev.changes.forEach { it.consume() }
                            continue
                        }
                        val ch = ev.changes.firstOrNull { it.id == down.id && it.pressed } ?: pressed.first()
                        val dragged = dragging
                        if (dragged != null) {
                            st.dragPos = ch.position
                            val w = st.toWorld(ch.position)
                            val target = hitNode(curLay, w, this)?.node?.id
                            st.dropId = target?.takeIf { it != dragged && it !in MindOps.descendantsOf(curLay, dragged) }
                            ch.consume()
                            continue
                        }
                        if (!moved && (ch.position - downPos).getDistance() > slop) moved = true
                        if (moved && !multi) { st.offset += ch.position - ch.previousPosition; ch.consume() }
                    }
                }
            }
    ) {
        drawRect(colors.background)
        drawGrid(st, colors.grid)
        withTransform({
            translate(st.offset.x, st.offset.y)
            scale(st.scale, st.scale, Offset.Zero)
        }) {
            drawMind(curLay, colors, measurer, selected, st.dropId, st.dragId)
        }
        // «призрак» перетаскиваемого узла под пальцем
        st.dragId?.let { id ->
            val b = curLay.byId[id] ?: return@let
            val s = st.scale
            val lift = 24.dp.toPx()
            withTransform({
                translate(st.dragPos.x - b.w * s / 2, st.dragPos.y - b.h * s - lift)
                scale(s, s, Offset.Zero)
            }) {
                drawRoundRect(b.color.copy(alpha = 0.85f), Offset.Zero, Size(b.w, b.h), CornerRadius(4.dp.toPx()))
                drawText(b.text, color = contrastOn(b.color), topLeft = Offset(b.padH, b.padV))
            }
        }
    }
}

/** Потомки узла среди видимых (для запрета переноса узла в собственную ветвь). */
fun MindOps.descendantsOf(lay: MindLayout, id: String): Set<String> {
    val byParent = lay.boxes.groupBy { it.node.parentId }
    val res = HashSet<String>()
    val stack = ArrayDeque<String>().apply { add(id) }
    while (stack.isNotEmpty()) { val c = stack.removeLast(); byParent[c]?.forEach { if (res.add(it.node.id)) stack.add(it.node.id) } }
    return res
}
