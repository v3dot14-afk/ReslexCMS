@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)

package io.github.reslex.pim.ui

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.theme.AvatarColors
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import kotlin.math.abs
import io.github.reslex.pim.ui.theme.ButtonShape

// ---------------- Каркасы экранов ----------------

@Composable
fun ModuleScaffold(
    title: String,
    actions: @Composable RowScope.() -> Unit = {},
    fab: (@Composable () -> Unit)? = null,
    subtitle: String? = null,
    /** Режим выбора (долгое нажатие на запись); null — не поддерживается. */
    selection: Selection? = null,
    /** Ссылки записей, видимых сейчас (для «Выбрать все»). */
    selectionItems: () -> List<String> = { emptyList() },
    /** Действия режима выбора; по умолчанию — «Удалить в корзину». */
    selectionActions: (@Composable RowScope.(SnackbarHostState) -> Unit)? = null,
    content: @Composable (PaddingValues) -> Unit,
) {
    val open = LocalOpenDrawer.current
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    Scaffold(
        // над клавиатурой, если она открыта
        snackbarHost = { SnackbarHost(snackbar, Modifier.imePadding()) },
        topBar = {
            if (selection != null && selection.mode) SelectionTopBar(selection, selectionItems) {
                if (selectionActions != null) selectionActions.invoke(this, snackbar) else DeleteSelectedAction(selection, snackbar, scope)
            } else TopAppBar(
                title = {
                    if (subtitle == null) Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    else Column {
                        Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
                        Text(subtitle, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelMedium, color = androidx.compose.material3.LocalContentColor.current.copy(alpha = 0.72f))
                    }
                },
                navigationIcon = { IconButton(onClick = open) { Icon(Icons.Filled.Menu, "Меню") } },
                actions = actions,
                colors = io.github.reslex.pim.ui.theme.reslexBarColors(),
            )
        },
        floatingActionButton = { if (selection?.mode != true) fab?.invoke() },
        content = { p -> CompositionLocalProvider(LocalSelection provides selection) { content(p) } },
    )
}

@Composable
fun EditorScaffold(
    title: String,
    onBack: () -> Unit,
    onSave: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    menu: (@Composable (close: () -> Unit) -> Unit)? = null,
    scrollable: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    BackHandler { onBack() }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Назад") } },
                actions = {
                    actions()
                    if (onSave != null) IconButton(onClick = onSave) { Icon(Icons.Filled.Check, "Сохранить") }
                    if (menu != null) {
                        var open by remember { mutableStateOf(false) }
                        Box {
                            IconButton(onClick = { open = true }) { Icon(Icons.Filled.MoreVert, "Ещё") }
                            DropdownMenu(expanded = open, onDismissRequest = { open = false }) { menu { open = false } }
                        }
                    }
                },
                colors = io.github.reslex.pim.ui.theme.reslexBarColors(),
            )
        },
    ) { p ->
        val base = Modifier.padding(p).fillMaxSize().imePadding()
        Column(
            modifier = if (scrollable) base.verticalScroll(rememberScrollState()).padding(16.dp) else base,
            verticalArrangement = Arrangement.spacedBy(12.dp),
            content = content,
        )
    }
}

// ---------------- Поля ввода ----------------

@Composable
fun isDark(): Boolean = MaterialTheme.colorScheme.background.luminance() < 0.5f

@Composable
fun DateTimeField(
    label: String,
    value: Long,
    onChange: (Long) -> Unit,
    withTime: Boolean = true,
    clearable: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val ctx = LocalContext.current
    val dark = isDark()
    val dTheme = if (dark) android.R.style.Theme_Material_Dialog else android.R.style.Theme_Material_Light_Dialog
    fun pick() {
        val base = if (value > 0) Fmt.ldt(value) else LocalDateTime.now().withSecond(0).withNano(0).plusHours(1).withMinute(0)
        DatePickerDialog(ctx, dTheme, { _, y, m, d ->
            val date = LocalDate.of(y, m + 1, d)
            if (withTime) {
                TimePickerDialog(ctx, dTheme, { _, h, min -> onChange(Fmt.ms(date.atTime(h, min))) }, base.hour, base.minute, true).show()
            } else onChange(Fmt.ms(date))
        }, base.year, base.monthValue - 1, base.dayOfMonth).apply {
            datePicker.firstDayOfWeek = if (Prefs.weekMon) java.util.Calendar.MONDAY else java.util.Calendar.SUNDAY
        }.show()
    }
    Surface(
        shape = RoundedCornerShape(4.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        color = Color.Transparent,
        modifier = modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).clickable { pick() },
    ) {
        Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(if (withTime) Icons.Filled.Schedule else Icons.Filled.Event, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(
                    if (value > 0) (if (withTime) Fmt.dateTime(value) else Fmt.date(value)) else "Не задано",
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
            if (clearable && value > 0) IconButton(onClick = { onChange(0L) }) { Icon(Icons.Filled.Close, "Очистить") }
        }
    }
}

@Composable
fun Dropdown(label: String, options: List<String>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier) {
    var expanded by remember { mutableStateOf(false) }
    Box(modifier) {
        OutlinedTextField(
            value = options.getOrElse(selected) { "" },
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { Icon(Icons.Filled.ArrowDropDown, null) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Box(Modifier.matchParentSize().clip(RoundedCornerShape(4.dp)).clickable { expanded = true })
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEachIndexed { i, s ->
                DropdownMenuItem(text = { Text(s) }, onClick = { onSelect(i); expanded = false })
            }
        }
    }
}

@Composable
fun Field(
    value: String,
    onChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    singleLine: Boolean = true,
    minLines: Int = 1,
    leading: ImageVector? = null,
    trailing: @Composable (() -> Unit)? = null,
    keyboard: androidx.compose.foundation.text.KeyboardOptions = androidx.compose.foundation.text.KeyboardOptions.Default,
    visual: androidx.compose.ui.text.input.VisualTransformation = androidx.compose.ui.text.input.VisualTransformation.None,
) {
    OutlinedTextField(
        value = value, onValueChange = onChange, label = { Text(label) }, singleLine = singleLine,
        minLines = minLines, modifier = modifier.fillMaxWidth(),
        leadingIcon = leading?.let { { Icon(it, null) } }, trailingIcon = trailing,
        keyboardOptions = keyboard, visualTransformation = visual,
    )
}

/**
 * Палитра тегов (индекс хранится в таблице tags базы). Первые 10 цветов — прежние,
 * порядок не меняется, чтобы старые базы сохранили свои цвета. Синхронизировано с web/public/app.js.
 */
val TagColors = listOf(
    Color(0xFF1E88E5), Color(0xFF43A047), Color(0xFFFB8C00), Color(0xFF8E24AA), Color(0xFFE53935),
    Color(0xFF00897B), Color(0xFF6D4C41), Color(0xFFD81B60), Color(0xFF3949AB), Color(0xFF7CB342),
    Color(0xFFC21020), Color(0xFFF4511E), Color(0xFFFFB300), Color(0xFFFDD835), Color(0xFFC0CA33),
    Color(0xFF00ACC1), Color(0xFF039BE5), Color(0xFF5E35B1), Color(0xFFAD1457), Color(0xFFF06292),
    Color(0xFF8D6E63), Color(0xFF546E7A), Color(0xFF757575), Color(0xFF212121),
)

/** Цвет тега: индекс палитры или произвольный (TAG_RGB | 0xRRGGBB); -1 — без цвета. */
fun tagColorOf(idx: Int): Color? =
    if (isCustomTagColor(idx)) Color(0xFF000000.toInt() or (idx and 0xFFFFFF)) else TagColors.getOrNull(idx)

/** Закодировать произвольный цвет для хранения в базе. */
fun customTagColor(c: Color): Int {
    val argb = c.toArgb()
    return TAG_RGB or (argb and 0xFFFFFF)
}

@Composable
fun TagsField(tags: List<String>, onChange: (List<String>) -> Unit) {
    val db by Repo.db.collectAsState()
    var input by remember { mutableStateOf("") }
    val all = remember(db) { db.allTags().keys.toList() }
    fun add(raw: String) {
        val nt = (tags + parseTags(raw).map { t -> db.tagInfo[tagKey(t)]?.name ?: t }).distinctBy { tagKey(it) }
        if (nt != tags) onChange(nt)
        input = ""
    }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        SectionTitle("Теги")
        if (tags.isNotEmpty()) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                tags.forEach { t ->
                    InputChip(
                        selected = false, onClick = { onChange(tags - t) },
                        label = { Text("#$t") },
                        leadingIcon = { ColorDot(tagColorOf(db.tagColor(t)) ?: MaterialTheme.colorScheme.outline) },
                        trailingIcon = { Icon(Icons.Filled.Close, "Убрать тег $t", Modifier.size(16.dp)) },
                    )
                }
            }
        }
        OutlinedTextField(
            value = input,
            onValueChange = { v -> if (v.endsWith(",") || v.endsWith(";")) add(v) else input = v },
            label = { Text("Добавить тег") }, singleLine = true,
            leadingIcon = { Icon(Icons.Filled.Tag, null) },
            trailingIcon = { if (input.isNotBlank()) IconButton(onClick = { add(input) }) { Icon(Icons.Filled.Add, "Добавить тег") } },
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(imeAction = androidx.compose.ui.text.input.ImeAction.Done),
            keyboardActions = androidx.compose.foundation.text.KeyboardActions(onDone = { add(input) }),
            modifier = Modifier.fillMaxWidth(),
        )
        val q = input.trim().removePrefix("#")
        val suggestions = all.filter { s -> tags.none { tagKey(it) == tagKey(s) } && (q.isEmpty() || s.contains(q, true)) }.take(12)
        if (suggestions.isNotEmpty()) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                suggestions.forEach { t ->
                    SuggestionChip(
                        onClick = { add(t) }, label = { Text("#$t", fontSize = 12.sp) },
                        icon = { ColorDot(tagColorOf(db.tagColor(t)) ?: MaterialTheme.colorScheme.outline, 8.dp) },
                    )
                }
            }
        }
    }
}

/** Метки тегов (с цветами из словаря базы) и число связей элемента. */
@Composable
fun TagRow(tags: List<String>, linkCount: Int = 0) {
    if (tags.isEmpty() && linkCount == 0) return
    val db by Repo.db.collectAsState()
    FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
        tags.forEach { t ->
            val c = tagColorOf(db.tagColor(t))
            Text(
                "#$t", fontSize = 11.sp,
                color = if (c != null) (if (c.luminance() > 0.5f) Color.Black else Color.White) else MaterialTheme.colorScheme.onSecondaryContainer,
                modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(c ?: MaterialTheme.colorScheme.secondaryContainer).padding(horizontal = 5.dp, vertical = 1.dp),
            )
        }
        if (linkCount > 0) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Link, "Связи", Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("$linkCount", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

/** Теги и число связей элемента — для строк списков. */
@Composable
fun ItemMeta(item: Item) {
    val db by Repo.db.collectAsState()
    val n = remember(db, item) { linkCountOf(db, item) }
    TagRow(item.tags, n)
}

/** Число связей элемента: исходящие + входящие (без дублей). */
fun linkCountOf(db: Db, item: Item): Int {
    val ref = item.ref
    return (item.links + db.backlinks(ref)).distinct().count { ExtLink.isExternal(it) || db.find(it)?.isAlive == true }
}

// ---------------- Фильтр модулей по тегу ----------------

/** Выбранный тег-фильтр для каждого модуля (панель тегов). */
object TagFilter {
    val selected = mutableStateMapOf<ItemType, String>()
}

/** Текущий тег-фильтр модуля (чтение в композиции — экран обновится при смене). */
@Composable
fun tagFilterOf(type: ItemType): String? = TagFilter.selected[type]

fun <T : Item> List<T>.filterTag(tag: String?): List<T> = if (tag == null) this else filter { it.hasTag(tag) }

/** Кнопка в панели модуля: выбор тега для фильтрации. */
@Composable
fun TagFilterAction(type: ItemType) {
    val db by Repo.db.collectAsState()
    var open by remember { mutableStateOf(false) }
    val cur = TagFilter.selected[type]
    val tags = remember(db, type) {
        db.all().filter { it.isAlive && it.type == type }.flatMap { it.tags }
            .map { db.tagInfo[tagKey(it)]?.name ?: it }.distinctBy { tagKey(it) }.sortedWith(String.CASE_INSENSITIVE_ORDER)
    }
    Box {
        IconButton(onClick = { open = true }) {
            BadgedBox(badge = { if (cur != null) Badge() }) { Icon(Icons.Filled.Tag, "Фильтр по тегу") }
        }
        DropdownMenu(open, onDismissRequest = { open = false }) {
            DropdownMenuItem(
                text = { Text("Все элементы") }, leadingIcon = { Icon(Icons.Filled.FilterAltOff, null) },
                trailingIcon = { if (cur == null) Icon(Icons.Filled.Check, null) },
                onClick = { TagFilter.selected.remove(type); open = false },
            )
            if (tags.isEmpty()) DropdownMenuItem(text = { Text("В модуле нет тегов") }, onClick = {}, enabled = false)
            tags.forEach { t ->
                DropdownMenuItem(
                    text = { Text("#$t") },
                    leadingIcon = { ColorDot(tagColorOf(db.tagColor(t)) ?: MaterialTheme.colorScheme.outline, 12.dp) },
                    trailingIcon = { if (cur != null && tagKey(cur) == tagKey(t)) Icon(Icons.Filled.Check, null) },
                    onClick = { TagFilter.selected[type] = t; open = false },
                )
            }
        }
    }
}

/** Диалог выбора тега-фильтра (для экранов, где панель занята). */
@Composable
fun TagFilterDialog(type: ItemType, onDismiss: () -> Unit) {
    val db by Repo.db.collectAsState()
    val cur = TagFilter.selected[type]
    val tags = remember(db, type) {
        db.all().filter { it.isAlive && it.type == type }.flatMap { it.tags }
            .map { db.tagInfo[tagKey(it)]?.name ?: it }.distinctBy { tagKey(it) }.sortedWith(String.CASE_INSENSITIVE_ORDER)
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Фильтр по тегу") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                ListItem(headlineContent = { Text("Все элементы") }, leadingContent = { RadioButton(cur == null, null) },
                    modifier = Modifier.clickable { TagFilter.selected.remove(type); onDismiss() })
                if (tags.isEmpty()) Text("В модуле нет тегов", color = MaterialTheme.colorScheme.onSurfaceVariant)
                tags.forEach { t ->
                    ListItem(
                        headlineContent = { Text("#$t") },
                        leadingContent = { RadioButton(cur != null && tagKey(cur) == tagKey(t), null) },
                        trailingContent = { ColorDot(tagColorOf(db.tagColor(t)) ?: MaterialTheme.colorScheme.outline, 12.dp) },
                        modifier = Modifier.clickable { TagFilter.selected[type] = t; onDismiss() },
                    )
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
}

/** Полоса «Фильтр: #тег ✕» под панелью модуля. */
@Composable
fun TagFilterBar(type: ItemType) {
    val cur = TagFilter.selected[type] ?: return
    val db by Repo.db.collectAsState()
    Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        InputChip(
            selected = true, onClick = { TagFilter.selected.remove(type) },
            label = { Text("Фильтр: #$cur") },
            leadingIcon = { ColorDot(tagColorOf(db.tagColor(cur)) ?: MaterialTheme.colorScheme.outline) },
            trailingIcon = { Icon(Icons.Filled.Close, "Сбросить фильтр", Modifier.size(16.dp)) },
        )
    }
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(
        text, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary,
        fontWeight = FontWeight.SemiBold, modifier = modifier.padding(top = 8.dp, bottom = 4.dp),
    )
}

@Composable
fun SwitchRow(text: String, checked: Boolean, onChange: (Boolean) -> Unit, sub: String? = null) {
    Row(Modifier.fillMaxWidth().clickable { onChange(!checked) }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(text)
            if (sub != null) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
fun Avatar(name: String, size: Dp = 40.dp, icon: ImageVector? = null) {
    val initials = name.split(' ', '.', '@').filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1).uppercase() }.ifBlank { "?" }
    val color = AvatarColors[abs(name.hashCode()) % AvatarColors.size]
    Box(Modifier.size(size).clip(CircleShape).background(color), contentAlignment = Alignment.Center) {
        if (icon != null) Icon(icon, null, tint = Color.White, modifier = Modifier.size(size * 0.55f))
        else Text(initials, color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.38f).sp)
    }
}

@Composable
fun ColorDot(color: Color, size: Dp = 10.dp) {
    Box(Modifier.size(size).clip(CircleShape).background(color))
}

@Composable
fun EmptyState(icon: ImageVector, text: String, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, null, modifier = Modifier.size(56.dp), tint = MaterialTheme.colorScheme.outline)
        Spacer(Modifier.height(8.dp))
        Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
fun ConfirmDialog(title: String, text: String, confirm: String = "OK", onConfirm: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { Text(text) },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { onConfirm(); onDismiss() }) { Text(confirm) } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

@Composable
fun SearchBox(value: String, onChange: (String) -> Unit, placeholder: String = "Поиск", modifier: Modifier = Modifier) {
    OutlinedTextField(
        value = value, onValueChange = onChange, singleLine = true,
        placeholder = { Text(placeholder) },
        leadingIcon = { Icon(Icons.Filled.Search, null) },
        trailingIcon = { if (value.isNotEmpty()) IconButton(onClick = { onChange("") }) { Icon(Icons.Filled.Close, "Очистить") } },
        shape = RoundedCornerShape(4.dp),
        modifier = modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
    )
}

fun typeIcon(t: ItemType): ImageVector = when (t) {
    ItemType.EVENT -> Icons.Filled.Event
    ItemType.TASK -> Icons.Filled.TaskAlt
    ItemType.NOTE -> Icons.Filled.Description
    ItemType.CONTACT -> Icons.Filled.Person
    ItemType.PASSWORD -> Icons.Filled.Key
    ItemType.MINDMAP -> Icons.Filled.AccountTree
}

@Composable
fun ItemRow(item: Item, subtitle: String? = null, trailing: @Composable (() -> Unit)? = null, selectable: Boolean = false, onClick: () -> Unit) {
    ListItem(
        leadingContent = {
            val icon: @Composable () -> Unit = { Icon(typeIcon(item.type), null, tint = MaterialTheme.colorScheme.primary) }
            if (selectable) SelectionLeading(item.ref, icon) else icon()
        },
        headlineContent = { Text(item.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
        supportingContent = { Text(subtitle ?: item.type.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
        trailingContent = trailing,
        modifier = if (selectable) Modifier.selectableItem(item.ref, onClick) else Modifier.clickable(onClick = onClick),
    )
}

fun itemSubtitle(item: Item): String = when (item) {
    is Event -> if (item.allDay) Fmt.date(item.start) else Fmt.dateTime(item.start)
    is TaskItem -> item.status.title + if (item.due > 0) " · срок ${Fmt.date(item.due)}" else ""
    is NoteItem -> item.content.lineSequence().firstOrNull { it.isNotBlank() && !it.startsWith("#") }?.take(80) ?: "Заметка"
    is Contact -> listOf(item.company, item.phones.firstOrNull()?.value ?: "", item.emails.firstOrNull()?.value ?: "").filter { it.isNotBlank() }.joinToString(" · ").ifBlank { "Контакт" }
    is PasswordEntry -> item.login.ifBlank { item.url }
    is MindMap -> "Карта мыслей · узлов: ${item.nodes.size}"
    else -> item.type.title
}

// ---------------- Перекрёстные ссылки ----------------

/** Ссылки, которые получит новый элемент при создании из блока «Связанные элементы». */
object NewItemLinks {
    // ограниченный размер: раньше записи копились до перезапуска процесса
    private fun <V> lru() = object : LinkedHashMap<String, V>(16, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, V>?) = size > 32
    }
    private val map = lru<String>()
    private val tagMap = lru<String>()
    @Synchronized fun put(newId: String, ref: String) { map[newId] = ref }
    @Synchronized fun putTag(newId: String, tag: String) { tagMap[newId] = tag }
    @Synchronized fun of(id: String): List<String> = map[id]?.let { listOf(it) } ?: emptyList()
    @Synchronized fun tagsOf(id: String): List<String> = tagMap[id]?.let { listOf(it) } ?: emptyList()
}

fun extLinkTitle(ctx: Context, ref: String): String {
    val t = ExtLink.target(ref)
    if (ref.startsWith(ExtLink.URL)) return t.removePrefix("https://").removePrefix("http://").trimEnd('/')
    val uri = Uri.parse(t)
    return runCatching {
        ctx.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
    }.getOrNull() ?: uri.lastPathSegment ?: t
}

fun openExtLink(ctx: Context, ref: String) {
    val t = ExtLink.target(ref)
    if (ref.startsWith(ExtLink.URL)) { openUrl(ctx, t); return }
    val uri = Uri.parse(t)
    val type = runCatching { ctx.contentResolver.getType(uri) }.getOrNull() ?: "*/*"
    start(ctx, Intent(Intent.ACTION_VIEW).setDataAndType(uri, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
}

/**
 * Блок «Связанные элементы»: двусторонние связи с элементами любого модуля,
 * а также с файлами и веб-страницами; создание нового связанного элемента.
 */
@Composable
fun LinksSection(selfRef: String, links: List<String>, onChange: (List<String>) -> Unit, beforeOpen: () -> Unit) {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    val ctx = LocalContext.current
    var picking by remember { mutableStateOf(false) }
    var addMenu by remember { mutableStateOf(false) }
    var createMenu by remember { mutableStateOf(false) }
    var urlDialog by remember { mutableStateOf(false) }
    val filePicker = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri != null) {
            runCatching { ctx.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
            val ref = ExtLink.FILE + uri
            if (ref !in links) onChange(links + ref)
        }
    }
    val back = remember(db, links) { db.backlinks(selfRef).filter { it !in links } }
    SectionTitle("Связанные элементы")
    val shown = (links + back).filterNot { ExtLink.isExternal(it) }.mapNotNull { r -> db.find(r)?.takeIf { it.isAlive }?.let { r to it } }
    val ext = links.filter { ExtLink.isExternal(it) }
    if (shown.isEmpty() && ext.isEmpty()) Text("Нет связей", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    shown.forEach { (r, it) ->
        LinkRow(typeIcon(it.type), it.displayTitle(), it.type.title + (if (it.tags.isNotEmpty()) " · " + it.tags.joinToString(" ") { t -> "#$t" } else ""),
            onClick = { beforeOpen(); nav.open(r) }, onRemove = if (r in links) ({ onChange(links - r) }) else null)
    }
    ext.forEach { r ->
        val isUrl = r.startsWith(ExtLink.URL)
        val title = remember(r) { extLinkTitle(ctx, r) }
        LinkRow(if (isUrl) Icons.Filled.Language else Icons.Filled.InsertDriveFile, title, if (isUrl) "Веб-ссылка" else "Ссылка на файл",
            onClick = { openExtLink(ctx, r) }, onRemove = { onChange(links - r) })
    }
    Row {
        Box {
            TextButton(shape = ButtonShape, onClick = { addMenu = true }) { Icon(Icons.Filled.Link, null); Spacer(Modifier.width(6.dp)); Text("Связать") }
            DropdownMenu(addMenu, onDismissRequest = { addMenu = false }) {
                DropdownMenuItem(text = { Text("С элементом Reslex…") }, leadingIcon = { Icon(Icons.Filled.Hub, null) }, onClick = { addMenu = false; picking = true })
                DropdownMenuItem(text = { Text("Ссылка на файл…") }, leadingIcon = { Icon(Icons.Filled.InsertDriveFile, null) }, onClick = { addMenu = false; filePicker.launch(arrayOf("*/*")) })
                DropdownMenuItem(text = { Text("С веб-адресом…") }, leadingIcon = { Icon(Icons.Filled.Language, null) }, onClick = { addMenu = false; urlDialog = true })
            }
        }
        Box {
            TextButton(shape = ButtonShape, onClick = { createMenu = true }) { Icon(Icons.Filled.AddLink, null); Spacer(Modifier.width(6.dp)); Text("Создать связанный") }
            DropdownMenu(createMenu, onDismissRequest = { createMenu = false }) {
                ItemType.entries.forEach { t ->
                    DropdownMenuItem(text = { Text(t.title) }, leadingIcon = { Icon(typeIcon(t), null) }, onClick = {
                        createMenu = false
                        val id = newId()
                        NewItemLinks.put(id, selfRef)
                        beforeOpen()
                        nav.go(newItemRoute(t, id))
                    })
                }
            }
        }
    }
    if (picking) LinkPickerDialog(exclude = setOf(selfRef) + links, onPick = { onChange(links + it); picking = false }, onDismiss = { picking = false })
    if (urlDialog) {
        var url by remember { mutableStateOf("https://") }
        AlertDialog(
            onDismissRequest = { urlDialog = false },
            title = { Text("Ссылка на веб-страницу") },
            text = { OutlinedTextField(url, { url = it }, singleLine = true, label = { Text("Адрес") }, modifier = Modifier.fillMaxWidth()) },
            confirmButton = {
                TextButton(shape = ButtonShape, enabled = url.removePrefix("https://").removePrefix("http://").isNotBlank(), onClick = {
                    val u = url.trim().let { if (it.startsWith("http://") || it.startsWith("https://")) it else "https://$it" }
                    val ref = ExtLink.URL + u
                    if (ref !in links) onChange(links + ref)
                    urlDialog = false
                }) { Text("Добавить") }
            },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { urlDialog = false }) { Text("Отмена") } },
        )
    }
}

fun newItemRoute(t: ItemType, id: String): Route = when (t) {
    ItemType.EVENT -> Route.EditEvent(id)
    ItemType.TASK -> Route.EditTask(id)
    ItemType.NOTE -> Route.EditNote(id)
    ItemType.CONTACT -> Route.EditContact(id)
    ItemType.PASSWORD -> Route.EditPassword(id)
    ItemType.MINDMAP -> Route.EditMindMap(id)
}

@Composable
private fun LinkRow(icon: ImageVector, title: String, sub: String, onClick: () -> Unit, onRemove: (() -> Unit)?) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).clickable(onClick = onClick).padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (onRemove != null) IconButton(onClick = onRemove) { Icon(Icons.Filled.LinkOff, "Убрать связь") }
    }
}

@Composable
fun LinkPickerDialog(exclude: Set<String>, onPick: (String) -> Unit, onDismiss: () -> Unit, filter: ItemType? = null) {
    val db by Repo.db.collectAsState()
    var q by remember { mutableStateOf("") }
    var type by remember { mutableStateOf(filter) }
    val list = remember(db, q, type) {
        db.all().filter { it.isAlive && it.ref !in exclude && (type == null || it.type == type) }
            .filter { q.isBlank() || it.displayTitle().contains(q, true) || it.searchText().contains(q, true) }
            .take(200)
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Выберите элемент") },
        text = {
            Column {
                OutlinedTextField(q, { q = it }, singleLine = true, placeholder = { Text("Поиск") }, leadingIcon = { Icon(Icons.Filled.Search, null) }, modifier = Modifier.fillMaxWidth())
                if (filter == null) {
                    Row(Modifier.horizontalScrollCompat(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        FilterChip(selected = type == null, onClick = { type = null }, label = { Text("Все") })
                        ItemType.entries.forEach { t -> FilterChip(selected = type == t, onClick = { type = t }, label = { Text(t.title) }) }
                    }
                }
                LazyColumn(Modifier.heightIn(max = 380.dp)) {
                    items(list, key = { it.ref }) { item ->
                        Row(Modifier.fillMaxWidth().clickable { onPick(item.ref) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(typeIcon(item.type), null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(item.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(itemSubtitle(item), style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
}

@Composable
fun Modifier.horizontalScrollCompat(): Modifier = this.then(Modifier.horizontalScroll(rememberScrollState()))

// ---------------- Системные действия ----------------

fun toast(ctx: Context, text: String) = Toast.makeText(ctx, text, Toast.LENGTH_SHORT).show()

fun copyToClipboard(ctx: Context, label: String, text: String, sensitive: Boolean = false) {
    // applicationContext: отложенная очистка буфера не должна удерживать Activity
    val cm = ctx.applicationContext.getSystemService(ClipboardManager::class.java) ?: return
    val clip = ClipData.newPlainText(label, text)
    if (sensitive && Build.VERSION.SDK_INT >= 33) {
        clip.description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
    }
    cm.setPrimaryClip(clip)
    if (sensitive) {
        val sec = Prefs.clipboardClearSec
        if (sec > 0) Handler(Looper.getMainLooper()).postDelayed({
            runCatching {
                val cur = cm.primaryClip?.getItemAt(0)?.text?.toString()
                if (cur == text) {
                    if (Build.VERSION.SDK_INT >= 28) cm.clearPrimaryClip() else cm.setPrimaryClip(ClipData.newPlainText("", ""))
                }
            }
        }, sec * 1000L)
        if (Build.VERSION.SDK_INT < 33) toast(ctx, "Скопировано (очистка через $sec с)")
    } else if (Build.VERSION.SDK_INT < 33) toast(ctx, "Скопировано")
}

private fun start(ctx: Context, i: Intent) {
    try { ctx.startActivity(i) } catch (e: ActivityNotFoundException) { toast(ctx, "Нет приложения для этого действия") }
}

fun openUrl(ctx: Context, url: String) {
    val u = if (url.startsWith("http://") || url.startsWith("https://")) url else "https://$url"
    start(ctx, Intent(Intent.ACTION_VIEW, Uri.parse(u)))
}

fun dial(ctx: Context, number: String) = start(ctx, Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(number))))
fun sms(ctx: Context, number: String) = start(ctx, Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(number))))
fun openMap(ctx: Context, address: String) = start(ctx, Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(address))))

fun sendMail(ctx: Context, to: String, cc: String, subject: String, body: String): Boolean {
    val split = { s: String -> s.split(',', ';').map { it.trim() }.filter { it.isNotEmpty() }.toTypedArray() }
    val i = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")).apply {
        putExtra(Intent.EXTRA_EMAIL, split(to))
        if (cc.isNotBlank()) putExtra(Intent.EXTRA_CC, split(cc))
        putExtra(Intent.EXTRA_SUBJECT, subject)
        putExtra(Intent.EXTRA_TEXT, body)
    }
    return try { ctx.startActivity(Intent.createChooser(i, "Отправить письмо")); true } catch (e: ActivityNotFoundException) { toast(ctx, "Не найден почтовый клиент"); false }
}

fun shareText(ctx: Context, subject: String, text: String) {
    val i = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_SUBJECT, subject); putExtra(Intent.EXTRA_TEXT, text) }
    start(ctx, Intent.createChooser(i, "Поделиться"))
}

fun nextHour(date: Long = 0L): Long {
    val nowT = LocalDateTime.now()
    val d = if (date > 0) Fmt.ld(date) else nowT.toLocalDate()
    val h = if (d == nowT.toLocalDate()) (nowT.hour + 1).coerceAtMost(23) else 9
    return Fmt.ms(d.atTime(LocalTime.of(h, 0)))
}
