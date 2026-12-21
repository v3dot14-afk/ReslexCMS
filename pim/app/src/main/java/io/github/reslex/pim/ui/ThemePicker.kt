package io.github.reslex.pim.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.ui.theme.ReslexTheme
import io.github.reslex.pim.ui.theme.ReslexThemes
import io.github.reslex.pim.ui.theme.SharpShapes

/** Выбор темы: миниатюры с цветами каждой темы. */
@Composable
fun ThemePicker(selected: Int, onSelect: (Int) -> Unit) {
    val cur = ReslexThemes.firstOrNull { it.id == selected } ?: ReslexThemes[0]
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("Тема оформления", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ReslexThemes.forEach { t -> ThemeTile(t, t.id == selected) { onSelect(t.id) } }
        }
        Text(cur.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun ThemeTile(t: ReslexTheme, selected: Boolean, onClick: () -> Unit) {
    val c = t.scheme
    val outline = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
    Column(Modifier.width(92.dp).clip(SharpShapes.medium).clickable(onClick = onClick), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.size(92.dp, 120.dp).clip(SharpShapes.medium)
                .border(if (selected) 2.dp else 1.dp, outline, SharpShapes.medium)
                .background(if (t.id == 0) Color.Transparent else c.background),
        ) {
            if (t.id == 0) {
                // «как в системе» — половина светлой, половина тёмной
                Row {
                    MiniScreen(ReslexThemes[1], Modifier.width(46.dp))
                    MiniScreen(ReslexThemes[2], Modifier.width(46.dp))
                }
            } else MiniScreen(t, Modifier.fillMaxWidth())
            if (selected) Box(
                Modifier.align(Alignment.TopEnd).padding(4.dp).size(20.dp).clip(SharpShapes.small).background(MaterialTheme.colorScheme.primary),
                contentAlignment = Alignment.Center,
            ) { Icon(Icons.Filled.Check, null, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onPrimary) }
        }
        Text(t.name, style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(top = 4.dp, bottom = 2.dp))
    }
}

@Composable
private fun MiniScreen(t: ReslexTheme, modifier: Modifier) {
    val c = t.scheme
    Column(modifier.background(c.background)) {
        Box(Modifier.fillMaxWidth().height(22.dp).background(if (t.brandBar) c.primary else c.background)) {
            Box(Modifier.padding(start = 6.dp, top = 8.dp).size(28.dp, 5.dp).background(if (t.brandBar) c.onPrimary else c.onBackground))
        }
        Column(Modifier.padding(6.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            repeat(3) { i ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(8.dp).background(if (i == 0) c.primary else c.outlineVariant, RectangleShape))
                    Spacer(Modifier.width(4.dp))
                    Box(Modifier.height(4.dp).fillMaxWidth(if (i == 1) 0.6f else 0.85f).background(c.onSurfaceVariant.copy(alpha = 0.6f)))
                }
            }
            Box(Modifier.fillMaxWidth().height(14.dp).background(c.surfaceContainerHigh))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                Box(Modifier.size(18.dp).clip(SharpShapes.medium).background(c.primary))
            }
        }
    }
}
