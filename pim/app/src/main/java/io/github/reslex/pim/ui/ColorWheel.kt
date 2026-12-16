package io.github.reslex.pim.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.drag
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.ui.theme.SharpShapes
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/** Цвет → HSV (оттенок 0..360, насыщенность и яркость 0..1). */
fun Color.toHsv(): FloatArray = FloatArray(3).also { android.graphics.Color.colorToHSV(toArgb(), it) }

fun Color.toHex(): String = String.format("#%06X", toArgb() and 0xFFFFFF)

fun parseHexColor(s: String): Color? {
    val h = s.trim().removePrefix("#")
    val full = when (h.length) {
        3 -> h.map { "$it$it" }.joinToString("")
        6 -> h
        else -> return null
    }
    return full.toLongOrNull(16)?.let { Color(0xFF000000 or it) }
}

/**
 * Выбор произвольного цвета: цветовой круг (оттенок по углу, насыщенность по радиусу),
 * ползунок яркости и поле HEX. [onChange] вызывается при каждом изменении.
 */
@Composable
fun HsvColorPicker(initial: Color, onChange: (Color) -> Unit, modifier: Modifier = Modifier) {
    val start = remember { initial.toHsv() }
    var hue by remember { mutableFloatStateOf(start[0]) }
    var sat by remember { mutableFloatStateOf(start[1]) }
    var value by remember { mutableFloatStateOf(start[2].coerceAtLeast(0.15f)) }
    var hex by remember { mutableStateOf(initial.toHex()) }
    val cb by rememberUpdatedState(onChange)
    fun emit(updateHex: Boolean = true) {
        val c = Color.hsv(hue.coerceIn(0f, 359.99f), sat.coerceIn(0f, 1f), value.coerceIn(0f, 1f))
        if (updateHex) hex = c.toHex()
        cb(c)
    }
    val current = Color.hsv(hue.coerceIn(0f, 359.99f), sat.coerceIn(0f, 1f), value.coerceIn(0f, 1f))
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Canvas(
            Modifier.size(200.dp).pointerInput(Unit) {
                fun pick(p: Offset) {
                    val r = min(size.width, size.height) / 2f
                    val dx = p.x - size.width / 2f; val dy = p.y - size.height / 2f
                    hue = ((Math.toDegrees(atan2(dy, dx).toDouble()) + 360.0) % 360.0).toFloat()
                    sat = (hypot(dx, dy) / r).coerceIn(0f, 1f)
                    emit()
                }
                awaitEachGesture {
                    val down = awaitFirstDown()
                    pick(down.position); down.consume()
                    drag(down.id) { ch -> pick(ch.position); ch.consume() }
                }
            },
        ) {
            val r = min(size.width, size.height) / 2f
            val c = Offset(size.width / 2f, size.height / 2f)
            val hues = listOf(Color.Red, Color.Yellow, Color.Green, Color.Cyan, Color.Blue, Color.Magenta, Color.Red)
            drawCircle(Brush.sweepGradient(hues, c), r, c)
            drawCircle(Brush.radialGradient(listOf(Color.White, Color.White.copy(alpha = 0f)), c, r), r, c)
            if (value < 1f) drawCircle(Color.Black.copy(alpha = 1f - value), r, c)
            val a = Math.toRadians(hue.toDouble())
            val p = Offset(c.x + (cos(a) * sat * r).toFloat(), c.y + (sin(a) * sat * r).toFloat())
            drawCircle(current, 9.dp.toPx(), p)
            drawCircle(Color.White, 10.dp.toPx(), p, style = Stroke(3.dp.toPx()))
            drawCircle(Color.Black.copy(alpha = 0.5f), 11.5.dp.toPx(), p, style = Stroke(1.dp.toPx()))
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Яркость", style = MaterialTheme.typography.labelMedium)
            Slider(value, { value = it; emit() }, valueRange = 0.15f..1f, modifier = Modifier.weight(1f))
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Surface(color = current, shape = SharpShapes.medium, modifier = Modifier.size(40.dp).border(1.dp, MaterialTheme.colorScheme.outline, SharpShapes.medium)) {}
            OutlinedTextField(
                hex, { t ->
                    hex = t.take(7)
                    parseHexColor(t)?.let { col -> val v = col.toHsv(); hue = v[0]; sat = v[1]; value = v[2].coerceAtLeast(0.15f); emit(updateHex = false) }
                },
                label = { Text("HEX") }, singleLine = true, isError = parseHexColor(hex) == null, modifier = Modifier.weight(1f),
            )
        }
    }
}
