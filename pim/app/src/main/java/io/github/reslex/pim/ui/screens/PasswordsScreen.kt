@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)

package io.github.reslex.pim.ui.screens

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import java.security.SecureRandom
import kotlin.math.ln
import io.github.reslex.pim.ui.theme.ButtonShape

object PwGen {
    private val rnd = SecureRandom()
    const val UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const val LOWER = "abcdefghijklmnopqrstuvwxyz"
    const val DIGITS = "0123456789"
    const val SYMBOLS = "!@#$%^&*()-_=+[]{};:,.<>?/~"
    private const val AMBIGUOUS = "Il1O0o"

    fun generate(len: Int, upper: Boolean, lower: Boolean, digits: Boolean, symbols: Boolean, noAmbiguous: Boolean): String {
        val sets = buildList {
            if (upper) add(UPPER); if (lower) add(LOWER); if (digits) add(DIGITS); if (symbols) add(SYMBOLS)
        }.map { s -> if (noAmbiguous) s.filterNot { it in AMBIGUOUS } else s }.ifEmpty { listOf(LOWER) }
        val pool = sets.joinToString("")
        val chars = CharArray(len) { pool[rnd.nextInt(pool.length)] }
        // гарантируем хотя бы один символ из каждого набора
        sets.forEachIndexed { i, s -> if (i < len) chars[rnd.nextInt(len)] = s[rnd.nextInt(s.length)] }
        return String(chars)
    }

    /** Оценка энтропии в битах. */
    fun entropy(p: String): Double {
        if (p.isEmpty()) return 0.0
        var pool = 0
        if (p.any { it.isLowerCase() }) pool += 26
        if (p.any { it.isUpperCase() }) pool += 26
        if (p.any { it.isDigit() }) pool += 10
        if (p.any { !it.isLetterOrDigit() }) pool += 32
        val unique = p.toSet().size.toDouble() / p.length
        return p.length * (ln(pool.coerceAtLeast(1).toDouble()) / ln(2.0)) * (0.5 + 0.5 * unique)
    }

    fun strength(p: String): Pair<String, Int> {
        val e = entropy(p)
        return when {
            p.isEmpty() -> "—" to 0
            e < 35 -> "Слабый" to 1
            e < 60 -> "Средний" to 2
            e < 90 -> "Надёжный" to 3
            else -> "Очень надёжный" to 4
        }
    }
}

private val strengthColors = listOf(Color.Gray, Color(0xFFE53935), Color(0xFFFFA000), Color(0xFF43A047), Color(0xFF1B5E20))

@Composable
fun StrengthMeter(p: String) {
    val (label, lvl) = PwGen.strength(p)
    Column {
        LinearProgressIndicator(progress = { lvl / 4f }, color = strengthColors[lvl], modifier = Modifier.fillMaxWidth())
        Text("Надёжность: $label (${PwGen.entropy(p).toInt()} бит)", style = MaterialTheme.typography.bodySmall, color = strengthColors[lvl])
    }
}

@Composable
fun PasswordsScreen() {
    val db by Repo.db.collectAsState()
    val encrypted by Repo.encrypted.collectAsState()
    val nav = LocalNav.current
    val ctx = LocalContext.current
    var query by remember { mutableStateOf("") }
    var group by remember { mutableStateOf<String?>(null) }
    var genOpen by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    var printAsk by remember { mutableStateOf(false) }
    val csvImport = rememberCsvImporter(CsvKind.PASSWORDS)
    val tagF = tagFilterOf(ItemType.PASSWORD)
    val all = db.passwords.alive()
    val groups = remember(db) { all.map { Groups.norm(it.group) }.filter { it.isNotBlank() }.distinct() }
    val list = all.filterTag(tagF).filter {
        (group == null || (group == NO_GROUP && it.group.isBlank()) || (group != NO_GROUP && Groups.inGroup(it.group, group!!))) &&
            (query.isBlank() || it.searchText().contains(query, true))
    }
    val grouped = list.groupBy { Groups.norm(it.group).ifBlank { "Без группы" } }.toSortedMap(String.CASE_INSENSITIVE_ORDER)

    val selection = rememberSelection()
    ModuleScaffold(
        "Пароли",
        selection = selection,
        selectionItems = { list.map { it.ref } },
        actions = {
            TagFilterAction(ItemType.PASSWORD)
            IconButton(onClick = { genOpen = true }) { Icon(Icons.Filled.Password, "Генератор паролей") }
            Box {
                IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Ещё") }
                DropdownMenu(menu, { menu = false }) {
                    DropdownMenuItem(text = { Text("Импорт из CSV…") }, leadingIcon = { Icon(Icons.Filled.TableChart, null) }, onClick = { menu = false; csvImport() })
                    DropdownMenuItem(text = { Text("Печать списка / PDF") }, leadingIcon = { Icon(Icons.Filled.Print, null) }, onClick = { menu = false; printAsk = true })
                }
            }
        },
        fab = { FloatingActionButton(onClick = { nav.go(Route.EditPassword(newId())) }) { Icon(Icons.Filled.Add, "Новая запись") } },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            if (!encrypted) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer),
                    modifier = Modifier.fillMaxWidth().padding(12.dp).clickable { nav.root(Route.Database) },
                ) {
                    Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Warning, null, tint = MaterialTheme.colorScheme.onErrorContainer)
                        Spacer(Modifier.width(10.dp))
                        Text("Файл базы не зашифрован. Установите мастер-пароль в разделе «База данных», чтобы зашифровать его (SQLCipher, AES-256).",
                            color = MaterialTheme.colorScheme.onErrorContainer, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            SearchBox(query, { query = it }, "Поиск записей")
            TagFilterBar(ItemType.PASSWORD)
            GroupBar(groups, group, { group = it }, counts = { g -> all.count { Groups.inGroup(it.group, g) } }, totalLabel = "Все (${all.size})",
                noGroupCount = if (groups.isEmpty()) 0 else all.count { it.group.isBlank() })
            if (list.isEmpty()) EmptyState(Icons.Filled.Key, "Записей нет")
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 88.dp)) {
                grouped.forEach { (g, grp) ->
                    stickyHeader(key = "g$g") {
                        Text(Groups.display(g), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold,
                            modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(horizontal = 16.dp, vertical = 4.dp))
                    }
                    items(grp.sortedBy { it.title.lowercase() }, key = { it.id }) { pw ->
                        ListItem(
                            leadingContent = { SelectionLeading(pw.ref) { SiteIcon(pw) } },
                            headlineContent = { Text(pw.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            supportingContent = { Column { Text(pw.login.ifBlank { pw.url }, maxLines = 1, overflow = TextOverflow.Ellipsis); ItemMeta(pw) } },
                            trailingContent = {
                                Row {
                                    if (pw.login.isNotBlank()) IconButton(onClick = { copyToClipboard(ctx, "Логин", pw.login) }) { Icon(Icons.Filled.Person, "Копировать логин") }
                                    IconButton(onClick = { copyToClipboard(ctx, "Пароль", pw.password, sensitive = true) }) { Icon(Icons.Filled.ContentCopy, "Копировать пароль") }
                                }
                            },
                            modifier = Modifier.selectableItem(pw.ref) { nav.go(Route.EditPassword(pw.id)) },
                        )
                    }
                }
            }
        }
    }
    if (genOpen) GeneratorDialog(onUse = null, onDismiss = { genOpen = false })
    if (printAsk) AlertDialog(
        onDismissRequest = { printAsk = false },
        title = { Text("Печать списка паролей") },
        text = { Text("Включить сами пароли в распечатку? Бумажная копия или PDF не защищены шифрованием.") },
        confirmButton = {
            Row {
                TextButton(shape = ButtonShape, onClick = { printAsk = false; printHtml(ctx, "Пароли", Reports.section(ItemType.PASSWORD, Repo.db.value.copy(passwords = list), withPasswords = true)) }) { Text("С паролями") }
                TextButton(shape = ButtonShape, onClick = { printAsk = false; printHtml(ctx, "Пароли", Reports.section(ItemType.PASSWORD, Repo.db.value.copy(passwords = list), withPasswords = false)) }) { Text("Без паролей") }
            }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = { printAsk = false }) { Text("Отмена") } },
    )
}

/** Значок сайта записи (если включена загрузка значков) или буква-аватар. */
@Composable
fun SiteIcon(pw: PasswordEntry) {
    val icon by produceState<androidx.compose.ui.graphics.ImageBitmap?>(null, pw.url) {
        value = Favicons.cached(pw.url)?.asImageBitmap() ?: if (Prefs.fetchIcons && pw.url.isNotBlank()) Favicons.load(pw.url)?.asImageBitmap() else null
    }
    val bmp = icon
    if (bmp != null) Box(Modifier.size(40.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant), contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Image(bmp, null, Modifier.size(26.dp))
    } else Avatar(pw.displayTitle().removePrefix("https://").removePrefix("www."))
}

@Composable
fun GeneratorDialog(onUse: ((String) -> Unit)?, onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    var len by remember { mutableFloatStateOf(16f) }
    var upper by remember { mutableStateOf(true) }
    var lower by remember { mutableStateOf(true) }
    var digits by remember { mutableStateOf(true) }
    var symbols by remember { mutableStateOf(true) }
    var noAmb by remember { mutableStateOf(true) }
    var seed by remember { mutableIntStateOf(0) }
    val pw = remember(len.toInt(), upper, lower, digits, symbols, noAmb, seed) { PwGen.generate(len.toInt(), upper, lower, digits, symbols, noAmb) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Генератор паролей") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                SelectionContainerText(pw)
                StrengthMeter(pw)
                Text("Длина: ${len.toInt()}")
                Slider(len, { len = it }, valueRange = 6f..64f)
                CheckRow("Заглавные A–Z", upper) { upper = it }
                CheckRow("Строчные a–z", lower) { lower = it }
                CheckRow("Цифры 0–9", digits) { digits = it }
                CheckRow("Символы !@#…", symbols) { symbols = it }
                CheckRow("Исключить похожие (Il1O0)", noAmb) { noAmb = it }
            }
        },
        confirmButton = {
            Row {
                IconButton(onClick = { seed++ }) { Icon(Icons.Filled.Refresh, "Ещё") }
                IconButton(onClick = { copyToClipboard(ctx, "Пароль", pw, sensitive = true) }) { Icon(Icons.Filled.ContentCopy, "Копировать") }
                if (onUse != null) TextButton(shape = ButtonShape, onClick = { onUse(pw); onDismiss() }) { Text("Использовать") }
            }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
}

@Composable
private fun SelectionContainerText(pw: String) {
    androidx.compose.foundation.text.selection.SelectionContainer {
        Text(pw, fontFamily = FontFamily.Monospace, fontSize = 18.sp, fontWeight = FontWeight.Bold,
            modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant).padding(10.dp))
    }
}

@Composable
private fun CheckRow(text: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().clickable { onChange(!checked) }, verticalAlignment = Alignment.CenterVertically) {
        Checkbox(checked, onChange); Text(text)
    }
}

@Composable
fun PasswordEditor(id: String) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val db by Repo.db.collectAsState()
    val existing = remember { Repo.db.value.passwords.find { it.id == id } }
    var pw by remember { mutableStateOf(existing ?: PasswordEntry(id = id, links = NewItemLinks.of(id), tags = NewItemLinks.tagsOf(id), password = PwGen.generate(16, true, true, true, true, true))) }
    var show by remember { mutableStateOf(existing == null) }
    var gen by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    val groups = remember(db) { db.passwords.alive().map { it.group }.filter { it.isNotBlank() }.distinct().sorted() }
    fun valid() = pw.title.isNotBlank() || pw.login.isNotBlank() || pw.url.isNotBlank() || existing != null
    fun save() { if (valid() && pw != existing) Repo.save(pw.copy(modified = now())) }
    fun close() { save(); nav.back() }

    EditorScaffold(
        if (existing == null) "Новая запись" else "Пароль", onBack = { close() }, onSave = { close() },
        menu = { closeMenu ->
            DropdownShareItem({ pw }, closeMenu)
            DropdownMenuItem(text = { Text("Дублировать") }, leadingIcon = { Icon(Icons.Filled.ContentCopy, null) }, onClick = {
                closeMenu(); save()
                val c = pw.copy(id = newId(), title = pw.title + " (копия)", links = emptyList(), attachments = Repo.cloneAttachments(pw.attachments), modified = now())
                Repo.save(c); nav.replace(Route.EditPassword(c.id))
            })
            DropdownTemplateItems({ pw }, { t -> pw = (t as PasswordEntry).let { if (it.password.isBlank()) it.copy(password = pw.password) else it } }, closeMenu)
            DropdownMenuItem(text = { Text("Отменить изменения") }, leadingIcon = { Icon(Icons.Filled.Undo, null) }, onClick = { closeMenu(); nav.back() })
            if (existing != null) DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { closeMenu(); confirmDelete = true })
        },
    ) {
        Field(pw.title, { pw = pw.copy(title = it) }, "Название", leading = Icons.Filled.Bookmark)
        if (existing == null) TemplateChip(pw) { t -> pw = (t as PasswordEntry).let { if (it.password.isBlank()) it.copy(password = pw.password) else it } }
        Field(pw.login, { pw = pw.copy(login = it) }, "Логин / e-mail", leading = Icons.Filled.Person,
            trailing = { IconButton(onClick = { copyToClipboard(ctx, "Логин", pw.login) }) { Icon(Icons.Filled.ContentCopy, "Копировать") } })
        Field(
            pw.password, { pw = pw.copy(password = it) }, "Пароль", leading = Icons.Filled.Key,
            visual = if (show) VisualTransformation.None else PasswordVisualTransformation(),
            keyboard = KeyboardOptions(keyboardType = KeyboardType.Password),
            trailing = {
                Row {
                    IconButton(onClick = { show = !show }) { Icon(if (show) Icons.Filled.VisibilityOff else Icons.Filled.Visibility, "Показать") }
                    IconButton(onClick = { copyToClipboard(ctx, "Пароль", pw.password, sensitive = true) }) { Icon(Icons.Filled.ContentCopy, "Копировать") }
                }
            },
        )
        StrengthMeter(pw.password)
        OutlinedButton(shape = ButtonShape, onClick = { gen = true }) { Icon(Icons.Filled.Password, null); Spacer(Modifier.width(6.dp)); Text("Сгенерировать пароль") }
        Field(pw.url, { pw = pw.copy(url = it) }, "Адрес сайта (URL)", leading = Icons.Filled.Language,
            keyboard = KeyboardOptions(keyboardType = KeyboardType.Uri),
            trailing = { if (pw.url.isNotBlank()) IconButton(onClick = { openUrl(ctx, pw.url) }) { Icon(Icons.Filled.OpenInNew, "Открыть") } })
        GroupField(pw.group, { pw = pw.copy(group = it) }, groups)
        MarkdownEditor(pw.notes, { pw = pw.copy(notes = it) }, "Заметки", minLines = 3, attachments = pw.attachments)
        AttachmentsSection(pw.attachments) { pw = pw.copy(attachments = it); save() }
        TagsField(pw.tags) { pw = pw.copy(tags = it) }
        LinksSection(pw.ref, pw.links, { pw = pw.copy(links = it) }, beforeOpen = { save() })
        if (existing != null && now() - existing.modified > 365 * Fmt.DAY) Text(
            "⚠ Запись не менялась больше года — возможно, пора сменить пароль.",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error,
        )
        if (existing != null) Text("Изменено: ${Fmt.dateTime(pw.modified)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    if (gen) GeneratorDialog(onUse = { pw = pw.copy(password = it); show = true }, onDismiss = { gen = false })
    if (confirmDelete) ConfirmDialog("Удалить запись?", "Запись будет перемещена в корзину.", "Удалить", onConfirm = { Repo.delete(pw.ref); nav.back() }, onDismiss = { confirmDelete = false })
}
