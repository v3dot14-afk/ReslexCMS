@file:OptIn(ExperimentalMaterial3Api::class)

package io.github.reslex.pim.ui.screens

import android.Manifest
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import io.github.reslex.pim.ui.theme.ButtonShape

private enum class Exp(val mime: String, val file: String) {
    JSON("application/json", "reslex-backup.json"),
    ICS("text/calendar", "reslex-calendar.ics"),
    VCF("text/x-vcard", "reslex-contacts.vcf"),
    TASKS_CSV("text/csv", "reslex-tasks.csv"),
    CONTACTS_CSV("text/csv", "reslex-contacts.csv"),
    PASSWORDS_CSV("text/csv", "reslex-passwords.csv"),
}

private enum class Imp { JSON_MERGE, JSON_REPLACE, ICS, VCF }

@Composable
fun SettingsScreen() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val encrypted by Repo.encrypted.collectAsState()
    val theme by Prefs.theme.collectAsState()
    var weekMon by remember { mutableStateOf(Prefs.weekMon) }
    var autoLock by remember { mutableIntStateOf(Prefs.autoLockMin) }
    var defRem by remember { mutableIntStateOf(Prefs.defaultReminder) }
    var autoBackup by remember { mutableStateOf(Prefs.autoBackup) }
    var clipSec by remember { mutableIntStateOf(Prefs.clipboardClearSec) }
    var visualMd by remember { mutableStateOf(!Prefs.mdCode) }
    var snooze by remember { mutableIntStateOf(Prefs.snoozeMin) }
    var catDialog by remember { mutableStateOf(false) }
    var passDialog by remember { mutableStateOf(false) }
    var removePass by remember { mutableStateOf(false) }
    var backupsDialog by remember { mutableStateOf(false) }
    var exportKind by remember { mutableStateOf(Exp.JSON) }
    var importKind by remember { mutableStateOf(Imp.JSON_MERGE) }
    var confirmPwExport by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var weekNums by remember { mutableStateOf(Prefs.weekNumbers) }
    var tasksPanel by remember { mutableStateOf(Prefs.calTasksPanel) }
    var fetchIcons by remember { mutableStateOf(Prefs.fetchIcons) }
    var sectionExport by remember { mutableStateOf(false) }
    val csvContacts = rememberCsvImporter(CsvKind.CONTACTS)
    val csvTasks = rememberCsvImporter(CsvKind.TASKS)
    val csvPasswords = rememberCsvImporter(CsvKind.PASSWORDS)
    val afm = remember { ctx.getSystemService(android.view.autofill.AutofillManager::class.java) }
    var autofillOn by remember { mutableStateOf(runCatching { afm?.hasEnabledAutofillServices() == true }.getOrDefault(false)) }
    val autofillLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        autofillOn = runCatching { afm?.hasEnabledAutofillServices() == true }.getOrDefault(false)
    }

    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val d = Repo.db.value
        val text = when (exportKind) {
            Exp.JSON -> JsonCodec.encode(d)
            Exp.ICS -> Ics.export(d.events.alive(), d.tasks.alive())
            Exp.VCF -> Vcf.export(d.contacts.alive())
            Exp.TASKS_CSV -> Csv.tasks(d.tasks.alive())
            Exp.CONTACTS_CSV -> Csv.contacts(d.contacts.alive())
            Exp.PASSWORDS_CSV -> Csv.passwords(d.passwords.alive())
        }
        runCatching { ctx.contentResolver.openOutputStream(uri)?.use { it.write(text.toByteArray(Charsets.UTF_8)) } }
            .onSuccess { toast(ctx, "Экспорт выполнен") }.onFailure { toast(ctx, "Ошибка экспорта: ${it.message}") }
    }
    val importScope = rememberCoroutineScope()
    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val kind = importKind
        importScope.launch {
            val msg = runCatching {
                val text = withContext(Dispatchers.IO) { ImportActions.readText(ctx, uri, repair = kind == Imp.ICS || kind == Imp.VCF) }
                when (kind) {
                    Imp.JSON_MERGE -> { val d = withContext(Dispatchers.Default) { JsonCodec.decode(text) }; Repo.update { it.merge(d) }; "Данные объединены: ${d.all().size} элементов" }
                    Imp.JSON_REPLACE -> { val d = withContext(Dispatchers.Default) { JsonCodec.decode(text) }; Repo.replaceAll(d); "База заменена: ${d.all().size} элементов" }
                    Imp.ICS -> ImportActions.ics(text)
                    Imp.VCF -> ImportActions.vcf(text)
                }
            }.getOrElse { "Ошибка импорта: ${it.message ?: it.javaClass.simpleName}" }
            Repo.saveNow()
            toast(ctx, msg)
        }
    }
    val phoneImport = rememberPhoneContactsImporter()
    fun export(k: Exp) { exportKind = k; exporter.launch(k.file) }
    fun import(k: Imp) { importKind = k; importer.launch(arrayOf("*/*")) }

    ModuleScaffold("Настройки") { p ->
        Column(Modifier.padding(p).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SectionTitle("Внешний вид")
            io.github.reslex.pim.ui.ThemePicker(theme) { Prefs.setTheme(it) }
            SwitchRow("Неделя начинается с понедельника", weekMon, { weekMon = it; Prefs.weekMon = it })
            val navW = LocalNav.current
            OutlinedButton(shape = ButtonShape, onClick = { navW.go(Route.Widgets) }, modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Filled.Widgets, null); Spacer(Modifier.width(8.dp)); Text("Виджеты рабочего стола")
            }

            SectionTitle("Сайты ReslexCMS")
            val showSites by Prefs.showSites.collectAsState()
            SwitchRow("Пункт «Сайты» в меню", showSites, { Prefs.setShowSites(it) },
                sub = if (showSites) "Управление сайтами на ReslexCMS: статьи, фото, заявки, чат"
                else "Пункт скрыт. Подключённые сайты и уведомления с них сохраняются")

            SectionTitle("Редактор текста")
            var mdCode by remember { mutableStateOf(Prefs.mdCode) }
            var mdReveal by remember { mutableStateOf(Prefs.mdReveal) }
            Dropdown("Режим редактора", listOf("Визуальный (WYSIWYG)", "Код Markdown"), if (mdCode) 1 else 0, onSelect = { mdCode = it == 1; Prefs.mdCode = mdCode })
            SwitchRow("Показывать разметку в строке с курсором", mdReveal, { mdReveal = it; Prefs.mdReveal = it })
            Text("Визуальный режим показывает текст сразу оформленным. Переключиться на исходный Markdown можно кнопкой «Визуально / Markdown» под любым полем.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

            SectionTitle("Календарь и задачи")
            val remIdx = Ui.reminderOptions.indexOfFirst { it.first == defRem }.coerceAtLeast(0)
            Dropdown("Напоминание по умолчанию", Ui.reminderOptions.map { it.second }, remIdx, { defRem = Ui.reminderOptions[it].first; Prefs.defaultReminder = defRem })
            val snoozeOpts = listOf(5, 10, 15, 30, 60)
            Dropdown("Кнопка «Отложить» в напоминании", snoozeOpts.map { if (it < 60) "На $it минут" else "На 1 час" }, snoozeOpts.indexOf(snooze).coerceAtLeast(0), { snooze = snoozeOpts[it]; Prefs.snoozeMin = snooze })
            ActionRow(Icons.Filled.Palette, "Названия категорий", Repo.db.value.categories.drop(1).joinToString(", ")) { catDialog = true }
            SwitchRow("Номера недель", weekNums, { weekNums = it; Prefs.weekNumbers = it }, sub = "ISO-номер недели в месяце, неделе и повестке")
            SwitchRow("Панель задач в календаре", tasksPanel, { tasksPanel = it; Prefs.calTasksPanel = it }, sub = "Задачи без срока и просроченные рядом с расписанием дня/недели")

            SectionTitle("Пароли")
            ActionRow(Icons.Filled.Password, if (autofillOn) "Автозаполнение включено ✓" else "Включить автозаполнение",
                "Reslex PIM подставит логин и пароль в приложениях и браузерах и предложит сохранить новые") {
                runCatching {
                    autofillLauncher.launch(android.content.Intent(android.provider.Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE).setData(Uri.parse("package:" + ctx.packageName)))
                }.onFailure { toast(ctx, "Откройте настройки Android → Система → Языки и ввод → Автозаполнение") }
            }
            SwitchRow("Загружать значки сайтов", fetchIcons, { fetchIcons = it; Prefs.fetchIcons = it; if (!it) Favicons.clear() },
                sub = "Значок берётся напрямую с сайта записи (нужен интернет). Хранится только на этом устройстве")

            SectionTitle("Редактор")
            SwitchRow("Визуальный редактор Markdown", visualMd, { visualMd = it; Prefs.mdCode = !it },
                sub = "Оформление видно сразу, служебные символы скрыты. Выключите, чтобы по умолчанию редактировать исходный код. Переключатель «Визуально / Код» есть и под каждым полем.")

            SectionTitle("Безопасность")
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp)) {
                    Text(if (encrypted) "🔒 Файл базы зашифрован (SQLCipher, AES-256)" else "🔓 Файл базы не зашифрован", style = MaterialTheme.typography.titleSmall)
                    Text("Мастер-пароль шифрует весь файл базы: события, задачи, заметки, контакты, пароли, вложения, теги и связи. Файлы баз — в разделе «База данных».", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                        Button(shape = ButtonShape, onClick = { passDialog = true }, enabled = !busy) { Text(if (encrypted) "Сменить пароль" else "Установить пароль") }
                        if (encrypted) OutlinedButton(shape = ButtonShape, onClick = { removePass = true }, enabled = !busy) { Text("Снять") }
                    }
                    if (busy) LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp))
                }
            }
            val lockOpts = listOf(-1 to "Никогда", 0 to "Сразу при сворачивании", 1 to "Через 1 минуту", 5 to "Через 5 минут", 15 to "Через 15 минут", 30 to "Через 30 минут", 60 to "Через 1 час")
            Dropdown("Автоблокировка", lockOpts.map { it.second }, lockOpts.indexOfFirst { it.first == autoLock }.coerceAtLeast(0), { autoLock = lockOpts[it].first; Prefs.autoLockMin = autoLock })
            val secure by Prefs.secureScreen.collectAsState()
            SwitchRow("Защита экрана", secure, { Prefs.setSecureScreen(it) }, sub = "Запретить снимки и запись экрана, скрывать содержимое в списке недавних приложений")
            val clipOpts = listOf(0 to "Не очищать", 15 to "Через 15 секунд", 30 to "Через 30 секунд", 60 to "Через 1 минуту")
            Dropdown("Очистка буфера после копирования пароля", clipOpts.map { it.second }, clipOpts.indexOfFirst { it.first == clipSec }.coerceAtLeast(0), { clipSec = clipOpts[it].first; Prefs.clipboardClearSec = clipSec })
            if (encrypted) OutlinedButton(shape = ButtonShape, onClick = { Repo.lock() }) { Icon(Icons.Filled.Lock, null); Spacer(Modifier.width(6.dp)); Text("Заблокировать сейчас") }

            SectionTitle("Экспорт")
            ActionRow(Icons.Filled.Backup, "Данные в JSON", "Все модули без содержимого вложений. Для полного переноса — «База данных» → «Перенос на другое устройство»") { export(Exp.JSON) }
            ActionRow(Icons.Filled.Event, "Календарь и задачи (ICS)", "iCalendar: Google, Outlook, Apple") { export(Exp.ICS) }
            ActionRow(Icons.Filled.Contacts, "Контакты (vCard)", "VCF 3.0") { export(Exp.VCF) }
            ActionRow(Icons.Filled.TableChart, "Задачи (CSV)", "Для Excel / таблиц") { export(Exp.TASKS_CSV) }
            ActionRow(Icons.Filled.TableChart, "Контакты (CSV)", "Для Excel / таблиц") { export(Exp.CONTACTS_CSV) }
            ActionRow(Icons.Filled.Key, "Пароли (CSV)", "Внимание: файл не зашифрован") { confirmPwExport = true }
            ActionRow(Icons.Filled.Article, "Раздел в HTML / PDF", "Календарь, задачи, заметки, контакты или пароли целиком") { sectionExport = true }

            SectionTitle("Импорт")
            ActionRow(Icons.Filled.MergeType, "Объединить с копией (JSON)", "Добавить/обновить элементы из файла") { import(Imp.JSON_MERGE) }
            ActionRow(Icons.Filled.SettingsBackupRestore, "Заменить базу копией (JSON)", "Текущие данные будут заменены") { import(Imp.JSON_REPLACE) }
            ActionRow(Icons.Filled.Event, "События и задачи (ICS)", "Из Google Календаря, Outlook и др.") { import(Imp.ICS) }
            ActionRow(Icons.Filled.Contacts, "Контакты (vCard)", "Файл .vcf") { import(Imp.VCF) }
            ActionRow(Icons.Filled.PhoneAndroid, "Контакты телефона", "Из адресной книги Android") { phoneImport() }
            ActionRow(Icons.Filled.TableChart, "Контакты (CSV)", "Google, Outlook, Excel") { csvContacts() }
            ActionRow(Icons.Filled.TableChart, "Задачи (CSV)", "Outlook, Excel") { csvTasks() }
            ActionRow(Icons.Filled.Key, "Пароли (CSV)", "Chrome, Firefox, KeePass, Bitwarden") { csvPasswords() }
            ActionRow(Icons.Filled.Translate, "Исправить кодировку", "«Р›СЃСЂ» → «Лср»: исправить ранее импортированные контакты, события и задачи") {
                var n = 0
                Repo.update { d -> ImportMerge.repairDb(d).also { n = it.second }.first }
                Repo.saveNow()
                toast(ctx, if (n == 0) "Испорченной кодировки не найдено" else "Исправлено элементов: $n")
            }

            SectionTitle("Резервное копирование")
            SwitchRow("Автоматическая копия раз в сутки", autoBackup, { autoBackup = it; Prefs.autoBackup = it }, sub = "Копия файла базы (.rpim); хранятся 10 последних для каждой базы, зашифрованные — если задан пароль")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(shape = ButtonShape, onClick = { Repo.saveNow(); if (Repo.backupNow() != null) toast(ctx, "Резервная копия создана") }) { Text("Создать копию") }
                OutlinedButton(shape = ButtonShape, onClick = { backupsDialog = true }) { Text("Восстановить…") }
            }
            if (Prefs.lastBackup > 0) Text("Последняя копия: ${Fmt.dateTime(Prefs.lastBackup)}", style = MaterialTheme.typography.bodySmall)

            SectionTitle("О программе")
            Text("Reslex PIM ${appVersion(ctx)} — персональный информационный менеджер: календарь, задачи, заметки, контакты, пароли, вложения, шаблоны, теги, перекрёстные ссылки, корзина. Все данные хранятся в одном файле базы SQLite (*.rpim) с шифрованием SQLCipher AES-256.\n\nЧтобы сохранить текст, ссылку, фото или файл из другого приложения, выберите «Reslex» в меню «Поделиться». Выделенный текст можно отправить в заметку через пункт «В Reslex» контекстного меню.",
                style = MaterialTheme.typography.bodySmall)
            val d = Repo.db.value
            Text("Элементов в базе: событий ${d.events.alive().size}, задач ${d.tasks.alive().size}, заметок ${d.notes.alive().size}, контактов ${d.contacts.alive().size}, паролей ${d.passwords.alive().size}, карт ${d.mindmaps.alive().size}, шаблонов ${d.templates.size}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(32.dp))
        }
    }

    if (passDialog) MasterPasswordDialog(onDismiss = { passDialog = false }) { pass ->
        passDialog = false; busy = true
        scope.launch { Repo.setMasterPassword(pass); busy = false; toast(ctx, "Мастер-пароль установлен, база зашифрована") }
    }
    if (removePass) ConfirmDialog("Снять мастер-пароль?", "База будет храниться без шифрования.", "Снять", onConfirm = {
        busy = true; scope.launch { Repo.setMasterPassword(null); busy = false; toast(ctx, "Шифрование отключено") }
    }, onDismiss = { removePass = false })
    if (confirmPwExport) ConfirmDialog("Экспорт паролей", "Пароли будут сохранены в открытом виде. Храните файл в надёжном месте.", "Экспорт",
        onConfirm = { export(Exp.PASSWORDS_CSV) }, onDismiss = { confirmPwExport = false })
    if (backupsDialog) BackupsDialog { backupsDialog = false }
    if (sectionExport) SectionExportDialog { sectionExport = false }
    if (catDialog) CategoriesDialog { catDialog = false }
}

/** Переименование 8 цветовых категорий событий и задач. */
@Composable
private fun CategoriesDialog(onDismiss: () -> Unit) {
    val names = remember { Repo.db.value.categories.toMutableStateList() }
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Filled.Palette, null) },
        title = { Text("Категории") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                names.forEachIndexed { i, n ->
                    Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                        ColorDot(io.github.reslex.pim.ui.theme.CategoryColors.getOrElse(i) { MaterialTheme.colorScheme.outline }, 18.dp)
                        Spacer(Modifier.width(10.dp))
                        OutlinedTextField(n, { names[i] = it }, singleLine = true, modifier = Modifier.fillMaxWidth(), placeholder = { Text(DefaultCategories[i]) })
                    }
                }
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, onClick = { Repo.setCategories(names.toList()); onDismiss() }) { Text("Сохранить") } },
        dismissButton = {
            Row {
                TextButton(shape = ButtonShape, onClick = { names.clear(); names.addAll(DefaultCategories) }) { Text("По умолчанию") }
                TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") }
            }
        },
    )
}

@Composable
private fun ActionRow(icon: ImageVector, title: String, sub: String, onClick: () -> Unit) {
    ListItem(
        leadingContent = { Icon(icon, null, tint = MaterialTheme.colorScheme.primary) },
        headlineContent = { Text(title) },
        supportingContent = { Text(sub) },
        modifier = Modifier.clickable(onClick = onClick),
    )
}

@Composable
fun MasterPasswordDialog(onDismiss: () -> Unit, onSet: (String) -> Unit) {
    var p1 by remember { mutableStateOf("") }
    var p2 by remember { mutableStateOf("") }
    val err = when {
        p1.isNotEmpty() && p1.length < 4 -> "Минимум 4 символа"
        p2.isNotEmpty() && p1 != p2 -> "Пароли не совпадают"
        else -> null
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Мастер-пароль") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Запомните пароль: без него восстановить данные невозможно.", style = MaterialTheme.typography.bodySmall)
                OutlinedTextField(p1, { p1 = it }, label = { Text("Новый пароль") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
                OutlinedTextField(p2, { p2 = it }, label = { Text("Повторите пароль") }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                    isError = err != null, supportingText = { err?.let { Text(it) } }, modifier = Modifier.fillMaxWidth())
                if (p1.isNotEmpty()) StrengthMeter(p1)
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, enabled = p1.length >= 4 && p1 == p2, onClick = { onSet(p1) }) { Text("Установить") } },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}

@Composable
private fun BackupsDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    var list by remember { mutableStateOf(Repo.backups()) }
    var confirm by remember { mutableStateOf<File?>(null) }
    val fmt = remember { SimpleDateFormat("dd.MM.yyyy HH:mm", Locale.getDefault()) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Резервные копии") },
        text = {
            LazyColumn(Modifier.heightIn(max = 400.dp)) {
                if (list.isEmpty()) item { Text("Копий пока нет") }
                items(list, key = { it.name }) { f ->
                    ListItem(
                        headlineContent = { Text(fmt.format(Date(f.lastModified()))) },
                        supportingContent = { Text("${Repo.backupDbName(f)} · ${fmtSize(f.length())}") },
                        trailingContent = {
                            IconButton(onClick = { f.delete(); list = Repo.backups() }) { Icon(Icons.Filled.Delete, "Удалить") }
                        },
                        modifier = Modifier.clickable { confirm = f },
                    )
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Закрыть") } },
    )
    confirm?.let { f ->
        ConfirmDialog("Восстановить копию?", "Текущие данные будут заменены копией от ${fmt.format(Date(f.lastModified()))}. Если копия зашифрована, потребуется её пароль.", "Восстановить",
            onConfirm = {
                val tmp = File(ctx.cacheDir, "restore.db")
                f.copyTo(tmp, overwrite = true)
                Repo.saveNow(); Repo.backupNow()
                val needPass = Repo.restoreBackup(tmp)
                toast(ctx, if (needPass) "Введите пароль копии" else "Копия восстановлена")
                onDismiss()
            }, onDismiss = { confirm = null })
    }
}

fun appVersion(ctx: android.content.Context): String =
    runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull() ?: ""
