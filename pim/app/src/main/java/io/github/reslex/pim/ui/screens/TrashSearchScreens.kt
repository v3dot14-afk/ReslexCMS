@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package io.github.reslex.pim.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.ButtonShape

@Composable
fun TrashScreen() {
    val db by Repo.db.collectAsState()
    var type by remember { mutableStateOf<ItemType?>(null) }
    var period by remember { mutableIntStateOf(0) }
    var confirmEmpty by remember { mutableStateOf(false) }
    val periods = listOf("За всё время" to Long.MAX_VALUE, "Сегодня" to Fmt.DAY, "7 дней" to 7 * Fmt.DAY, "30 дней" to 30 * Fmt.DAY)
    val deleted = db.all().filter { it.deletedAt != 0L && (type == null || it.type == type) && now() - it.deletedAt <= periods[period].second }
        .sortedByDescending { it.deletedAt }

    val selection = rememberSelection()
    var confirmPurge by remember { mutableStateOf<Set<String>?>(null) }
    val undoScope = rememberCoroutineScope()
    ModuleScaffold(
        "Корзина",
        selection = selection,
        selectionItems = { deleted.map { it.ref } },
        selectionActions = { snackbar ->
            IconButton(onClick = {
                val refs = selection.refs
                Repo.restoreMany(refs); selection.clear()
                undoScope.launchUndo(snackbar, "Восстановлено: ${refs.size} ${recordsWord(refs.size)}") { Repo.deleteMany(refs) }
            }, enabled = selection.count > 0) { Icon(Icons.Filled.Restore, "Восстановить выбранное") }
            IconButton(onClick = { confirmPurge = selection.refs }, enabled = selection.count > 0) { Icon(Icons.Filled.DeleteForever, "Удалить выбранное навсегда") }
        },
        actions = {
            IconButton(onClick = { confirmEmpty = true }, enabled = db.all().any { it.deletedAt != 0L }) { Icon(Icons.Filled.DeleteSweep, "Очистить корзину") }
        },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(selected = type == null, onClick = { type = null }, label = { Text("Все") })
                ItemType.entries.forEach { t -> FilterChip(selected = type == t, onClick = { type = t }, label = { Text(t.title) }, leadingIcon = { Icon(typeIcon(t), null, Modifier.size(16.dp)) }) }
            }
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                periods.forEachIndexed { i, (s, _) -> FilterChip(selected = period == i, onClick = { period = i }, label = { Text(s) }) }
            }
            if (deleted.isEmpty()) EmptyState(Icons.Filled.Delete, "Корзина пуста")
            LazyColumn(Modifier.fillMaxSize()) {
                items(deleted, key = { it.ref }) { item ->
                    ItemRow(item, "${item.type.title} · удалено ${Fmt.dateTime(item.deletedAt)}", trailing = {
                        Row {
                            IconButton(onClick = { Repo.restore(item.ref) }) { Icon(Icons.Filled.Restore, "Восстановить", tint = MaterialTheme.colorScheme.primary) }
                            IconButton(onClick = { Repo.deleteForever(item.ref) }) { Icon(Icons.Filled.DeleteForever, "Удалить навсегда", tint = MaterialTheme.colorScheme.error) }
                        }
                    }, selectable = true) { Repo.restore(item.ref) }
                }
            }
        }
    }
    confirmPurge?.let { refs ->
        ConfirmDialog("Удалить навсегда ${refs.size} ${recordsWord(refs.size)}?", "Выбранные записи будут удалены безвозвратно, восстановить их будет нельзя.", "Удалить навсегда",
            onConfirm = { Repo.deleteForeverMany(refs); selection.clear() }, onDismiss = { confirmPurge = null })
    }
    if (confirmEmpty) ConfirmDialog("Очистить корзину?", "Все элементы в корзине будут удалены безвозвратно.", "Очистить", onConfirm = { Repo.emptyTrash() }, onDismiss = { confirmEmpty = false })
}

@Composable
fun SearchScreen(initial: String) {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    val ctx = androidx.compose.ui.platform.LocalContext.current
    var sq by remember { mutableStateOf(SearchQuery(text = initial)) }
    var advOpen by remember { mutableStateOf(false) }
    var saveOpen by remember { mutableStateOf(false) }
    val saved by SavedSearches.flow.collectAsState()
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { if (initial.isEmpty()) runCatching { focus.requestFocus() } }
    val tags = remember(db) { db.allTags() }
    val results = remember(db, sq) { if (sq.isEmpty) emptyList() else db.all().filter { sq.matches(it) } }
    val grouped = results.groupBy { it.type }

    val selection = rememberSelection()
    ModuleScaffold(
        "Поиск",
        selection = selection,
        selectionItems = { results.filter { it.isAlive }.map { it.ref } },
        actions = {
            IconButton(onClick = { advOpen = true }) {
                BadgedBox(badge = { if (sq.isAdvanced) Badge() }) { Icon(Icons.Filled.Tune, "Расширенный поиск") }
            }
            IconButton(enabled = !sq.isEmpty, onClick = { saveOpen = true }) { Icon(Icons.Filled.BookmarkBorder, "Сохранить поиск") }
        },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            OutlinedTextField(
                sq.text, { sq = sq.copy(text = it) }, singleLine = true, placeholder = { Text("Поиск во всех модулях или #тег") },
                leadingIcon = { Icon(Icons.Filled.Search, null) },
                trailingIcon = { if (sq.text.isNotEmpty()) IconButton(onClick = { sq = sq.copy(text = "") }) { Icon(Icons.Filled.Close, "Очистить") } },
                modifier = Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, top = 12.dp).focusRequester(focus),
            )
            if (sq.isAdvanced) Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                Text(sq.copy(text = "").describe(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.weight(1f))
                TextButton(shape = ButtonShape, onClick = { sq = SearchQuery(text = sq.text) }) { Text("Сбросить") }
            }
            if (saved.isNotEmpty()) Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                saved.forEach { s ->
                    var menu by remember(s.name) { mutableStateOf(false) }
                    Box {
                        FilterChip(
                            selected = sq == s, onClick = { sq = s },
                            label = { Text(s.name) }, leadingIcon = { Icon(Icons.Filled.Bookmark, null, Modifier.size(16.dp)) },
                            trailingIcon = { Icon(Icons.Filled.MoreVert, "Действия", Modifier.size(16.dp).clickable { menu = true }) },
                        )
                        DropdownMenu(menu, { menu = false }) {
                            DropdownMenuItem(text = { Text("Изменить условия") }, onClick = { menu = false; sq = s; advOpen = true })
                            DropdownMenuItem(text = { Text("Удалить") }, onClick = { menu = false; SavedSearches.remove(s); if (sq == s) sq = sq.copy(name = "") })
                        }
                    }
                }
            }
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 32.dp)) {
                if (sq.isEmpty) {
                    item {
                        Text("Нажмите ⚙ для расширенного поиска: точная фраза или регулярное выражение, только заголовки, разделы, теги, период, вложения. Запрос можно сохранить закладкой.",
                            Modifier.padding(horizontal = 16.dp, vertical = 8.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    item { SectionTitle("Теги", Modifier.padding(horizontal = 16.dp)) }
                    item {
                        if (tags.isEmpty()) Text("Тегов пока нет. Добавляйте теги к элементам, чтобы группировать их в проекты.", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                        FlowRow(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            tags.forEach { (t, n) -> AssistChip(onClick = { nav.go(Route.TagItems(t)) }, label = { Text("#$t ($n)") }, leadingIcon = { ColorDot(tagColorOf(db.tagColor(t)) ?: MaterialTheme.colorScheme.outline) }) }
                        }
                    }
                } else {
                    item {
                        Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                            Text("Найдено: ${results.size}", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                            if (results.isNotEmpty()) TextButton(shape = ButtonShape, onClick = {
                                printHtml(ctx, "Поиск", Reports.items("Результаты поиска", sq.describe() + " · найдено ${results.size}", results))
                            }) { Icon(Icons.Filled.Print, null, Modifier.size(16.dp)); Spacer(Modifier.width(4.dp)); Text("Печать") }
                        }
                    }
                    ItemType.entries.forEach { t ->
                        val list = grouped[t].orEmpty()
                        if (list.isNotEmpty()) {
                            item(key = "h" + t.code) { SectionTitle("${t.title} (${list.size})", Modifier.padding(horizontal = 16.dp)) }
                            items(list, key = { it.ref }) { item ->
                                ItemRow(item, (if (!item.isAlive) "в корзине · " else "") + itemSubtitle(item), selectable = item.isAlive) { if (item.isAlive) nav.open(item.ref) else nav.go(Route.Trash) }
                            }
                        }
                    }
                }
            }
        }
    }
    if (advOpen) AdvancedSearchDialog(sq, tags.keys.sorted(), onDismiss = { advOpen = false }) { sq = it; advOpen = false }
    if (saveOpen) SaveSearchDialog(sq, onDismiss = { saveOpen = false }) { sq = it; saveOpen = false; toast(ctx, "Поиск «${it.name}» сохранён") }
}
