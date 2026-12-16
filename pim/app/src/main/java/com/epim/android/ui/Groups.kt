package com.epim.android.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.epim.android.ui.theme.ButtonShape

/**
 * Многоуровневые группы (как группы/подгруппы контактов и паролей в EssentialPIM).
 * Путь группы хранится строкой с разделителем «/»: «Работа/Отдел продаж/Москва».
 */
object Groups {
    fun norm(path: String): String = path.split('/').map { it.trim() }.filter { it.isNotEmpty() }.joinToString("/")

    /** Все пути и их предки: «А/Б/В» → «А», «А/Б», «А/Б/В». */
    fun withAncestors(paths: Collection<String>): List<String> {
        val res = sortedSetOf(String.CASE_INSENSITIVE_ORDER)
        paths.map { norm(it) }.filter { it.isNotEmpty() }.forEach { p ->
            val parts = p.split('/')
            for (i in 1..parts.size) res += parts.take(i).joinToString("/")
        }
        return res.toList()
    }

    fun children(all: List<String>, parent: String?): List<String> =
        all.filter { p -> if (parent == null) '/' !in p else p.startsWith("$parent/") && '/' !in p.removePrefix("$parent/") }

    fun inGroup(itemGroup: String, selected: String): Boolean {
        val g = norm(itemGroup)
        return g.equals(selected, true) || g.startsWith("$selected/", true)
    }

    fun leaf(path: String) = path.substringAfterLast('/')
    fun display(path: String) = path.replace("/", " › ")
}

/**
 * Панель групп: «Все / Избранные / …», хлебные крошки текущей группы и её подгруппы.
 * selected == null — все; "★" — избранные (если showFavorites).
 */
@Composable
fun GroupBar(
    paths: List<String>,
    selected: String?,
    onSelect: (String?) -> Unit,
    counts: (String) -> Int,
    totalLabel: String,
    showFavorites: Boolean = false,
    noGroupCount: Int = 0,
) {
    val all = remember(paths) { Groups.withAncestors(paths) }
    val inTree = selected != null && selected != "★" && selected != NO_GROUP
    Column(Modifier.padding(horizontal = 12.dp)) {
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            FilterChip(selected == null, { onSelect(null) }, label = { Text(totalLabel) })
            if (showFavorites) FilterChip(selected == "★", { onSelect("★") }, label = { Text("★ Избранные") })
            if (inTree) {
                // хлебные крошки
                val parts = selected!!.split('/')
                parts.forEachIndexed { i, part ->
                    val path = parts.take(i + 1).joinToString("/")
                    if (i > 0) Icon(Icons.Filled.ChevronRight, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.outline)
                    FilterChip(path == selected, { onSelect(path) }, label = { Text("$part (${counts(path)})") },
                        leadingIcon = if (i == 0) ({ Icon(Icons.Filled.Folder, null, Modifier.size(16.dp)) }) else null)
                }
            }
            val kids = Groups.children(all, if (inTree) selected else null)
            if (inTree && kids.isNotEmpty()) Icon(Icons.Filled.ChevronRight, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.outline)
            kids.forEach { g ->
                val hasSub = all.any { it.startsWith("$g/") }
                FilterChip(false, { onSelect(g) }, label = { Text("${Groups.leaf(g)} (${counts(g)})" + if (hasSub) " ›" else "") },
                    leadingIcon = if (!inTree) ({ Icon(Icons.Filled.FolderOpen, null, Modifier.size(16.dp)) }) else null)
            }
            if (!inTree && noGroupCount > 0) FilterChip(selected == NO_GROUP, { onSelect(NO_GROUP) }, label = { Text("Без группы ($noGroupCount)") })
        }
    }
}

const val NO_GROUP = "\u0000none"

/** Поле группы с выбором из дерева и подсказкой про подгруппы. */
@Composable
fun GroupField(value: String, onChange: (String) -> Unit, paths: List<String>, label: String = "Группа") {
    var pick by remember { mutableStateOf(false) }
    Field(value, onChange, label, leading = Icons.Filled.Folder)
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("Подгруппы — через «/», например «Работа/Клиенты»", style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
        if (paths.isNotEmpty()) TextButton(shape = ButtonShape, onClick = { pick = true }) { Text("Выбрать…") }
    }
    if (pick) GroupPickerDialog(paths, value, { onChange(it); pick = false }) { pick = false }
}

@Composable
fun GroupPickerDialog(paths: List<String>, current: String, onPick: (String) -> Unit, onDismiss: () -> Unit) {
    val all = remember(paths) { Groups.withAncestors(paths) }
    var newSub by remember { mutableStateOf<String?>(null) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Группа") },
        text = {
            Column(Modifier.heightIn(max = 480.dp).verticalScroll(rememberScrollState())) {
                ListItem(headlineContent = { Text("Без группы") }, leadingContent = { RadioButton(current.isBlank(), null) }, modifier = Modifier.clickable { onPick("") })
                all.forEach { g ->
                    val depth = g.count { it == '/' }
                    ListItem(
                        headlineContent = { Text(Groups.leaf(g), maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = if (depth == 0) FontWeight.SemiBold else FontWeight.Normal) },
                        leadingContent = {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Spacer(Modifier.width((depth * 16).dp))
                                RadioButton(Groups.norm(current).equals(g, true), null)
                            }
                        },
                        trailingContent = { IconButton(onClick = { newSub = g }) { Icon(Icons.Filled.CreateNewFolder, "Подгруппа") } },
                        modifier = Modifier.clickable { onPick(g) },
                    )
                }
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { newSub = "" }) { Text("Новая группа") } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
    newSub?.let { parent ->
        var name by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { newSub = null },
            title = { Text(if (parent.isEmpty()) "Новая группа" else "Подгруппа в «${Groups.leaf(parent)}»") },
            text = { OutlinedTextField(name, { name = it.replace("/", "") }, singleLine = true, label = { Text("Название") }) },
            confirmButton = { TextButton(shape = ButtonShape, enabled = name.isNotBlank(), onClick = { onPick(if (parent.isEmpty()) name.trim() else "$parent/${name.trim()}"); newSub = null }) { Text("Создать") } },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { newSub = null }) { Text("Отмена") } },
        )
    }
}
