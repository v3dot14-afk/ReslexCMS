@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)

package io.github.reslex.pim.ui.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import java.time.LocalDate
import java.time.Period
import io.github.reslex.pim.ui.theme.ButtonShape

@Composable
fun ContactsScreen() {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    val ctx = LocalContext.current
    var query by remember { mutableStateOf("") }
    var group by remember { mutableStateOf<String?>(null) } // null = все, "★" = избранное
    var menu by remember { mutableStateOf(false) }
    var sortByLast by remember { mutableStateOf(false) }
    var dupDialog by remember { mutableStateOf(false) }
    var mergeDialog by remember { mutableStateOf(false) }
    var labelsDialog by remember { mutableStateOf<Boolean?>(null) } // false — наклейки, true — конверты
    val csvImport = rememberCsvImporter(CsvKind.CONTACTS)
    val tagF = tagFilterOf(ItemType.CONTACT)
    val all = db.contacts.alive()
    val groups = remember(db) { all.map { it.group }.filter { it.isNotBlank() }.distinct().sorted() }

    val phoneImport = rememberPhoneContactsImporter()
    val selection = rememberSelection()

    val list = all.filterTag(tagF).filter {
        (group == null || (group == "★" && it.favorite) || (group == NO_GROUP && it.group.isBlank()) || (group != "★" && group != NO_GROUP && Groups.inGroup(it.group, group!!))) &&
            (query.isBlank() || it.searchText().contains(query, true))
    }.sortedWith(compareBy({ !it.favorite || group != null }, { sortKey(it, sortByLast) }))

    ModuleScaffold(
        "Контакты",
        selection = selection,
        selectionItems = { list.map { it.ref } },
        actions = {
            TagFilterAction(ItemType.CONTACT)
            Box {
                IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Ещё") }
                DropdownMenu(menu, { menu = false }) {
                    DropdownMenuItem(text = { Text(if (sortByLast) "Сортировать по имени" else "Сортировать по фамилии") }, leadingIcon = { Icon(Icons.Filled.SortByAlpha, null) }, onClick = { sortByLast = !sortByLast; menu = false })
                    DropdownMenuItem(text = { Text("Импорт из телефонной книги") }, leadingIcon = { Icon(Icons.Filled.PhoneAndroid, null) }, onClick = { menu = false; phoneImport() })
                    DropdownMenuItem(text = { Text("Импорт из CSV…") }, leadingIcon = { Icon(Icons.Filled.TableChart, null) }, onClick = { menu = false; csvImport() })
                    DropdownMenuItem(text = { Text("Найти дубликаты") }, leadingIcon = { Icon(Icons.Filled.MergeType, null) }, onClick = { menu = false; dupDialog = true })
                    HorizontalDivider()
                    DropdownMenuItem(text = { Text("Слияние: письма по шаблону (${list.size})") }, leadingIcon = { Icon(Icons.Filled.Drafts, null) }, onClick = { menu = false; mergeDialog = true })
                    DropdownMenuItem(text = { Text("Печать наклеек") }, leadingIcon = { Icon(Icons.Filled.Label, null) }, onClick = { menu = false; labelsDialog = false })
                    DropdownMenuItem(text = { Text("Печать конвертов") }, leadingIcon = { Icon(Icons.Filled.Email, null) }, onClick = { menu = false; labelsDialog = true })
                    DropdownMenuItem(text = { Text("Печать списка / PDF") }, leadingIcon = { Icon(Icons.Filled.Print, null) }, onClick = {
                        menu = false
                        printHtml(ctx, "Контакты", Reports.section(ItemType.CONTACT, Repo.db.value.copy(contacts = list)))
                    })
                    val groupEmails = list.flatMap { c -> c.emails.map { it.value } }.filter { it.isNotBlank() }.distinct()
                    if (groupEmails.isNotEmpty()) DropdownMenuItem(
                        text = { Text(if (group == null) "Письмо всем в списке (${groupEmails.size})" else "Письмо группе (${groupEmails.size})") },
                        leadingIcon = { Icon(Icons.Filled.Email, null) },
                        onClick = { menu = false; sendMail(ctx, groupEmails.joinToString(","), "", "", "") },
                    )
                }
            }
        },
        fab = { FloatingActionButton(onClick = { nav.go(Route.EditContact(newId())) }) { Icon(Icons.Filled.PersonAdd, "Новый контакт") } },
    ) { p ->
        Column(Modifier.padding(p).fillMaxSize()) {
            SearchBox(query, { query = it }, "Поиск контактов")
            TagFilterBar(ItemType.CONTACT)
            GroupBar(groups, group, { group = it }, counts = { g -> all.count { Groups.inGroup(it.group, g) } }, totalLabel = "Все (${all.size})",
                showFavorites = true, noGroupCount = if (groups.isEmpty()) 0 else all.count { it.group.isBlank() })
            if (list.isEmpty()) EmptyState(Icons.Filled.Contacts, "Контактов нет")
            val favs = if (group == null && query.isBlank()) list.filter { it.favorite } else emptyList()
            val rest = list - favs.toSet()
            val byLetter = rest.groupBy { sortKey(it, sortByLast).take(1).uppercase().ifBlank { "#" } }.toSortedMap()
            if (dupDialog) DuplicatesDialog { dupDialog = false }
            if (mergeDialog) MailMergeDialog(list) { mergeDialog = false }
            labelsDialog?.let { env -> LabelsDialog(list, env) { labelsDialog = null } }
            LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 88.dp)) {
                if (favs.isNotEmpty()) {
                    stickyHeader(key = "fav") { LetterHeader("★ Избранные") }
                    items(favs, key = { "f" + it.id }) { ContactRow(it) }
                }
                byLetter.forEach { (letter, cs) ->
                    stickyHeader(key = "h$letter") { LetterHeader(letter) }
                    items(cs, key = { it.id }) { ContactRow(it) }
                }
            }
        }
    }
}

private fun sortKey(c: Contact, byLast: Boolean) =
    (if (byLast && c.lastName.isNotBlank()) c.lastName + " " + c.firstName else c.displayTitle()).lowercase()

@Composable
private fun LetterHeader(text: String) {
    Text(
        text, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold,
        modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(horizontal = 16.dp, vertical = 4.dp),
    )
}

@Composable
private fun ContactRow(c: Contact) {
    val nav = LocalNav.current
    val ctx = LocalContext.current
    ListItem(
        leadingContent = { SelectionLeading(c.ref) { Avatar(c.displayTitle()) } },
        headlineContent = { Text(c.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
        supportingContent = {
            val s = listOf(listOf(c.jobTitle, c.company).filter { it.isNotBlank() }.joinToString(", "), c.phones.firstOrNull()?.value ?: c.emails.firstOrNull()?.value ?: "")
                .filter { it.isNotBlank() }.joinToString(" · ")
            Column {
                if (s.isNotBlank()) Text(s, maxLines = 1, overflow = TextOverflow.Ellipsis)
                ItemMeta(c)
            }
        },
        trailingContent = {
            c.phones.firstOrNull()?.let { ph -> IconButton(onClick = { dial(ctx, ph.value) }) { Icon(Icons.Filled.Call, "Позвонить", tint = MaterialTheme.colorScheme.secondary) } }
        },
        modifier = Modifier.selectableItem(c.ref) { nav.go(Route.ViewContact(c.id)) },
    )
}

@Composable
fun ContactView(id: String) {
    val db by Repo.db.collectAsState()
    val nav = LocalNav.current
    val ctx = LocalContext.current
    val c = db.contacts.find { it.id == id }
    var confirmDelete by remember { mutableStateOf(false) }
    if (c == null) {
        EditorScaffold("Контакт", onBack = { nav.back() }) { EmptyState(Icons.Filled.PersonOff, "Контакт не найден") }
        return
    }

    EditorScaffold(
        "Контакт", onBack = { nav.back() },
        actions = {
            IconButton(onClick = { Repo.save(c.copy(favorite = !c.favorite)) }) { Icon(if (c.favorite) Icons.Filled.Star else Icons.Filled.StarBorder, "Избранное") }
            IconButton(onClick = { nav.go(Route.EditContact(c.id)) }) { Icon(Icons.Filled.Edit, "Изменить") }
        },
        menu = { close ->
            DropdownShareItem({ c }, close)
            DropdownMenuItem(text = { Text("Новое событие") }, leadingIcon = { Icon(Icons.Filled.Event, null) }, onClick = {
                close(); val st = nextHour(); val e = Event(title = "Встреча: ${c.displayTitle()}", start = st, end = st + Fmt.HOUR, links = listOf(c.ref), reminderMin = Prefs.defaultReminder)
                Repo.save(e); nav.go(Route.EditEvent(e.id))
            })
            DropdownMenuItem(text = { Text("Новая задача") }, leadingIcon = { Icon(Icons.Filled.TaskAlt, null) }, onClick = {
                close(); val t = TaskItem(title = "Связаться: ${c.displayTitle()}", links = listOf(c.ref)); Repo.save(t); nav.go(Route.EditTask(t.id))
            })
            DropdownPrintItem({ c }, close)
            DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { close(); confirmDelete = true })
        },
    ) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Avatar(c.displayTitle(), 88.dp)
            Spacer(Modifier.height(8.dp))
            Text(c.displayTitle(), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            val job = listOf(c.jobTitle, c.company).filter { it.isNotBlank() }.joinToString(", ")
            if (job.isNotBlank()) Text(job, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (c.group.isNotBlank()) AssistChip(onClick = {}, label = { Text(Groups.display(c.group)) }, leadingIcon = { Icon(Icons.Filled.Group, null, Modifier.size(16.dp)) })
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            val ph = c.phones.firstOrNull()?.value; val em = c.emails.firstOrNull()?.value
            ActionBtn(Icons.Filled.Call, "Звонок", ph != null) { dial(ctx, ph!!) }
            ActionBtn(Icons.Filled.Sms, "SMS", ph != null) { sms(ctx, ph!!) }
            ActionBtn(Icons.Filled.Email, "Письмо", em != null) { sendMail(ctx, em!!, "", "", "") }
            ActionBtn(Icons.Filled.Map, "Карта", c.address.isNotBlank()) { openMap(ctx, c.address) }
        }
        if (c.phones.isNotEmpty()) SectionTitle("Телефоны")
        c.phones.forEach { p -> InfoRow(Icons.Filled.Phone, p.value, p.label, onClick = { dial(ctx, p.value) }) { IconButton(onClick = { sms(ctx, p.value) }) { Icon(Icons.Filled.Sms, "SMS") } } }
        if (c.emails.isNotEmpty()) SectionTitle("Электронная почта")
        c.emails.forEach { e -> InfoRow(Icons.Filled.Email, e.value, e.label, onClick = { sendMail(ctx, e.value, "", "", "") }) { IconButton(onClick = { copyToClipboard(ctx, "E-mail", e.value) }) { Icon(Icons.Filled.ContentCopy, "Копировать") } } }
        if (c.address.isNotBlank() || c.website.isNotBlank() || c.birthday > 0) SectionTitle("Сведения")
        if (c.address.isNotBlank()) InfoRow(Icons.Filled.Place, c.address, "Адрес", onClick = { openMap(ctx, c.address) })
        if (c.website.isNotBlank()) InfoRow(Icons.Filled.Language, c.website, "Веб-сайт", onClick = { openUrl(ctx, c.website) })
        if (c.birthday > 0) {
            val b = Fmt.ld(c.birthday)
            val age = Period.between(b, LocalDate.now()).years
            InfoRow(Icons.Filled.Cake, Fmt.dayMonth(b) + " " + b.year, "День рождения" + if (age in 1..120) " · $age лет" else "", onClick = {})
        }
        if (c.custom.isNotEmpty()) SectionTitle("Дополнительные поля")
        c.custom.forEach { f -> InfoRow(Icons.Filled.Info, f.value, f.label, onClick = { copyToClipboard(ctx, f.label, f.value) }) }
        if (c.notes.isNotBlank()) {
            SectionTitle("Заметки")
            parseMarkdown(c.notes).forEach { b -> MdBlockView(b, { line -> Repo.save(c.copy(notes = toggleCheckLine(c.notes, line))) }, c.attachments) }
        }
        AttachmentsSection(c.attachments) { Repo.save(c.copy(attachments = it)) }
        TagsField(c.tags) { Repo.save(c.copy(tags = it)) }
        LinksSection(c.ref, c.links, { Repo.save(c.copy(links = it)) }, beforeOpen = {})
    }
    if (confirmDelete) ConfirmDialog("Удалить контакт?", "Контакт будет перемещён в корзину.", "Удалить", onConfirm = { Repo.delete(c.ref); nav.back() }, onDismiss = { confirmDelete = false })
}

@Composable
private fun ActionBtn(icon: ImageVector, label: String, enabled: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        FilledTonalIconButton(shape = ButtonShape, onClick = onClick, enabled = enabled) { Icon(icon, label) }
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
private fun InfoRow(icon: ImageVector, value: String, label: String, onClick: () -> Unit, trailing: @Composable (() -> Unit)? = null) {
    ListItem(
        leadingContent = { Icon(icon, null, tint = MaterialTheme.colorScheme.primary) },
        headlineContent = { Text(value) },
        supportingContent = { if (label.isNotBlank()) Text(label) },
        trailingContent = trailing,
        modifier = Modifier.clickable(onClick = onClick),
    )
}

@Composable
fun ContactEditor(id: String) {
    val nav = LocalNav.current
    val db by Repo.db.collectAsState()
    val existing = remember { Repo.db.value.contacts.find { it.id == id } }
    var c by remember { mutableStateOf(existing ?: Contact(id = id, links = NewItemLinks.of(id), tags = NewItemLinks.tagsOf(id), phones = listOf(LV("Мобильный", "")), emails = listOf(LV("Личный", "")))) }
    val groups = remember(db) { db.contacts.alive().map { it.group }.filter { it.isNotBlank() }.distinct().sorted() }
    fun cleaned() = c.copy(phones = c.phones.filter { it.value.isNotBlank() }, emails = c.emails.filter { it.value.isNotBlank() }, custom = c.custom.filter { it.value.isNotBlank() || it.label.isNotBlank() }, modified = now())
    fun valid() = cleaned().displayTitle() != "(без имени)"
    fun save() { if (valid()) Repo.save(cleaned()) }
    fun close() {
        save()
        nav.back()
        if (existing == null && valid() && nav.current !is Route.ViewContact) nav.go(Route.ViewContact(c.id))
    }

    EditorScaffold(if (existing == null) "Новый контакт" else "Изменить контакт", onBack = { close() }, onSave = { close() },
        menu = { closeMenu ->
            DropdownTemplateItems({ c }, { c = it as Contact }, closeMenu)
            DropdownMenuItem(text = { Text("Отменить изменения") }, leadingIcon = { Icon(Icons.Filled.Undo, null) }, onClick = { closeMenu(); nav.back() })
        }) {
        if (existing == null) TemplateChip(c) { c = it as Contact }
        Field(c.firstName, { c = c.copy(firstName = it) }, "Имя", leading = Icons.Filled.Person)
        Field(c.middleName, { c = c.copy(middleName = it) }, "Отчество")
        Field(c.lastName, { c = c.copy(lastName = it) }, "Фамилия")
        Field(c.company, { c = c.copy(company = it) }, "Компания", leading = Icons.Filled.Business)
        Field(c.jobTitle, { c = c.copy(jobTitle = it) }, "Должность")

        SectionTitle("Телефоны")
        LvList(c.phones, listOf("Мобильный", "Рабочий", "Домашний", "Факс", "Другой"), KeyboardType.Phone, "Номер") { c = c.copy(phones = it) }
        SectionTitle("Электронная почта")
        LvList(c.emails, listOf("Личный", "Рабочий", "Другой"), KeyboardType.Email, "E-mail") { c = c.copy(emails = it) }

        SectionTitle("Сведения")
        Field(c.address, { c = c.copy(address = it) }, "Адрес", singleLine = false, leading = Icons.Filled.Place)
        Field(c.website, { c = c.copy(website = it) }, "Веб-сайт", leading = Icons.Filled.Language, keyboard = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Uri))
        DateTimeField("День рождения", c.birthday, { c = c.copy(birthday = it) }, withTime = false, clearable = true)
        GroupField(c.group, { c = c.copy(group = it) }, groups)
        SwitchRow("Избранный контакт", c.favorite, { c = c.copy(favorite = it) })

        SectionTitle("Пользовательские поля")
        c.custom.forEachIndexed { i, f ->
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(f.label, { v -> c = c.copy(custom = c.custom.toMutableList().also { it[i] = f.copy(label = v) }) }, label = { Text("Поле") }, singleLine = true, modifier = Modifier.weight(0.4f))
                OutlinedTextField(f.value, { v -> c = c.copy(custom = c.custom.toMutableList().also { it[i] = f.copy(value = v) }) }, label = { Text("Значение") }, singleLine = true, modifier = Modifier.weight(0.6f))
                IconButton(onClick = { c = c.copy(custom = c.custom.filterIndexed { j, _ -> j != i }) }) { Icon(Icons.Filled.RemoveCircleOutline, "Удалить") }
            }
        }
        TextButton(shape = ButtonShape, onClick = { c = c.copy(custom = c.custom + LV("", "")) }) { Icon(Icons.Filled.Add, null); Text("Добавить поле") }

        MarkdownEditor(c.notes, { c = c.copy(notes = it) }, "Заметки", minLines = 3, onAttach = { a -> c = c.copy(attachments = c.attachments + a) }, attachments = c.attachments)
        AttachmentsSection(c.attachments) { c = c.copy(attachments = it); save() }
        TagsField(c.tags) { c = c.copy(tags = it) }
        LinksSection(c.ref, c.links, { c = c.copy(links = it) }, beforeOpen = { save() })
    }
}

@Composable
private fun LvList(list: List<LV>, labels: List<String>, kb: KeyboardType, hint: String, onChange: (List<LV>) -> Unit) {
    list.forEachIndexed { i, lv ->
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            val idx = labels.indexOf(lv.label).let { if (it < 0) labels.lastIndex else it }
            Dropdown("Тип", labels, idx, { j -> onChange(list.toMutableList().also { it[i] = lv.copy(label = labels[j]) }) }, Modifier.weight(0.4f))
            OutlinedTextField(
                lv.value, { v -> onChange(list.toMutableList().also { it[i] = lv.copy(value = v) }) }, label = { Text(hint) }, singleLine = true,
                keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = kb), modifier = Modifier.weight(0.6f),
            )
            IconButton(onClick = { onChange(list.filterIndexed { j, _ -> j != i }) }) { Icon(Icons.Filled.RemoveCircleOutline, "Удалить") }
        }
    }
    TextButton(shape = ButtonShape, onClick = { onChange(list + LV(labels.first(), "")) }) { Icon(Icons.Filled.Add, null); Text("Добавить") }
}

// ---------------- Поиск и объединение дубликатов ----------------

private fun normName(c: Contact) = c.fullName.lowercase().replace("ё", "е").split(' ').filter { it.isNotBlank() }.sorted().joinToString(" ")
private fun normPhone(p: String) = p.filter { it.isDigit() }.takeLast(10)

/** Группы похожих контактов: одинаковое имя, телефон или e-mail. */
fun findDuplicates(list: List<Contact>): List<List<Contact>> {
    val parent = HashMap<String, String>()
    fun find(x: String): String { var r = x; while (parent[r] != null && parent[r] != r) r = parent[r]!!; return r }
    fun union(a: String, b: String) { val ra = find(a); val rb = find(b); if (ra != rb) parent[ra] = rb }
    list.forEach { parent[it.id] = it.id }
    val keys = HashMap<String, String>()
    list.forEach { c ->
        val ks = buildList {
            normName(c).takeIf { it.length > 2 }?.let { add("n:$it") }
            c.phones.map { normPhone(it.value) }.filter { it.length >= 7 }.forEach { add("p:$it") }
            c.emails.map { it.value.trim().lowercase() }.filter { it.contains('@') }.forEach { add("e:$it") }
        }
        ks.forEach { k -> val o = keys[k]; if (o == null) keys[k] = c.id else union(c.id, o) }
    }
    return list.groupBy { find(it.id) }.values.filter { it.size > 1 }
}

/** Объединить контакты в первый: поля дополняются, остальные — в корзину. */
fun mergeContacts(group: List<Contact>) {
    val main = group.first()
    var m = main
    group.drop(1).forEach { o ->
        m = m.copy(
            firstName = m.firstName.ifBlank { o.firstName }, middleName = m.middleName.ifBlank { o.middleName }, lastName = m.lastName.ifBlank { o.lastName },
            company = m.company.ifBlank { o.company }, jobTitle = m.jobTitle.ifBlank { o.jobTitle },
            phones = (m.phones + o.phones).distinctBy { normPhone(it.value) },
            emails = (m.emails + o.emails).distinctBy { it.value.trim().lowercase() },
            address = m.address.ifBlank { o.address }, website = m.website.ifBlank { o.website },
            birthday = if (m.birthday != 0L) m.birthday else o.birthday, group = m.group.ifBlank { o.group },
            notes = listOf(m.notes, o.notes).filter { it.isNotBlank() }.distinct().joinToString("\n\n"),
            custom = (m.custom + o.custom).distinct(), favorite = m.favorite || o.favorite,
            tags = (m.tags + o.tags).distinctBy { tagKey(it) }, links = (m.links + o.links).distinct().filter { it != m.ref && it != o.ref },
            attachments = m.attachments + o.attachments,
        )
    }
    // вложения переходят к основному контакту: сначала убираем их у остальных
    group.drop(1).forEach { o -> Repo.save(o.copy(attachments = emptyList())); Repo.delete(o.ref) }
    Repo.save(m.copy(modified = now()))
}

@Composable
private fun DuplicatesDialog(onDismiss: () -> Unit) {
    val db by Repo.db.collectAsState()
    val ctx = LocalContext.current
    val groups = remember(db) { findDuplicates(db.contacts.alive()) }
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Filled.MergeType, null) },
        title = { Text("Дубликаты контактов") },
        text = {
            LazyColumn(Modifier.heightIn(max = 420.dp)) {
                if (groups.isEmpty()) item { Text("Похожих контактов не найдено.") }
                items(groups, key = { g -> g.joinToString { it.id } }) { g ->
                    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        g.forEach { c ->
                            Text(c.displayTitle(), fontWeight = FontWeight.Medium)
                            Text(listOf(c.phones.firstOrNull()?.value, c.emails.firstOrNull()?.value).filterNotNull().joinToString(" · "),
                                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        TextButton(shape = ButtonShape, onClick = { mergeContacts(g); toast(ctx, "Контакты объединены") }) { Text("Объединить (${g.size})") }
                        HorizontalDivider()
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
}
