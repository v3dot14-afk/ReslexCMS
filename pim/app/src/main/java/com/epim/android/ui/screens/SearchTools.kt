@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package com.epim.android.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.epim.android.data.*
import com.epim.android.ui.*
import org.json.JSONArray
import org.json.JSONObject
import com.epim.android.ui.theme.ButtonShape

/**
 * Расширенный поиск (как «Поиск» в EssentialPIM): режим совпадения, только заголовки,
 * разделы, теги, период изменения, вложения/связи, корзина. Запросы можно сохранять.
 */
data class SearchQuery(
    val text: String = "",
    /** 0 — все слова, 1 — любое слово, 2 — точная фраза, 3 — регулярное выражение. */
    val mode: Int = 0,
    val titleOnly: Boolean = false,
    val caseSensitive: Boolean = false,
    /** Пусто — все разделы. */
    val types: Set<ItemType> = emptySet(),
    val tags: Set<String> = emptySet(),
    val allTags: Boolean = false,
    /** 0 — любой, иначе изменено за последние N дней. */
    val modifiedDays: Int = 0,
    val withAttachments: Boolean = false,
    val withLinks: Boolean = false,
    val includeTrash: Boolean = false,
    val name: String = "",
) {
    val isAdvanced: Boolean
        get() = mode != 0 || titleOnly || caseSensitive || types.isNotEmpty() || tags.isNotEmpty() || modifiedDays > 0 || withAttachments || withLinks || includeTrash

    val isEmpty: Boolean get() = text.isBlank() && !isAdvanced

    fun matches(item: Item): Boolean {
        if (!includeTrash && !item.isAlive) return false
        if (types.isNotEmpty() && item.type !in types) return false
        if (withAttachments && item.attachments.isEmpty()) return false
        if (withLinks && item.links.isEmpty()) return false
        if (modifiedDays > 0 && item.modified < now() - modifiedDays * Fmt.DAY) return false
        if (tags.isNotEmpty()) {
            val ok = if (allTags) tags.all { item.hasTag(it) } else tags.any { item.hasTag(it) }
            if (!ok) return false
        }
        val q = text.trim()
        if (q.isEmpty()) return true
        if (q.startsWith("#") && mode != 3 && !q.contains(' ')) return item.hasTag(q.removePrefix("#"))
        val hay = if (titleOnly) item.displayTitle() else item.searchText() + " " + item.tags.joinToString(" ")
        val ic = !caseSensitive
        return when (mode) {
            1 -> q.split(Regex("\\s+")).any { hay.contains(it, ic) }
            2 -> hay.contains(q, ic)
            3 -> runCatching { Regex(q, if (ic) setOf(RegexOption.IGNORE_CASE) else emptySet()).containsMatchIn(hay) }.getOrDefault(false)
            else -> q.split(Regex("\\s+")).all { hay.contains(it, ic) }
        }
    }

    fun describe(): String = buildList {
        if (text.isNotBlank()) add("«$text»")
        if (mode != 0) add(modeNames[mode].lowercase())
        if (titleOnly) add("в заголовках")
        if (caseSensitive) add("с учётом регистра")
        if (types.isNotEmpty()) add(types.joinToString(", ") { it.title.lowercase() })
        if (tags.isNotEmpty()) add(tags.joinToString(if (allTags) " и " else " или ") { "#$it" })
        if (modifiedDays > 0) add("изменено за ${periodNames.firstOrNull { it.first == modifiedDays }?.second?.lowercase() ?: "$modifiedDays дн."}")
        if (withAttachments) add("с вложениями")
        if (withLinks) add("со связями")
        if (includeTrash) add("включая корзину")
    }.joinToString(" · ")

    fun toJson(): JSONObject = JSONObject().apply {
        put("text", text); put("mode", mode); put("titleOnly", titleOnly); put("case", caseSensitive)
        put("types", JSONArray(types.map { it.code })); put("tags", JSONArray(tags.toList())); put("allTags", allTags)
        put("days", modifiedDays); put("att", withAttachments); put("links", withLinks); put("trash", includeTrash); put("name", name)
    }

    companion object {
        val modeNames = listOf("Все слова", "Любое слово", "Точная фраза", "Регулярное выражение")
        val periodNames = listOf(0 to "Любое время", 1 to "Сегодня", 7 to "Неделю", 30 to "Месяц", 365 to "Год")

        fun fromJson(o: JSONObject) = SearchQuery(
            text = o.optString("text"), mode = o.optInt("mode"), titleOnly = o.optBoolean("titleOnly"), caseSensitive = o.optBoolean("case"),
            types = o.optJSONArray("types")?.let { a -> (0 until a.length()).mapNotNull { i -> ItemType.entries.find { it.code == a.getString(i) } }.toSet() } ?: emptySet(),
            tags = o.optJSONArray("tags")?.let { a -> (0 until a.length()).map { a.getString(it) }.toSet() } ?: emptySet(),
            allTags = o.optBoolean("allTags"), modifiedDays = o.optInt("days"), withAttachments = o.optBoolean("att"),
            withLinks = o.optBoolean("links"), includeTrash = o.optBoolean("trash"), name = o.optString("name"),
        )
    }
}

object SavedSearches {
    val flow by lazy { kotlinx.coroutines.flow.MutableStateFlow(load()) }
    private fun load(): List<SearchQuery> = runCatching {
        val a = JSONArray(Prefs.savedSearches); (0 until a.length()).map { SearchQuery.fromJson(a.getJSONObject(it)) }
    }.getOrDefault(emptyList())
    private fun set(v: List<SearchQuery>) { flow.value = v; Prefs.savedSearches = JSONArray(v.map { it.toJson() }).toString() }

    fun save(q: SearchQuery) = set(flow.value.filterNot { it.name.equals(q.name, true) } + q)
    fun remove(q: SearchQuery) = set(flow.value.filterNot { it.name == q.name })
}

/** Диалог условий расширенного поиска. */
@Composable
fun AdvancedSearchDialog(initial: SearchQuery, tags: List<String>, onDismiss: () -> Unit, onApply: (SearchQuery) -> Unit) {
    var q by remember { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Расширенный поиск") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(q.text, { q = q.copy(text = it) }, label = { Text("Искать") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Dropdown("Совпадение", SearchQuery.modeNames, q.mode, onSelect = { q = q.copy(mode = it) })
                SwitchRow("Только в заголовках", q.titleOnly, { q = q.copy(titleOnly = it) })
                SwitchRow("С учётом регистра", q.caseSensitive, { q = q.copy(caseSensitive = it) })
                SectionTitle("Разделы")
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    ItemType.entries.forEach { t ->
                        FilterChip(t in q.types, { q = q.copy(types = if (t in q.types) q.types - t else q.types + t) }, label = { Text(t.title) })
                    }
                }
                if (tags.isNotEmpty()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        SectionTitle("Теги", Modifier.weight(1f))
                        FilterChip(!q.allTags, { q = q.copy(allTags = false) }, label = { Text("любой") })
                        Spacer(Modifier.width(4.dp))
                        FilterChip(q.allTags, { q = q.copy(allTags = true) }, label = { Text("все") })
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        tags.forEach { t -> FilterChip(t in q.tags, { q = q.copy(tags = if (t in q.tags) q.tags - t else q.tags + t) }, label = { Text("#$t") }) }
                    }
                }
                Dropdown("Изменено за", SearchQuery.periodNames.map { it.second }, SearchQuery.periodNames.indexOfFirst { it.first == q.modifiedDays }.coerceAtLeast(0), onSelect = {
                    q = q.copy(modifiedDays = SearchQuery.periodNames[it].first)
                })
                SwitchRow("Только с вложениями", q.withAttachments, { q = q.copy(withAttachments = it) })
                SwitchRow("Только со связями", q.withLinks, { q = q.copy(withLinks = it) })
                SwitchRow("Искать и в корзине", q.includeTrash, { q = q.copy(includeTrash = it) })
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { onApply(q) }) { Text("Найти") } },
        dismissButton = {
            Row {
                TextButton(shape = ButtonShape, onClick = { q = SearchQuery(text = q.text) }) { Text("Сбросить") }
                TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") }
            }
        },
    )
}

@Composable
fun SaveSearchDialog(q: SearchQuery, onDismiss: () -> Unit, onSaved: (SearchQuery) -> Unit) {
    var name by remember { mutableStateOf(q.name.ifBlank { q.text.ifBlank { "Мой поиск" } }) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Сохранить поиск") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Название") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Text(q.describe(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, enabled = name.isNotBlank(), onClick = { val s = q.copy(name = name.trim()); SavedSearches.save(s); onSaved(s) }) { Text("Сохранить") } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}
