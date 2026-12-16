package io.github.reslex.pim.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.Repo
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/**
 * Режим выбора в списках: долгое нажатие на запись включает режим и отмечает её, дальше обычное нажатие
 * отмечает/снимает отметку. «Выбрать все» отмечает все записи, видимые с текущим поиском и фильтрами.
 * Удаление — в корзину, с подтверждением и кнопкой «Отменить».
 */
@Stable
class Selection {
    var mode by mutableStateOf(false)
        private set
    var refs by mutableStateOf<Set<String>>(emptySet())
        private set

    val count get() = refs.size
    fun isSelected(ref: String) = mode && ref in refs
    fun start(ref: String) { mode = true; refs = refs + ref }
    /** Снятие последней отметки выходит из режима выбора. */
    fun toggle(ref: String) {
        refs = if (ref in refs) refs - ref else refs + ref
        if (refs.isEmpty()) mode = false
    }
    fun setAll(all: Collection<String>) { mode = true; refs = all.toSet() }
    fun clear() { mode = false; refs = emptySet() }
    /** Убрать отметки с записей, которых больше нет в списке (удалены, отфильтрованы). */
    fun retain(visible: Set<String>) { if (refs.any { it !in visible }) refs = refs.filterTo(LinkedHashSet()) { it in visible } }
}

@Composable
fun rememberSelection(): Selection = remember { Selection() }

/** Выбор, действующий на текущем экране (его задаёт [ModuleScaffold]); null — режим выбора не поддерживается. */
val LocalSelection = staticCompositionLocalOf<Selection?> { null }

/**
 * Замена `clickable { open() }` для строки списка: нажатие открывает запись (или переключает отметку в режиме выбора),
 * долгое нажатие включает режим выбора. Выбранная строка подсвечивается и отмечается полосой слева.
 */
@OptIn(ExperimentalFoundationApi::class)
fun Modifier.selectableItem(ref: String, onOpen: () -> Unit): Modifier = composed {
    val sel = LocalSelection.current
    if (sel == null) return@composed this.combinedClickable(onClick = onOpen)
    val haptic = LocalHapticFeedback.current
    val selected = sel.isSelected(ref)
    val tint = MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
    val bar = MaterialTheme.colorScheme.primary
    this
        .combinedClickable(
            onClick = { if (sel.mode) sel.toggle(ref) else onOpen() },
            onLongClick = {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                if (sel.mode) sel.toggle(ref) else sel.start(ref)
            },
            onLongClickLabel = "Выбрать",
        )
        .drawWithContent {
            drawContent()
            if (selected) {
                drawRect(tint)
                drawRect(bar, size = Size(4.dp.toPx(), size.height))
            }
        }
}

/** Ведущий значок строки: в режиме выбора — флажок вместо аватара/иконки. */
@Composable
fun SelectionLeading(ref: String, normal: @Composable () -> Unit) {
    val sel = LocalSelection.current
    if (sel != null && sel.mode) {
        Icon(
            if (sel.isSelected(ref)) Icons.Filled.CheckCircle else Icons.Filled.RadioButtonUnchecked,
            if (sel.isSelected(ref)) "Выбрано" else "Не выбрано",
            tint = if (sel.isSelected(ref)) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline,
            modifier = Modifier.size(28.dp),
        )
    } else normal()
}

/** Действия по умолчанию: удалить выбранное в корзину (с подтверждением и отменой). */
@Composable
fun RowScope.DeleteSelectedAction(sel: Selection, snackbar: SnackbarHostState, scope: CoroutineScope, noun: (Int) -> String = ::recordsWord) {
    // scope — экрана, а не этой кнопки: после удаления режим выбора закрывается, а «Отменить» должно остаться
    var confirm by remember { mutableStateOf(false) }
    IconButton(onClick = { confirm = true }, enabled = sel.count > 0) { Icon(Icons.Filled.Delete, "Удалить выбранное") }
    if (confirm) {
        val n = sel.count
        ConfirmDialog(
            "Удалить ${n} ${noun(n)}?",
            "Выбранные записи (а также их подзадачи и вложенные заметки) будут перемещены в корзину. Их можно восстановить.",
            "Удалить",
            onConfirm = {
                val done = Repo.deleteMany(sel.refs)
                sel.clear()
                scope.launchUndo(snackbar, "В корзину: ${done.size} ${noun(done.size)}") { Repo.restoreMany(done) }
            },
            onDismiss = { confirm = false },
        )
    }
}

fun recordsWord(n: Int): String {
    val m10 = n % 10; val m100 = n % 100
    return when {
        m10 == 1 && m100 != 11 -> "запись"
        m10 in 2..4 && m100 !in 12..14 -> "записи"
        else -> "записей"
    }
}

/** Сообщение внизу экрана с кнопкой «Отменить». */
fun CoroutineScope.launchUndo(snackbar: SnackbarHostState, text: String, undo: () -> Unit) {
    launch {
        snackbar.currentSnackbarData?.dismiss()
        // 15 секунд (стандартные 10 — мало, чтобы заметить и передумать); закрыть можно и крестиком
        val hide = launch { kotlinx.coroutines.delay(15_000); snackbar.currentSnackbarData?.dismiss() }
        val r = snackbar.showSnackbar(text, actionLabel = "Отменить", withDismissAction = true, duration = SnackbarDuration.Indefinite)
        hide.cancel()
        if (r == SnackbarResult.ActionPerformed) undo()
    }
}

/**
 * Верхняя панель режима выбора: «закрыть», счётчик, «выбрать все / снять выбор» и действия экрана.
 * Системная «Назад» выходит из режима выбора.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SelectionTopBar(sel: Selection, visible: () -> List<String>, actions: @Composable RowScope.() -> Unit) {
    BackHandler(enabled = sel.mode) { sel.clear() }
    // поле поиска теряет фокус: клавиатура не закрывает список и не всплывает снова после диалога подтверждения
    val focus = LocalFocusManager.current
    LaunchedEffect(Unit) { focus.clearFocus() }
    val all = visible()
    // отмечены только видимые записи: после смены поиска/фильтра скрытые отметки снимаются
    LaunchedEffect(all) { sel.retain(all.toHashSet()) }
    val allSelected = all.isNotEmpty() && sel.refs.containsAll(all)
    TopAppBar(
        navigationIcon = { IconButton(onClick = { sel.clear() }) { Icon(Icons.Filled.Close, "Выйти из режима выбора") } },
        title = { Text("Выбрано: ${sel.count} из ${all.size}", maxLines = 1) },
        actions = {
            IconButton(onClick = { if (allSelected) sel.setAll(emptyList()) else sel.setAll(all) }) {
                Icon(if (allSelected) Icons.Filled.Deselect else Icons.Filled.SelectAll, if (allSelected) "Снять выбор" else "Выбрать все")
            }
            actions()
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.secondaryContainer,
            titleContentColor = MaterialTheme.colorScheme.onSecondaryContainer,
            navigationIconContentColor = MaterialTheme.colorScheme.onSecondaryContainer,
            actionIconContentColor = MaterialTheme.colorScheme.onSecondaryContainer,
        ),
    )
}
