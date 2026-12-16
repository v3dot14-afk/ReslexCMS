package com.epim.android.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.epim.android.data.*
import com.epim.android.ui.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import com.epim.android.ui.theme.ButtonShape

// ---------------- Синхронизация по Wi-Fi ----------------

@Composable
fun WifiSyncDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var mode by remember { mutableIntStateOf(0) } // 0 выбор, 1 ожидание, 2 подключение
    var pin by remember { mutableStateOf("") }
    var running by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf<String?>(null) }
    var manualHost by remember { mutableStateOf("") }
    var selected by remember { mutableStateOf<WifiSync.Peer?>(null) }
    val status by WifiSync.status.collectAsState()
    val peers by WifiSync.peers.collectAsState()
    val addrs = remember { WifiSync.localAddresses() }

    DisposableEffect(Unit) {
        WifiSync.status.value = ""
        onDispose { WifiSync.stop(ctx); WifiSync.stopDiscovery(ctx) }
    }

    AlertDialog(
        onDismissRequest = { if (!running) onDismiss() },
        icon = { Icon(Icons.Filled.Wifi, null) },
        title = { Text("Синхронизация по Wi-Fi") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                when (mode) {
                    0 -> {
                        Text("Два телефона в одной сети Wi-Fi обмениваются базами напрямую, без интернета и облака. После синхронизации на обоих будут одинаковые данные: новые элементы добавятся, у изменённых останется более свежая версия.",
                            style = MaterialTheme.typography.bodySmall)
                        if (addrs.isEmpty()) Text("⚠ Нет подключения к локальной сети.", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                        if (Repo.encrypted.value) Text("🔒 На обоих телефонах должен быть одинаковый мастер-пароль.", style = MaterialTheme.typography.bodySmall)
                        Button(shape = ButtonShape, onClick = {
                            mode = 1; pin = WifiSync.newPin(); running = true; result = null
                            scope.launch {
                                runCatching { WifiSync.host(ctx, pin) }
                                    .onSuccess { result = "Синхронизация завершена. Получено и обновлено элементов: $it" }
                                    .onFailure { result = "Ошибка: " + (it.message ?: it.javaClass.simpleName) }
                                running = false
                            }
                        }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Filled.WifiTethering, null); Spacer(Modifier.width(6.dp)); Text("Ждать подключения") }
                        OutlinedButton(shape = ButtonShape, onClick = { mode = 2; WifiSync.startDiscovery(ctx) }, modifier = Modifier.fillMaxWidth()) {
                            Icon(Icons.Filled.Search, null); Spacer(Modifier.width(6.dp)); Text("Подключиться к телефону")
                        }
                        if (Prefs.lastWifiSync > 0) Text("Последняя синхронизация: ${Fmt.dateTime(Prefs.lastWifiSync)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    1 -> {
                        Text("На втором телефоне откройте «База данных» → «Синхронизация по Wi-Fi» → «Подключиться» и введите PIN:", style = MaterialTheme.typography.bodySmall)
                        Text(pin.chunked(3).joinToString(" "), fontSize = 36.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, modifier = Modifier.align(Alignment.CenterHorizontally))
                        val port = WifiSync.port()
                        Text("Устройство: ${WifiSync.deviceName()}" + (if (port > 0 && addrs.isNotEmpty()) "\nАдрес: ${addrs.first()}:$port" else ""), style = MaterialTheme.typography.bodySmall)
                    }
                    2 -> {
                        Text("Телефоны в сети:", style = MaterialTheme.typography.labelLarge)
                        if (peers.isEmpty()) Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp); Spacer(Modifier.width(8.dp))
                            Text("Поиск… На другом телефоне нажмите «Ждать подключения».", style = MaterialTheme.typography.bodySmall)
                        }
                        peers.forEach { p ->
                            Row(Modifier.fillMaxWidth().clickable { selected = p; manualHost = "${p.host}:${p.port}" }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                                RadioButton(selected == p, { selected = p; manualHost = "${p.host}:${p.port}" })
                                Column { Text(p.name); Text("${p.host}:${p.port}", style = MaterialTheme.typography.bodySmall) }
                            }
                        }
                        OutlinedTextField(manualHost, { manualHost = it.trim(); selected = null }, label = { Text("Адрес вручную (IP:порт)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(pin, { pin = it.filter { c -> c.isDigit() }.take(6) }, label = { Text("PIN с другого телефона") }, singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword), modifier = Modifier.fillMaxWidth())
                        Button(shape = ButtonShape, 
                            enabled = !running && pin.length == 6 && manualHost.contains(':'),
                            onClick = {
                                val host = manualHost.substringBeforeLast(':'); val port = manualHost.substringAfterLast(':').toIntOrNull() ?: 0
                                running = true; result = null
                                scope.launch {
                                    runCatching { WifiSync.connect(ctx, host, port, pin) }
                                        .onSuccess { result = "Синхронизация завершена. Получено и обновлено элементов: $it" }
                                        .onFailure { result = "Ошибка: " + (it.message ?: it.javaClass.simpleName) }
                                    running = false
                                }
                            },
                            modifier = Modifier.fillMaxWidth(),
                        ) { Icon(Icons.Filled.Sync, null); Spacer(Modifier.width(6.dp)); Text("Синхронизировать") }
                    }
                }
                if (status.isNotEmpty() && mode != 0) Row(verticalAlignment = Alignment.CenterVertically) {
                    if (running) { CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp); Spacer(Modifier.width(8.dp)) }
                    Text(status, style = MaterialTheme.typography.bodySmall)
                }
                result?.let { Text(it, color = if (it.startsWith("Ошибка")) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold) }
            }
        },
        confirmButton = {
            TextButton(shape = ButtonShape, onClick = { WifiSync.stop(ctx); WifiSync.stopDiscovery(ctx); onDismiss() }) { Text(if (running) "Отменить" else "Закрыть") }
        },
        dismissButton = if (mode != 0 && !running) ({ TextButton(shape = ButtonShape, onClick = { mode = 0; result = null; WifiSync.stopDiscovery(ctx) }) { Text("Назад") } }) else null,
    )
}

// ---------------- Архиватор ----------------

@Composable
fun ArchiveDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val opts = listOf(1 to "Старше 1 месяца", 3 to "Старше 3 месяцев", 6 to "Старше 6 месяцев", 12 to "Старше 1 года", 24 to "Старше 2 лет")
    var period by remember { mutableIntStateOf(2) }
    var events by remember { mutableStateOf(true) }
    var tasks by remember { mutableStateOf(true) }
    var trash by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    val before = Fmt.ms(LocalDate.now(Fmt.zone).minusMonths(opts[period].first.toLong()))
    val d = Repo.db.value
    val evN = d.events.count { e -> e.isAlive && if (e.recurrence == Recurrence.NONE) maxOf(e.end, e.start) < before else e.recurUntil in 1 until before }
    val tN = d.tasks.count { it.isAlive && it.done && it.completedAt in 1 until before }
    val trN = d.all().count { !it.isAlive }
    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        icon = { Icon(Icons.Filled.Archive, null) },
        title = { Text("Архивировать старые данные") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Как архиватор EssentialPIM: прошедшие события и давно выполненные задачи переносятся в отдельную базу «${Repo.archiveName()}» (с тем же паролем). Текущая база станет легче, а архив можно открыть в любой момент в разделе «База данных».",
                    style = MaterialTheme.typography.bodySmall)
                Dropdown("Период", opts.map { it.second }, period, { period = it })
                SwitchRow("Прошедшие события ($evN)", events, { events = it })
                SwitchRow("Выполненные задачи ($tN)", tasks, { tasks = it })
                SwitchRow("Содержимое корзины ($trN)", trash, { trash = it })
                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            TextButton(shape = ButtonShape, enabled = !busy && (events || tasks || trash), onClick = {
                busy = true
                scope.launch {
                    runCatching { Repo.archiveOld(before, events, tasks, trash) }
                        .onSuccess { n -> toast(ctx, if (n == 0) "Нечего архивировать" else "Перенесено в архив: $n"); onDismiss() }
                        .onFailure { toast(ctx, "Ошибка: ${it.message}") }
                    busy = false
                }
            }) { Text("Архивировать") }
        },
        dismissButton = { TextButton(shape = ButtonShape, enabled = !busy, onClick = onDismiss) { Text("Отмена") } },
    )
}

// ---------------- Дубликаты во всех модулях ----------------

@Composable
fun DuplicatesAllDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val db by Repo.db.collectAsState()
    var types by remember { mutableStateOf(setOf(ItemType.EVENT, ItemType.TASK, ItemType.NOTE, ItemType.PASSWORD, ItemType.CONTACT)) }
    val groups = remember(db, types) { Dups.find(db, types) }
    val contactGroups = remember(db, types) { if (ItemType.CONTACT in types) findDuplicates(db.contacts.alive()) else emptyList() }
    val total = groups.size + contactGroups.size
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Filled.ContentCopy, null) },
        title = { Text("Поиск дубликатов") },
        text = {
            Column(Modifier.heightIn(max = 520.dp).verticalScroll(rememberScrollState())) {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    listOf(ItemType.EVENT to "События", ItemType.TASK to "Задачи", ItemType.NOTE to "Заметки", ItemType.CONTACT to "Контакты", ItemType.PASSWORD to "Пароли").forEach { (t, n) ->
                        FilterChip(t in types, { types = if (t in types) types - t else types + t }, label = { Text(n) })
                    }
                }
                Text(if (total == 0) "Дубликаты не найдены 👍" else "Найдено групп: $total. Остаётся самый свежий элемент, к нему переносятся теги, связи и вложения; остальные — в корзину.",
                    style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(vertical = 6.dp))
                if (total > 1) OutlinedButton(shape = ButtonShape, onClick = {
                    groups.forEach { Dups.resolve(it) }
                    contactGroups.forEach { mergeContacts(it) }
                    toast(ctx, "Обработано групп: $total")
                }, modifier = Modifier.fillMaxWidth()) { Text("Обработать все ($total)") }
                contactGroups.forEach { g ->
                    HorizontalDivider(Modifier.padding(vertical = 4.dp))
                    Text("Контакты · похожие имя, телефон или e-mail", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                    g.forEach { Text("• " + it.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    TextButton(shape = ButtonShape, onClick = { mergeContacts(g); toast(ctx, "Контакты объединены") }) { Text("Объединить (${g.size})") }
                }
                groups.forEach { g ->
                    HorizontalDivider(Modifier.padding(vertical = 4.dp))
                    Text("${g.type.title} · ${g.reason}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                    g.items.forEachIndexed { i, it ->
                        Text((if (i == 0) "✓ " else "✕ ") + it.displayTitle() + " · изм. ${Fmt.date(it.modified)}", maxLines = 1, overflow = TextOverflow.Ellipsis,
                            fontWeight = if (i == 0) FontWeight.SemiBold else FontWeight.Normal)
                    }
                    TextButton(shape = ButtonShape, onClick = { Dups.resolve(g); toast(ctx, "Лишние копии — в корзине") }) { Text("Оставить одну") }
                }
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
}

// ---------------- Экспорт раздела в HTML / PDF ----------------

@Composable
fun SectionExportDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val types = listOf(ItemType.EVENT, ItemType.TASK, ItemType.NOTE, ItemType.CONTACT, ItemType.PASSWORD, ItemType.MINDMAP)
    var type by remember { mutableIntStateOf(0) }
    var withPw by remember { mutableStateOf(false) }
    var from by remember { mutableLongStateOf(Fmt.ms(LocalDate.now(Fmt.zone).withDayOfMonth(1))) }
    var to by remember { mutableLongStateOf(Fmt.ms(LocalDate.now(Fmt.zone).withDayOfMonth(1).plusMonths(3))) }
    fun html(): String = Reports.section(types[type], Repo.db.value, withPw, if (types[type] == ItemType.EVENT) from else 0L, if (types[type] == ItemType.EVENT) Fmt.addDays(to, 1) else 0L)
    val saver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/html")) { uri: Uri? ->
        if (uri != null) runCatching { ctx.contentResolver.openOutputStream(uri, "wt")?.use { it.write(html().toByteArray(Charsets.UTF_8)) } }
            .onSuccess { toast(ctx, "HTML сохранён"); onDismiss() }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Filled.Article, null) },
        title = { Text("Экспорт раздела") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Dropdown("Раздел", types.map { Reports.sectionTitle(it) }, type, { type = it })
                if (types[type] == ItemType.EVENT) {
                    DateTimeField("С", from, { from = it }, withTime = false)
                    DateTimeField("По", to, { to = it }, withTime = false)
                }
                if (types[type] == ItemType.PASSWORD) SwitchRow("Включить пароли", withPw, { withPw = it }, sub = "Файл не шифруется — храните его надёжно")
                Text("HTML открывается в любом браузере; PDF создаётся через системную печать («Сохранить как PDF»).", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        },
        confirmButton = {
            Row {
                TextButton(shape = ButtonShape, onClick = { printHtml(ctx, Reports.sectionTitle(types[type]), html()); onDismiss() }) { Text("PDF / печать") }
                TextButton(shape = ButtonShape, onClick = { saver.launch("Reslex PIM — ${Reports.sectionTitle(types[type])}.html") }) { Text("HTML") }
            }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

// ---------------- Импорт CSV ----------------

enum class CsvKind(val title: String) { CONTACTS("Контакты"), TASKS("Задачи"), PASSWORDS("Пароли") }

/** Кнопка-запускатель импорта CSV: выбор файла → предпросмотр количества → добавление. */
@Composable
fun rememberCsvImporter(kind: CsvKind): () -> Unit {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val res = withContext(Dispatchers.IO) {
                runCatching {
                    val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: throw IllegalStateException("Не удалось прочитать файл")
                    val text = TextUtil.decodeBytes(bytes)
                    when (kind) {
                        CsvKind.CONTACTS -> CsvImport.contacts(text)
                        CsvKind.TASKS -> CsvImport.tasks(text)
                        CsvKind.PASSWORDS -> CsvImport.passwords(text)
                    }
                }
            }
            val items = res.getOrElse { toast(ctx, "Ошибка импорта: ${it.message}"); return@launch }
            if (items.isEmpty()) { toast(ctx, "В файле не найдено записей. Нужна строка заголовков (Name, Phone, E-mail… / Title, Due… / URL, Username, Password…)"); return@launch }
            val msg = ImportActions.csv(kind, items)
            Repo.saveNow()
            toast(ctx, msg)
        }
    }
    return { launcher.launch(arrayOf("text/*", "application/csv", "application/vnd.ms-excel", "*/*")) }
}

/** UTF-8/UTF-16 (с BOM или без) или Windows-1251 (Excel в русской Windows). */
fun decodeText(bytes: ByteArray): String = TextUtil.decodeBytes(bytes)
