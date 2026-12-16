@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package io.github.reslex.pim.ui.screens

import io.github.reslex.pim.ui.theme.SharpShapes
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.ButtonShape

/** Менеджер тегов: общий для всех модулей словарь с цветами (таблицы tags / item_tags базы). */
@Composable
fun TagsScreen() {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    var creating by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<String?>(null) }
    var deleting by remember { mutableStateOf<String?>(null) }
    val tags = remember(db) { db.allTags() }
    val perType = remember(db) {
        val m = HashMap<String, MutableMap<ItemType, Int>>()
        db.all().filter { it.isAlive }.forEach { i ->
            i.tags.map { tagKey(it) }.distinct().forEach { k -> m.getOrPut(k) { HashMap() }.merge(i.type, 1, Int::plus) }
        }
        m
    }

    ModuleScaffold(
        "Теги",
        actions = { IconButton(onClick = { creating = true }) { Icon(Icons.Filled.NewLabel, "Новый тег") } },
    ) { p ->
        LazyColumn(Modifier.padding(p).fillMaxSize(), contentPadding = PaddingValues(bottom = 32.dp)) {
            item {
                Text(
                    "Теги объединяют события, задачи, заметки, контакты, пароли и письма в проекты. " +
                        "Нажмите на тег, чтобы увидеть все его элементы.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                )
            }
            if (tags.isEmpty()) item { EmptyState(Icons.Filled.Tag, "Тегов пока нет") }
            items(tags.entries.toList(), key = { tagKey(it.key) }) { (t, n) ->
                val counts = perType[tagKey(t)].orEmpty()
                var menu by remember { mutableStateOf(false) }
                ListItem(
                    leadingContent = {
                        val c = tagColorOf(db.tagColor(t))
                        Box(Modifier.size(28.dp).clip(SharpShapes.medium).let { m -> if (c != null) m else m.border(2.dp, MaterialTheme.colorScheme.outline, SharpShapes.medium) },
                            contentAlignment = Alignment.Center) {
                            if (c != null) Surface(color = c, modifier = Modifier.fillMaxSize()) {}
                            Icon(Icons.Filled.Tag, null, Modifier.size(16.dp), tint = if (c != null) Color.White else MaterialTheme.colorScheme.outline)
                        }
                    },
                    headlineContent = { Text(t, fontWeight = FontWeight.Medium) },
                    supportingContent = {
                        if (counts.isEmpty()) Text("Не используется")
                        else Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            ItemType.entries.forEach { type ->
                                val c = counts[type] ?: 0
                                if (c > 0) Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(typeIcon(type), type.title, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text(" $c", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    },
                    trailingContent = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Badge(containerColor = MaterialTheme.colorScheme.secondaryContainer, contentColor = MaterialTheme.colorScheme.onSecondaryContainer) { Text("$n") }
                            Box {
                                IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Действия с тегом") }
                                DropdownMenu(menu, { menu = false }) {
                                    DropdownMenuItem(text = { Text("Изменить") }, leadingIcon = { Icon(Icons.Filled.Edit, null) }, onClick = { menu = false; editing = t })
                                    DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { menu = false; deleting = t })
                                }
                            }
                        }
                    },
                    modifier = Modifier.clickable { nav.go(Route.TagItems(t)) },
                )
            }
        }
    }
    if (creating) TagEditDialog(null, -1, onDismiss = { creating = false }) { name, color -> Repo.createTag(name, color); creating = false }
    editing?.let { t ->
        TagEditDialog(t, db.tagColor(t), onDismiss = { editing = null }) { name, color ->
            if (name != t) Repo.renameTag(t, name)
            Repo.setTagColor(name, color)
            editing = null
        }
    }
    deleting?.let { t ->
        ConfirmDialog("Удалить тег #$t?", "Тег будет снят со всех элементов. Сами элементы останутся.", "Удалить",
            onConfirm = { Repo.deleteTag(t) }, onDismiss = { deleting = null })
    }
}

@Composable
fun TagEditDialog(name: String?, color: Int, onDismiss: () -> Unit, onSave: (String, Int) -> Unit) {
    val db by Repo.db.collectAsState()
    var text by remember { mutableStateOf(name ?: "") }
    var col by remember { mutableIntStateOf(color) }
    var wheel by remember { mutableStateOf(false) }
    val clean = text.trim().removePrefix("#").trim()
    val exists = clean.isNotEmpty() && (name == null || tagKey(clean) != tagKey(name)) && tagKey(clean) in db.allTags().keys.map { tagKey(it) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (name == null) "Новый тег" else "Тег #$name") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    text, { text = it }, label = { Text("Название") }, singleLine = true, leadingIcon = { Icon(Icons.Filled.Tag, null) },
                    supportingText = { if (exists && name != null) Text("Такой тег есть — теги будут объединены") else if (exists) Text("Такой тег уже есть") },
                    modifier = Modifier.fillMaxWidth(),
                )
                Text("Цвет", style = MaterialTheme.typography.labelLarge)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(
                        Modifier.size(32.dp).clip(SharpShapes.medium).border(if (col == -1) 3.dp else 1.dp, MaterialTheme.colorScheme.outline, SharpShapes.medium).clickable { col = -1 },
                        contentAlignment = Alignment.Center,
                    ) { Icon(Icons.Filled.FormatColorReset, "Без цвета", Modifier.size(16.dp)) }
                    TagColors.forEachIndexed { i, c ->
                        Box(
                            Modifier.size(32.dp).clip(SharpShapes.medium).clickable { col = i; wheel = false }
                                .border(if (col == i) 3.dp else 0.dp, MaterialTheme.colorScheme.onSurface, SharpShapes.medium),
                            contentAlignment = Alignment.Center,
                        ) {
                            Surface(color = c, modifier = Modifier.fillMaxSize().padding(if (col == i) 4.dp else 0.dp).clip(SharpShapes.medium)) {}
                        }
                    }
                    // свой цвет — открывает цветовой круг
                    val custom = isCustomTagColor(col)
                    Box(
                        Modifier.size(32.dp).clip(SharpShapes.medium).clickable { wheel = !wheel }
                            .border(if (custom || wheel) 3.dp else 1.dp, MaterialTheme.colorScheme.onSurface, SharpShapes.medium),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (custom) Surface(color = tagColorOf(col) ?: Color.Gray, modifier = Modifier.fillMaxSize().padding(4.dp).clip(SharpShapes.medium)) {}
                        Icon(Icons.Filled.Palette, "Свой цвет", Modifier.size(18.dp), tint = if (custom) Color.White else MaterialTheme.colorScheme.onSurface)
                    }
                }
                if (wheel) {
                    HsvColorPicker(
                        initial = tagColorOf(col) ?: TagColors[0],
                        onChange = { c -> col = customTagColor(c) },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        },
        confirmButton = {
            TextButton(shape = ButtonShape, enabled = clean.isNotEmpty() && !(exists && name == null), onClick = { onSave(clean, col) }) { Text("Сохранить") }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

/** «Проект»: все элементы всех модулей с выбранным тегом. */
@Composable
fun TagItemsScreen(tag: String) {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    var editing by remember { mutableStateOf(false) }
    val items = remember(db, tag) { db.all().filter { it.isAlive && it.hasTag(tag) } }
    val grouped = items.groupBy { it.type }
    val name = db.tagInfo[tagKey(tag)]?.name ?: tag
    EditorScaffold(
        "#$name", onBack = { nav.back() }, scrollable = false,
        actions = {
            IconButton(onClick = { editing = true }) { Icon(Icons.Filled.Edit, "Изменить тег") }
        },
    ) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 32.dp)) {
            item {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    ColorDot(tagColorOf(db.tagColor(name)) ?: MaterialTheme.colorScheme.outline, 14.dp)
                    Spacer(Modifier.width(8.dp))
                    Text("Элементов: ${items.size}", style = MaterialTheme.typography.bodyMedium)
                }
            }
            ItemType.entries.forEach { t ->
                val list = grouped[t].orEmpty()
                item(key = "h" + t.code) {
                    Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(typeIcon(t), null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.width(8.dp))
                        SectionTitle("${moduleTitle(t)} (${list.size})", Modifier.weight(1f))
                        IconButton(onClick = {
                            val id = newId()
                            NewItemLinks.putTag(id, name)
                            nav.go(newItemRoute(t, id))
                        }) { Icon(Icons.Filled.Add, "Создать: ${t.title} с тегом") }
                    }
                }
                items(list, key = { it.ref }) { item ->
                    ListItem(
                        leadingContent = { Icon(typeIcon(item.type), null, tint = MaterialTheme.colorScheme.primary) },
                        headlineContent = { Text(item.displayTitle(), maxLines = 1) },
                        supportingContent = { Column { Text(itemSubtitle(item), maxLines = 1); ItemMeta(item) } },
                        modifier = Modifier.clickable { nav.open(item.ref) },
                    )
                }
            }
        }
    }
    if (editing) TagEditDialog(name, db.tagColor(name), onDismiss = { editing = false }) { n, color ->
        if (n != name) Repo.renameTag(name, n)
        Repo.setTagColor(n, color)
        editing = false
        if (n != name) nav.replace(Route.TagItems(n))
    }
}

fun moduleTitle(t: ItemType) = when (t) {
    ItemType.EVENT -> "События"
    ItemType.TASK -> "Задачи"
    ItemType.NOTE -> "Заметки"
    ItemType.CONTACT -> "Контакты"
    ItemType.PASSWORD -> "Пароли"
    ItemType.MINDMAP -> "Карты мыслей"
}
