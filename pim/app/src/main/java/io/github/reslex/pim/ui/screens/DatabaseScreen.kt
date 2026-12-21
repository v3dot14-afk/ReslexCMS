@file:OptIn(ExperimentalMaterial3Api::class)

package io.github.reslex.pim.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import io.github.reslex.pim.ui.theme.ButtonShape

fun fmtSize(b: Long): String = when {
    b >= 1024 * 1024 -> "%.1f МБ".format(b / 1024.0 / 1024.0)
    b >= 1024 -> "%.1f КБ".format(b / 1024.0)
    else -> "$b Б"
}

private val tableTitles = linkedMapOf(
    "events" to "События", "tasks" to "Задачи", "notes" to "Заметки", "contacts" to "Контакты",
    "passwords" to "Пароли", "mindmaps" to "Карты мыслей", "attachments" to "Вложения", "templates" to "Шаблоны", "tags" to "Теги (словарь)", "item_tags" to "Назначения тегов", "links" to "Связи",
)

/** Файл базы данных: сведения, шифрование, несколько баз, импорт/экспорт, обслуживание. */
@Composable
fun DatabaseScreen() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val name by Repo.currentName.collectAsState()
    val encrypted by Repo.encrypted.collectAsState()
    val ops by Repo.fileOps.collectAsState()
    val db by Repo.db.collectAsState()
    var info by remember { mutableStateOf<PimDatabase.Info?>(null) }
    var busy by remember { mutableStateOf(false) }
    var creating by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<String?>(null) }
    var deleting by remember { mutableStateOf<String?>(null) }
    var switching by remember { mutableStateOf<String?>(null) }
    var imported by remember { mutableStateOf<String?>(null) }
    var passDialog by remember { mutableStateOf(false) }
    var removePass by remember { mutableStateOf(false) }
    var checkResult by remember { mutableStateOf<String?>(null) }
    var mergeUri by remember { mutableStateOf<Uri?>(null) }
    var attBytes by remember { mutableLongStateOf(0L) }
    var wifi by remember { mutableStateOf(false) }
    var archive by remember { mutableStateOf(false) }
    var dups by remember { mutableStateOf(false) }
    var sectionExport by remember { mutableStateOf(false) }
    val dbs = remember(ops, name) { Repo.listDatabases() }

    LaunchedEffect(ops, name, db) {
        kotlinx.coroutines.delay(400) // после отложенной записи
        info = Repo.fileInfo()
        attBytes = withContext(Dispatchers.IO) { Repo.attachmentBytes() }
    }
    val merger = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? -> if (uri != null) mergeUri = uri }

    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            busy = true
            val res = withContext(Dispatchers.IO) { runCatching { Repo.importDatabase(uri) } }
            busy = false
            res.onSuccess { imported = it }.onFailure { toast(ctx, it.message ?: "Не удалось открыть файл") }
        }
    }
    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { Repo.exportDatabase(uri) } }
            toast(ctx, if (res.isSuccess) "Копия базы сохранена" else "Ошибка: ${res.exceptionOrNull()?.message}")
        }
    }

    ModuleScaffold("База данных") { p ->
        Column(Modifier.padding(p).fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            // ---- Открытая база ----
            ElevatedCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Storage, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(32.dp))
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            Text(name + PimDatabase.EXT + " · " + fmtSize(Repo.currentFile.length()), style = MaterialTheme.typography.bodySmall)
                        }
                        Icon(if (encrypted) Icons.Filled.Lock else Icons.Filled.LockOpen, null, tint = if (encrypted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error)
                    }
                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                    InfoLine("Формат", "SQLite 3, схема Reslex PIM v${info?.schema ?: PimDatabase.SCHEMA_VERSION}")
                    InfoLine("Шифрование", if (encrypted) "SQLCipher ${info?.cipherVersion ?: ""} · AES-256" else "нет")
                    info?.let { i ->
                        InfoLine("Движок", "SQLite ${i.sqliteVersion}")
                        if (i.created > 0) InfoLine("Создана", Fmt.dateTime(i.created))
                        if (i.modified > 0) InfoLine("Изменена", Fmt.dateTime(i.modified))
                        InfoLine("Страницы", "${i.pageCount} × ${i.pageSize} Б, свободно ${i.freePages}")
                    }
                    InfoLine("Путь", Repo.currentFile.absolutePath, mono = true)
                }
            }

            // ---- Перенос ----
            SectionTitle("Перенос на другое устройство")
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        "Вся база — один файл: события, задачи, заметки, контакты, пароли, теги, связи и вложения" +
                            (if (attBytes > 0) " (${fmtSize(attBytes)})" else "") + ". Облачная синхронизация не нужна: " +
                            "отправьте файл себе любым способом (Quick Share, Bluetooth, мессенджер, флешка) и откройте его в Reslex PIM на другом телефоне.",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Text(
                        if (encrypted) "🔒 Файл передаётся зашифрованным — на другом устройстве понадобится мастер-пароль."
                        else "⚠ База не зашифрована. Перед отправкой через интернет лучше установить мастер-пароль.",
                        style = MaterialTheme.typography.bodySmall,
                        color = if (encrypted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 4.dp)) {
                        Button(shape = ButtonShape, onClick = {
                            scope.launch {
                                busy = true
                                withContext(Dispatchers.IO) { runCatching { Repo.shareableCopy() } }
                                    .onSuccess { f -> shareFiles(ctx, listOf(f), "application/octet-stream", "База Reslex PIM «$name»", null) }
                                    .onFailure { toast(ctx, "Ошибка: ${it.message}") }
                                busy = false
                            }
                        }, enabled = !busy) { Icon(Icons.Filled.Share, null); Spacer(Modifier.width(6.dp)); Text("Отправить") }
                        OutlinedButton(shape = ButtonShape, onClick = { exporter.launch(name + PimDatabase.EXT) }, enabled = !busy) { Icon(Icons.Filled.SaveAs, null); Spacer(Modifier.width(6.dp)); Text("В файл…") }
                    }
                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                    Text("Принять базу с другого устройства:", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(shape = ButtonShape, onClick = { importer.launch(arrayOf("*/*")) }, enabled = !busy) { Icon(Icons.Filled.FileOpen, null); Spacer(Modifier.width(6.dp)); Text("Открыть") }
                        OutlinedButton(shape = ButtonShape, onClick = { merger.launch(arrayOf("*/*")) }, enabled = !busy) { Icon(Icons.Filled.MergeType, null); Spacer(Modifier.width(6.dp)); Text("Объединить") }
                    }
                    Text(
                        "«Открыть» — файл станет отдельной базой. «Объединить» — новые и более свежие элементы из файла добавятся в текущую базу (удобно, если правили данные на двух телефонах).",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                    Button(shape = ButtonShape, onClick = { wifi = true }, enabled = !busy) { Icon(Icons.Filled.Wifi, null); Spacer(Modifier.width(6.dp)); Text("Синхронизация по Wi-Fi") }
                    Text("Два телефона в одной сети: базы объединяются в обе стороны напрямую, без облака.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }

            // ---- Содержимое ----
            SectionTitle("Таблицы базы")
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp)) {
                    val rows = info?.rows
                    tableTitles.forEach { (table, title) ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                            Text(title, Modifier.weight(1f))
                            Text(table, fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(end = 12.dp))
                            Text("${rows?.get(table) ?: "…"}", fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Text(
                        "Каждый элемент любого модуля может иметь теги (item_tags), вложения (attachments, содержимое — в attachment_chunks) и ссылаться на другие элементы, файлы и веб-адреса (links).",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 6.dp),
                    )
                }
            }

            // ---- Шифрование ----
            SectionTitle("Шифрование файла")
            Text(
                if (encrypted) "Файл базы целиком зашифрован (SQLCipher, AES-256, ключ из мастер-пароля через PBKDF2-HMAC-SHA512). Без пароля его нельзя прочитать ни на телефоне, ни на компьютере."
                else "Файл не зашифрован: его можно открыть любой программой для SQLite. Установите мастер-пароль, чтобы зашифровать все модули.",
                style = MaterialTheme.typography.bodySmall,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(shape = ButtonShape, onClick = { passDialog = true }, enabled = !busy) { Text(if (encrypted) "Сменить пароль" else "Установить пароль") }
                if (encrypted) OutlinedButton(shape = ButtonShape, onClick = { removePass = true }, enabled = !busy) { Text("Снять") }
            }

            // ---- Базы на устройстве ----
            SectionTitle("Базы на устройстве")
            dbs.forEach { n ->
                val f = Repo.fileOf(n)
                val isCur = n == name
                var menu by remember { mutableStateOf(false) }
                ListItem(
                    leadingContent = { RadioButton(selected = isCur, onClick = { if (!isCur) switching = n }) },
                    headlineContent = { Text(n, fontWeight = if (isCur) FontWeight.Bold else FontWeight.Normal) },
                    supportingContent = {
                        Text((if (isCur) "открыта · " else "") + fmtSize(f.length()) + " · " + Fmt.dateTime(f.lastModified()) + if (Repo.isEncryptedDb(n)) " · 🔒" else "")
                    },
                    trailingContent = {
                        Box {
                            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Действия с базой") }
                            DropdownMenu(menu, { menu = false }) {
                                if (!isCur) DropdownMenuItem(text = { Text("Открыть") }, leadingIcon = { Icon(Icons.Filled.FolderOpen, null) }, onClick = { menu = false; switching = n })
                                DropdownMenuItem(text = { Text("Переименовать") }, leadingIcon = { Icon(Icons.Filled.DriveFileRenameOutline, null) }, onClick = { menu = false; renaming = n })
                                if (!isCur) DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { menu = false; deleting = n })
                            }
                        }
                    },
                    modifier = Modifier.clickable { if (!isCur) switching = n },
                )
            }

            // ---- Действия ----
            SectionTitle("Файл")
            DbAction(Icons.Filled.CreateNewFolder, "Создать новую базу", "Пустая или с примерами, с паролем или без") { creating = true }
            DbAction(Icons.Filled.FileOpen, "Открыть файл базы…", "Файл базы Reslex PIM с другого устройства или из резервной копии") { importer.launch(arrayOf("*/*")) }
            SectionTitle("Обслуживание")
            DbAction(Icons.Filled.ContentCopy, "Найти дубликаты", "События, задачи, заметки, контакты и пароли") { dups = true }
            DbAction(Icons.Filled.Archive, "Архивировать старые данные", "Прошедшие события и выполненные задачи — в отдельную базу «${Repo.archiveName()}»") { archive = true }
            DbAction(Icons.Filled.Article, "Экспорт раздела в HTML / PDF", "Календарь, задачи, заметки, контакты или пароли целиком") { sectionExport = true }
            DbAction(Icons.Filled.Compress, "Сжать базу", "VACUUM: убрать пустые страницы и содержимое удалённых вложений") {
                scope.launch { busy = true; val saved = runCatching { Repo.compact() }.getOrDefault(0); busy = false; toast(ctx, "Готово, освобождено ${fmtSize(maxOf(0, saved))}") }
            }
            DbAction(Icons.Filled.FactCheck, "Проверить целостность", "PRAGMA integrity_check") {
                scope.launch { busy = true; checkResult = runCatching { Repo.integrityCheck() }.getOrElse { it.message ?: "ошибка" }; busy = false }
            }
            if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            Spacer(Modifier.height(32.dp))
        }
    }

    mergeUri?.let { u -> MergeDbDialog(u) { mergeUri = null } }
    if (wifi) WifiSyncDialog { wifi = false }
    if (archive) ArchiveDialog { archive = false }
    if (dups) DuplicatesAllDialog { dups = false }
    if (sectionExport) SectionExportDialog { sectionExport = false }
    if (creating) CreateDbDialog(onDismiss = { creating = false }) { n, samples, pass ->
        creating = false
        runCatching { Repo.createDatabase(n, samples, pass) }
            .onSuccess { toast(ctx, "Создана и открыта база «$n»") }
            .onFailure { toast(ctx, "Ошибка: ${it.message}") }
    }
    renaming?.let { old ->
        NameDialog("Переименовать базу", old, except = old, onDismiss = { renaming = null }) { n ->
            renaming = null
            runCatching { Repo.renameDatabase(old, n) }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
        }
    }
    deleting?.let { n ->
        ConfirmDialog("Удалить базу «$n»?", "Файл базы будет удалён с устройства безвозвратно.", "Удалить",
            onConfirm = { runCatching { Repo.deleteDatabase(n) }.onFailure { toast(ctx, "Ошибка: ${it.message}") } }, onDismiss = { deleting = null })
    }
    switching?.let { n ->
        ConfirmDialog("Открыть базу «$n»?", "Текущая база будет сохранена и закрыта." + if (Repo.isEncryptedDb(n)) " Потребуется пароль." else "", "Открыть",
            onConfirm = { runCatching { Repo.switchTo(n) }.onFailure { toast(ctx, "Не удалось открыть: ${it.message}") } }, onDismiss = { switching = null })
    }
    imported?.let { n ->
        ConfirmDialog("Файл добавлен", "База «$n» скопирована в приложение. Открыть её сейчас?", "Открыть",
            onConfirm = { runCatching { Repo.switchTo(n) }.onFailure { toast(ctx, "Не удалось открыть: ${it.message}") } }, onDismiss = { imported = null })
    }
    if (passDialog) MasterPasswordDialog(onDismiss = { passDialog = false }) { pass ->
        passDialog = false; busy = true
        scope.launch {
            val r = runCatching { Repo.setMasterPassword(pass) }
            busy = false
            toast(ctx, if (r.isSuccess) "Файл базы зашифрован" else "Ошибка: ${r.exceptionOrNull()?.message}")
        }
    }
    if (removePass) ConfirmDialog("Снять мастер-пароль?", "Файл базы будет храниться без шифрования.", "Снять", onConfirm = {
        busy = true
        scope.launch { val r = runCatching { Repo.setMasterPassword(null) }; busy = false; toast(ctx, if (r.isSuccess) "Шифрование отключено" else "Ошибка: ${r.exceptionOrNull()?.message}") }
    }, onDismiss = { removePass = false })
    checkResult?.let { res ->
        AlertDialog(
            onDismissRequest = { checkResult = null },
            title = { Text("Проверка целостности") },
            text = { SelectionContainer { Text(if (res.trim() == "ok") "Ошибок не найдено (ok)" else res) } },
            confirmButton = { TextButton(shape = ButtonShape, onClick = { checkResult = null }) { Text("OK") } },
        )
    }
}

@Composable
private fun InfoLine(label: String, value: String, mono: Boolean = false) {
    Row(Modifier.fillMaxWidth()) {
        Text(label, Modifier.width(110.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodySmall, fontFamily = if (mono) FontFamily.Monospace else null)
    }
}

@Composable
private fun DbAction(icon: ImageVector, title: String, sub: String, onClick: () -> Unit) {
    ListItem(
        leadingContent = { Icon(icon, null, tint = MaterialTheme.colorScheme.primary) },
        headlineContent = { Text(title) },
        supportingContent = { Text(sub) },
        modifier = Modifier.clickable(onClick = onClick),
    )
}

@Composable
fun NameDialog(title: String, initial: String, except: String?, onDismiss: () -> Unit, onOk: (String) -> Unit) {
    var n by remember { mutableStateOf(initial) }
    val err = if (n.trim() == except) null else Repo.nameError(n, except)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(n, { n = it }, label = { Text("Имя базы") }, singleLine = true, isError = err != null,
                supportingText = { err?.let { Text(it) } }, modifier = Modifier.fillMaxWidth())
        },
        confirmButton = { TextButton(shape = ButtonShape, enabled = err == null && n.trim() != except, onClick = { onOk(n.trim()) }) { Text("OK") } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

@Composable
private fun CreateDbDialog(onDismiss: () -> Unit, onCreate: (String, Boolean, String?) -> Unit) {
    var n by remember { mutableStateOf("Новая база") }
    var samples by remember { mutableStateOf(false) }
    var usePass by remember { mutableStateOf(false) }
    var p1 by remember { mutableStateOf("") }
    var p2 by remember { mutableStateOf("") }
    val err = Repo.nameError(n)
    val passErr = when {
        !usePass -> null
        p1.length < 4 -> "Минимум 4 символа"
        p1 != p2 -> "Пароли не совпадают"
        else -> null
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Новая база данных") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(n, { n = it }, label = { Text("Имя базы") }, singleLine = true, isError = err != null,
                    supportingText = { Text(err ?: "Файл: ${n.trim()}${PimDatabase.EXT}") }, modifier = Modifier.fillMaxWidth())
                SwitchRow("Добавить примеры", samples, { samples = it })
                SwitchRow("Зашифровать паролем", usePass, { usePass = it })
                if (usePass) {
                    OutlinedTextField(p1, { p1 = it }, label = { Text("Пароль") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(p2, { p2 = it }, label = { Text("Повторите пароль") }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                        isError = passErr != null, supportingText = { passErr?.let { Text(it) } }, modifier = Modifier.fillMaxWidth())
                }
            }
        },
        confirmButton = {
            TextButton(shape = ButtonShape, enabled = err == null && passErr == null, onClick = { onCreate(n.trim(), samples, if (usePass) p1 else null) }) { Text("Создать") }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

/** Выбор базы на экране блокировки. */
@Composable
fun DatabasePickerDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val name by Repo.currentName.collectAsState()
    val list = remember { Repo.listDatabases() }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Открыть базу") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                list.forEach { n ->
                    ListItem(
                        leadingContent = { RadioButton(n == name, null) },
                        headlineContent = { Text(n) },
                        supportingContent = { Text(fmtSize(Repo.fileOf(n).length()) + if (Repo.isEncryptedDb(n)) " · 🔒" else "") },
                        modifier = Modifier.clickable {
                            runCatching { Repo.switchTo(n) }.onFailure { toast(ctx, "Не удалось открыть: ${it.message}") }
                            onDismiss()
                        },
                    )
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
}
