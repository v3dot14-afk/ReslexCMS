@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)

package io.github.reslex.pim.ui.screens

import android.appwidget.AppWidgetProvider
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.R
import io.github.reslex.pim.data.Prefs
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.ButtonShape
import io.github.reslex.pim.widget.AgendaWidget
import io.github.reslex.pim.widget.MindMapWidget
import io.github.reslex.pim.widget.QuickWidget
import io.github.reslex.pim.widget.StickyNotesWidget
import io.github.reslex.pim.widget.TasksWidget
import io.github.reslex.pim.widget.Widgets as W

private data class WidgetInfo(val cls: Class<out AppWidgetProvider>, val title: String, val desc: String, val size: String, val preview: Int)

private val widgetInfos = listOf(
    WidgetInfo(AgendaWidget::class.java, "Сегодня", "События на 7 дней и задачи на сегодня. Флажок отмечает задачу выполненной прямо на рабочем столе.", "4 × 3", R.drawable.widget_preview_agenda),
    WidgetInfo(TasksWidget::class.java, "Задачи", "Открытые задачи: сначала просроченные и на сегодня, затем по сроку и приоритету.", "3 × 3", R.drawable.widget_preview_tasks),
    WidgetInfo(MindMapWidget::class.java, "Карта мыслей", "Живое изображение карты. Стрелки листают карты, нажатие открывает редактор.", "4 × 3", R.drawable.widget_preview_mindmap),
    WidgetInfo(StickyNotesWidget::class.java, "Стикеры", "Закреплённые заметки — как стикеры на мониторе.", "3 × 2", R.drawable.widget_preview_sticky),
    WidgetInfo(QuickWidget::class.java, "Быстрые действия", "Новая заметка, задача, событие, карта или поиск одним нажатием.", "4 × 1", R.drawable.widget_preview_quick),
)

/** Галерея виджетов: оформление, приватность и добавление на рабочий стол. */
@Composable
fun WidgetsScreen() {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val encrypted by Repo.encrypted.collectAsState()
    var theme by remember { mutableIntStateOf(Prefs.widgetTheme) }
    var showEnc by remember { mutableStateOf(Prefs.widgetsShowEncrypted) }
    var alpha by remember { mutableIntStateOf(Prefs.widgetAlpha) }
    var tick by remember { mutableIntStateOf(0) }
    // счётчики «На рабочем столе» обновляются при возврате на экран (после диалога лаунчера или с рабочего стола)
    @Suppress("DEPRECATION") val lifecycle = androidx.compose.ui.platform.LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle) {
        val obs = androidx.lifecycle.LifecycleEventObserver { _, e -> if (e == androidx.lifecycle.Lifecycle.Event.ON_RESUME) tick++ }
        lifecycle.addObserver(obs)
        onDispose { lifecycle.removeObserver(obs) }
    }

    EditorScaffold("Виджеты", onBack = { nav.back() }) {
        Text(
            "Виджеты показывают данные текущей базы и обновляются сразу после изменений. " +
                "Добавить виджет можно кнопкой ниже или вручную: долгое нажатие на рабочем столе → «Виджеты» → Reslex.",
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        SectionTitle("Оформление")
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            W.themeNames.forEachIndexed { i, n ->
                FilterChip(theme == i, { theme = i; Prefs.widgetTheme = i; W.updateAll(ctx) }, label = { Text(n) }, shape = ButtonShape)
            }
        }
        // прозрачность фона: сплошной … полностью прозрачный (видны обои)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Непрозрачность фона", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
            Text("$alpha %", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
        }
        Slider(
            value = alpha.toFloat(), onValueChange = { alpha = (it / 5).toInt() * 5 },
            onValueChangeFinished = { Prefs.widgetAlpha = alpha; W.updateAll(ctx) },
            valueRange = 0f..100f, steps = 19, modifier = Modifier.fillMaxWidth(),
        )
        val sysDark = androidx.compose.foundation.isSystemInDarkTheme()
        val bgCol = when (theme) {
            1 -> androidx.compose.ui.graphics.Color.White
            2 -> androidx.compose.ui.graphics.Color(0xFF1F1D22)
            3 -> androidx.compose.ui.graphics.Color(0xFFC21020)
            else -> if (sysDark) androidx.compose.ui.graphics.Color(0xFF1F1D22) else androidx.compose.ui.graphics.Color.White
        }
        val fgCol = if (theme == 3 || theme == 2 || (theme == 0 && sysDark)) androidx.compose.ui.graphics.Color.White else androidx.compose.ui.graphics.Color(0xFF1C1B1F)
        Box(
            Modifier.fillMaxWidth().height(64.dp).clip(RoundedCornerShape(4.dp)).background(
                androidx.compose.ui.graphics.Brush.linearGradient(listOf(androidx.compose.ui.graphics.Color(0xFF3A6073), androidx.compose.ui.graphics.Color(0xFF16222A), androidx.compose.ui.graphics.Color(0xFF7A9E7E))),
            ).padding(10.dp),
        ) {
            Box(Modifier.fillMaxSize().clip(RoundedCornerShape(4.dp)).background(bgCol.copy(alpha = alpha / 100f)).padding(horizontal = 10.dp), contentAlignment = Alignment.CenterStart) {
                Text("Пример виджета на обоях", color = fgCol, fontWeight = FontWeight.SemiBold)
            }
        }
        if (alpha < 40) Text(
            "При низкой непрозрачности текст может плохо читаться на светлых обоях — выберите тёмное или светлое оформление под свои обои.",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        SectionTitle("Приватность")
        SwitchRow(
            "Показывать данные зашифрованной базы", showEnc,
            { showEnc = it; Prefs.widgetsShowEncrypted = it; W.updateAll(ctx) },
            sub = "По умолчанию содержимое зашифрованной базы в виджетах скрыто. Заблокированная база не показывается никогда." +
                if (encrypted) "" else " Текущая база не зашифрована.",
        )
        SectionTitle("Доступные виджеты")
        key(tick) {
            widgetInfos.forEach { w ->
                val placed = W.count(ctx, w.cls)
                OutlinedCard(shape = RoundedCornerShape(4.dp), modifier = Modifier.fillMaxWidth()) {
                    Box(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant).padding(12.dp), contentAlignment = Alignment.Center) {
                        Image(
                            painterResource(w.preview), w.title,
                            Modifier.fillMaxWidth().heightIn(max = 200.dp).clip(RoundedCornerShape(4.dp)),
                            contentScale = ContentScale.Fit,
                        )
                    }
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(w.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                            Text(w.size, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text(w.desc, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(if (placed > 0) "На рабочем столе: $placed" else "Не добавлен", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f),
                                color = if (placed > 0) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant)
                            FilledTonalButton(shape = ButtonShape, onClick = {
                                if (!W.requestPin(ctx, w.cls)) toast(ctx, "Лаунчер не поддерживает добавление из приложения. Долгое нажатие на рабочем столе → «Виджеты» → Reslex.")
                                tick++
                            }) { Icon(Icons.Filled.Add, null); Spacer(Modifier.width(4.dp)); Text("На рабочий стол") }
                        }
                    }
                }
            }
        }
        OutlinedButton(shape = ButtonShape, onClick = { W.updateAll(ctx); tick++; toast(ctx, "Виджеты обновлены") }, modifier = Modifier.fillMaxWidth()) {
            Icon(Icons.Filled.Refresh, null); Spacer(Modifier.width(8.dp)); Text("Обновить виджеты")
        }
    }
}
