package io.github.reslex.pim.ui

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.print.PrintAttributes
import android.print.PrintManager
import android.text.format.Formatter
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import io.github.reslex.pim.data.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import io.github.reslex.pim.ui.theme.ButtonShape

// ---------------- Файлы для других приложений ----------------

fun fileUri(ctx: Context, f: File): Uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)

private fun startSafe(ctx: Context, i: Intent) {
    try { ctx.startActivity(i) } catch (e: ActivityNotFoundException) { toast(ctx, "Нет приложения для этого действия") }
}

/** Отправить файлы (и текст) через системное меню «Поделиться». */
fun shareFiles(ctx: Context, files: List<File>, mime: String, subject: String, text: String?) {
    val uris = ArrayList(files.map { fileUri(ctx, it) })
    val i = if (uris.size == 1) Intent(Intent.ACTION_SEND).apply { putExtra(Intent.EXTRA_STREAM, uris[0]) }
    else Intent(Intent.ACTION_SEND_MULTIPLE).apply { putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris) }
    i.type = mime
    i.putExtra(Intent.EXTRA_SUBJECT, subject)
    if (!text.isNullOrBlank()) i.putExtra(Intent.EXTRA_TEXT, text)
    if (uris.isNotEmpty()) {
        val clip = ClipData.newRawUri(subject, uris[0])
        uris.drop(1).forEach { clip.addItem(ClipData.Item(it)) }
        i.clipData = clip
    }
    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    startSafe(ctx, Intent.createChooser(i, "Поделиться").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
}

fun openAttachmentFile(ctx: Context, f: File, mime: String) {
    val i = Intent(Intent.ACTION_VIEW).setDataAndType(fileUri(ctx, f), mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    try { ctx.startActivity(i) } catch (e: ActivityNotFoundException) {
        // нет программы для этого типа — предлагаем выбрать любую
        startSafe(ctx, Intent.createChooser(Intent(Intent.ACTION_VIEW).setDataAndType(fileUri(ctx, f), "*/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Открыть с помощью"))
    }
}

fun attachmentIcon(a: Attachment): ImageVector = when {
    a.mime.startsWith("image/") -> Icons.Filled.Image
    a.mime.startsWith("audio/") -> Icons.Filled.MusicNote
    a.mime.startsWith("video/") -> Icons.Filled.Movie
    a.mime == "application/pdf" -> Icons.Filled.PictureAsPdf
    a.mime.startsWith("text/") -> Icons.Filled.Article
    a.name.endsWith(".zip", true) || a.name.endsWith(".rar", true) || a.name.endsWith(".7z", true) -> Icons.Filled.Archive
    else -> Icons.Filled.InsertDriveFile
}

// ---------------- Блок «Вложения» ----------------

/**
 * Вложения элемента: файлы и фото хранятся внутри файла базы (шифруются вместе с ней).
 * onChange вызывается сразу после добавления/удаления — редактор должен сохранить элемент.
 */
@Composable
fun AttachmentsSection(attachments: List<Attachment>, onChange: (List<Attachment>) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<Attachment?>(null) }
    var deleting by remember { mutableStateOf<Attachment?>(null) }
    var saving by remember { mutableStateOf<Attachment?>(null) }
    var versioning by remember { mutableStateOf<Attachment?>(null) }
    var history by remember { mutableStateOf<Attachment?>(null) }
    var cameraFile by remember { mutableStateOf<File?>(null) }
    val current by rememberUpdatedState(attachments)

    fun addUris(uris: List<Uri>) {
        if (uris.isEmpty()) return
        busy = true
        scope.launch {
            val added = ArrayList<Attachment>()
            val errors = ArrayList<String>()
            withContext(Dispatchers.IO) {
                uris.forEach { u -> runCatching { Repo.addAttachment(u) }.onSuccess { added += it }.onFailure { errors += (it.message ?: "ошибка") } }
            }
            if (added.isNotEmpty()) onChange(current + added)
            if (errors.isNotEmpty()) toast(ctx, "Не удалось добавить: ${errors.first()}")
            busy = false
        }
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris -> addUris(uris) }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val f = cameraFile
        if (ok && f != null && f.length() > 0) {
            busy = true
            scope.launch {
                val a = withContext(Dispatchers.IO) { runCatching { Repo.addAttachment(Uri.fromFile(f), f.name) }.also { f.delete() } }
                a.onSuccess { onChange(current + it) }.onFailure { toast(ctx, "Не удалось сохранить фото: ${it.message}") }
                busy = false
            }
        }
    }
    val versionPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        val a = versioning
        if (uri != null && a != null) {
            busy = true
            scope.launch {
                withContext(Dispatchers.IO) { runCatching { Repo.addVersion(a, uri) } }
                    .onSuccess { n -> onChange(current.map { if (it.id == a.id) n else it }); toast(ctx, "Новая версия сохранена, прежняя — в истории") }
                    .onFailure { toast(ctx, "Ошибка: ${it.message}") }
                busy = false
            }
        }
    }
    val saver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri ->
        val a = saving
        if (uri != null && a != null) scope.launch {
            withContext(Dispatchers.IO) { runCatching { Repo.saveAttachmentTo(a, uri) } }
                .onSuccess { toast(ctx, "Файл сохранён") }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
        }
    }

    SectionTitle(if (attachments.isEmpty()) "Вложения" else "Вложения (${attachments.size})")
    attachments.forEach { a ->
        AttachmentRow(
            a,
            onOpen = {
                scope.launch {
                    withContext(Dispatchers.IO) { runCatching { Repo.attachmentFile(a) } }
                        .onSuccess { openAttachmentFile(ctx, it, a.mime) }.onFailure { toast(ctx, it.message ?: "Ошибка") }
                }
            },
            onShare = {
                scope.launch {
                    withContext(Dispatchers.IO) { runCatching { Repo.attachmentFile(a) } }
                        .onSuccess { shareFiles(ctx, listOf(it), a.mime, a.name, null) }.onFailure { toast(ctx, it.message ?: "Ошибка") }
                }
            },
            onSave = { saving = a; saver.launch(a.name) },
            onRename = { renaming = a },
            onDelete = { deleting = a },
            onNewVersion = { versioning = a; versionPicker.launch(arrayOf("*/*")) },
            onHistory = { history = a },
        )
    }
    if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
    Row {
        TextButton(shape = ButtonShape, onClick = { picker.launch(arrayOf("*/*")) }, enabled = !busy) {
            Icon(Icons.Filled.AttachFile, null); Spacer(Modifier.width(6.dp)); Text("Прикрепить файл")
        }
        TextButton(shape = ButtonShape, onClick = {
            val dir = File(ctx.cacheDir, "export/camera").apply { mkdirs() }
            val f = File(dir, "Фото ${java.text.SimpleDateFormat("yyyy-MM-dd HH-mm-ss", java.util.Locale.US).format(java.util.Date())}.jpg")
            cameraFile = f
            try { camera.launch(fileUri(ctx, f)) } catch (e: ActivityNotFoundException) { toast(ctx, "Нет приложения камеры") }
        }, enabled = !busy) {
            Icon(Icons.Filled.PhotoCamera, null); Spacer(Modifier.width(6.dp)); Text("Фото")
        }
    }
    renaming?.let { a ->
        var name by remember(a.id) { mutableStateOf(a.name) }
        AlertDialog(
            onDismissRequest = { renaming = null },
            title = { Text("Переименовать вложение") },
            text = { OutlinedTextField(name, { name = it }, singleLine = true, modifier = Modifier.fillMaxWidth()) },
            confirmButton = {
                TextButton(shape = ButtonShape, enabled = name.isNotBlank(), onClick = {
                    onChange(current.map { if (it.id == a.id) it.copy(name = name.trim()) else it }); renaming = null
                }) { Text("Сохранить") }
            },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { renaming = null }) { Text("Отмена") } },
        )
    }
    history?.let { h ->
        val a = current.firstOrNull { it.id == h.id } ?: h
        AlertDialog(
            onDismissRequest = { history = null },
            title = { Text("Версии «${a.name}»") },
            text = {
                Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState())) {
                    Text("Текущая: ${Fmt.date(a.created)} ${Fmt.time(a.created)} · ${Formatter.formatShortFileSize(ctx, a.size)}", fontWeight = FontWeight.SemiBold)
                    if (a.versions.isEmpty()) Text("Прежних версий нет. Используйте «Новая версия…», чтобы заменить файл с сохранением истории.",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 8.dp))
                    a.versions.forEachIndexed { i, v ->
                        HorizontalDivider(Modifier.padding(vertical = 6.dp))
                        Text("Версия ${a.versions.size - i}: ${v.name}", maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${Fmt.date(v.created)} ${Fmt.time(v.created)} · ${Formatter.formatShortFileSize(ctx, v.size)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row {
                            TextButton(shape = ButtonShape, onClick = {
                                scope.launch {
                                    withContext(Dispatchers.IO) { runCatching { Repo.attachmentFile(v) } }
                                        .onSuccess { openAttachmentFile(ctx, it, v.mime) }.onFailure { toast(ctx, it.message ?: "Ошибка") }
                                }
                            }) { Text("Открыть") }
                            TextButton(shape = ButtonShape, onClick = {
                                scope.launch {
                                    withContext(Dispatchers.IO) { runCatching { Repo.restoreVersion(a, v) } }
                                        .onSuccess { n -> onChange(current.map { if (it.id == a.id) n else it }); toast(ctx, "Версия восстановлена") }
                                        .onFailure { toast(ctx, it.message ?: "Ошибка") }
                                }
                            }) { Text("Восстановить") }
                            TextButton(shape = ButtonShape, onClick = { onChange(current.map { if (it.id == a.id) Repo.dropVersion(a, v) else it }) }) { Text("Удалить") }
                        }
                    }
                }
            },
            confirmButton = { TextButton(shape = ButtonShape, onClick = { history = null }) { Text("Закрыть") } },
        )
    }
    deleting?.let { a ->
        ConfirmDialog("Удалить вложение?", "«${a.name}» будет удалено из базы.", "Удалить",
            onConfirm = { onChange(current.filterNot { it.id == a.id }) }, onDismiss = { deleting = null })
    }
}

@Composable
private fun AttachmentRow(
    a: Attachment, onOpen: () -> Unit, onShare: () -> Unit, onSave: () -> Unit, onRename: () -> Unit, onDelete: () -> Unit,
    onNewVersion: () -> Unit, onHistory: () -> Unit,
) {
    val ctx = LocalContext.current
    var menu by remember { mutableStateOf(false) }
    val thumb by produceState<ImageBitmap?>(null, a.id, a.created) {
        if (a.isImage && a.size < 30L * 1024 * 1024) value = withContext(Dispatchers.IO) {
            runCatching {
                val f = Repo.attachmentFile(a)
                val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(f.path, o)
                var s = 1
                while (o.outWidth / (s * 2) >= 160 && o.outHeight / (s * 2) >= 160) s *= 2
                BitmapFactory.decodeFile(f.path, BitmapFactory.Options().apply { inSampleSize = s })?.asImageBitmap()
            }.getOrNull()
        }
    }
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).clickable(onClick = onOpen).padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(44.dp).clip(RoundedCornerShape(4.dp)).background(MaterialTheme.colorScheme.surfaceVariant), contentAlignment = Alignment.Center) {
            val t = thumb
            if (t != null) Image(t, null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
            else Icon(attachmentIcon(a), null, tint = MaterialTheme.colorScheme.primary)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(a.name, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("${Formatter.formatShortFileSize(ctx, a.size)} · ${Fmt.date(a.created)}" + (if (a.versions.isNotEmpty()) " · версий: ${a.versions.size + 1}" else ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Box {
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, "Действия с вложением") }
            DropdownMenu(menu, onDismissRequest = { menu = false }) {
                DropdownMenuItem(text = { Text("Открыть") }, leadingIcon = { Icon(Icons.Filled.OpenInNew, null) }, onClick = { menu = false; onOpen() })
                DropdownMenuItem(text = { Text("Поделиться") }, leadingIcon = { Icon(Icons.Filled.Share, null) }, onClick = { menu = false; onShare() })
                DropdownMenuItem(text = { Text("Сохранить в файл…") }, leadingIcon = { Icon(Icons.Filled.SaveAs, null) }, onClick = { menu = false; onSave() })
                DropdownMenuItem(text = { Text("Новая версия…") }, leadingIcon = { Icon(Icons.Filled.Upload, null) }, onClick = { menu = false; onNewVersion() })
                DropdownMenuItem(text = { Text(if (a.versions.isEmpty()) "История версий" else "История версий (${a.versions.size})") }, leadingIcon = { Icon(Icons.Filled.History, null) }, onClick = { menu = false; onHistory() })
                DropdownMenuItem(text = { Text("Переименовать") }, leadingIcon = { Icon(Icons.Filled.DriveFileRenameOutline, null) }, onClick = { menu = false; onRename() })
                DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { menu = false; onDelete() })
            }
        }
    }
}

// ---------------- «Поделиться» для любого элемента ----------------

/** Текстовое представление элемента для отправки в другие приложения. */
fun itemShareText(item: Item, withPassword: Boolean = false): String = buildString {
    fun line(label: String, v: String) { if (v.isNotBlank()) append(label).append(": ").append(v).append('\n') }
    when (item) {
        is Event -> {
            append(item.displayTitle()).append('\n')
            append(if (item.allDay) Fmt.date(item.start) + (if (Fmt.startOfDay(item.end) > Fmt.startOfDay(item.start)) " – " + Fmt.date(item.end) else "")
            else Fmt.dateTime(item.start) + " – " + (if (Fmt.startOfDay(item.end) == Fmt.startOfDay(item.start)) Fmt.time(item.end) else Fmt.dateTime(item.end))).append('\n')
            line("Место", item.location)
            if (item.recurrence != Recurrence.NONE) line("Повторение", item.recurrence.title)
            if (item.description.isNotBlank()) append('\n').append(item.description).append('\n')
        }
        is TaskItem -> {
            append(if (item.done) "☑ " else "☐ ").append(item.displayTitle()).append('\n')
            line("Статус", item.status.title + if (item.percent in 1..99) " (${item.percent}%)" else "")
            line("Приоритет", Ui.priorityNames.getOrElse(item.priority) { "" })
            if (item.due > 0) line("Срок", Fmt.dateTime(item.due))
            if (item.notes.isNotBlank()) append('\n').append(item.notes).append('\n')
        }
        is NoteItem -> {
            if (item.title.isNotBlank()) append(item.title).append("\n\n")
            append(item.content).append('\n')
        }
        is Contact -> {
            append(item.displayTitle()).append('\n')
            line("Организация", listOf(item.company, item.jobTitle).filter { it.isNotBlank() }.joinToString(", "))
            item.phones.forEach { line(it.label.ifBlank { "Телефон" }, it.value) }
            item.emails.forEach { line(it.label.ifBlank { "E-mail" }, it.value) }
            line("Адрес", item.address)
            line("Сайт", item.website)
            if (item.birthday > 0) line("День рождения", Fmt.date(item.birthday))
            item.custom.forEach { line(it.label, it.value) }
            if (item.notes.isNotBlank()) append('\n').append(item.notes).append('\n')
        }
        is PasswordEntry -> {
            append(item.displayTitle()).append('\n')
            line("Адрес", item.url)
            line("Логин", item.login)
            if (withPassword) line("Пароль", item.password)
            if (item.notes.isNotBlank()) append('\n').append(item.notes).append('\n')
        }
        is MindMap -> {
            append(MindOps.toMarkdown(item))
        }
    }
    if (item.tags.isNotEmpty()) append('\n').append(item.tags.joinToString(" ") { "#" + it.replace(' ', '_') }).append('\n')
}.trim()

/** Состояние диалогов, общих для всех экранов (показываются в корне приложения). */
object ItemDialogs {
    var share by mutableStateOf<Item?>(null)
    var saveTemplate by mutableStateOf<Item?>(null)
    var pickTemplate by mutableStateOf<Pair<Item, (Item) -> Unit>?>(null)
}

/** «Поделиться» элементом: простой текст сразу, при вложениях/паролях/vCard/ICS — диалог с вариантами. */
fun shareItem(ctx: Context, item: Item) {
    if (item.attachments.isEmpty() && item !is PasswordEntry && item !is Contact && item !is Event) shareText(ctx, item.displayTitle(), itemShareText(item))
    else ItemDialogs.share = item
}

@Composable
fun DropdownShareItem(item: () -> Item, closeMenu: () -> Unit) {
    val ctx = LocalContext.current
    DropdownMenuItem(text = { Text("Поделиться") }, leadingIcon = { Icon(Icons.Filled.Share, null) }, onClick = { closeMenu(); shareItem(ctx, item()) })
}

@Composable
fun DropdownPrintItem(item: () -> Item, closeMenu: () -> Unit) {
    val ctx = LocalContext.current
    DropdownMenuItem(text = { Text("Печать / PDF") }, leadingIcon = { Icon(Icons.Filled.Print, null) }, onClick = { closeMenu(); printItem(ctx, item()) })
}

/** Пункты меню редактора «Применить шаблон…» и «Сохранить как шаблон…». */
@Composable
fun DropdownTemplateItems(item: () -> Item, onApply: (Item) -> Unit, closeMenu: () -> Unit) {
    DropdownMenuItem(text = { Text("Применить шаблон…") }, leadingIcon = { Icon(Icons.Filled.ContentPaste, null) }, onClick = {
        closeMenu(); ItemDialogs.pickTemplate = item() to onApply
    })
    DropdownMenuItem(text = { Text("Сохранить как шаблон…") }, leadingIcon = { Icon(Icons.Filled.Bookmark, null) }, onClick = {
        closeMenu(); ItemDialogs.saveTemplate = item()
    })
}

/** Подсказка «Из шаблона» в новом элементе, если для модуля есть шаблоны. */
@Composable
fun TemplateChip(item: Item, onApply: (Item) -> Unit) {
    val db by Repo.db.collectAsState()
    if (db.templates.none { it.type == item.type }) return
    AssistChip(onClick = { ItemDialogs.pickTemplate = item to onApply }, label = { Text("Из шаблона…") }, leadingIcon = { Icon(Icons.Filled.ContentPaste, null, Modifier.size(18.dp)) })
}

/** Подставить шаблон в редактируемый элемент (id, связи и вложения сохраняются). */
fun applyTemplate(cur: Item, t: Template): Item {
    val tpl = Repo.fromTemplate(t).copyWithId(cur.id)
        .copyCommon(tags = (cur.tags + Repo.fromTemplate(t).tags).distinctBy { tagKey(it) }, links = cur.links, attachments = cur.attachments)
    return when {
        tpl is TaskItem && cur is TaskItem -> tpl.copy(parentId = cur.parentId, due = if (tpl.due == 0L) cur.due else tpl.due)
        tpl is NoteItem && cur is NoteItem -> tpl.copy(parentId = cur.parentId)
        tpl is Event && cur is Event -> {
            val dur = tpl.end - tpl.start
            if (cur.start > 0) tpl.copy(start = cur.start, end = cur.start + dur) else tpl
        }
        else -> tpl
    }
}

/** Диалоги «Поделиться» и шаблонов — размещаются один раз в корне интерфейса. */
@Composable
fun ItemDialogsHost() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    ItemDialogs.share?.let { item ->
        var withFiles by remember(item) { mutableStateOf(true) }
        var withPassword by remember(item) { mutableStateOf(false) }
        var busy by remember(item) { mutableStateOf(false) }
        fun close() { ItemDialogs.share = null }
        fun go(kind: Int) {
            busy = true
            scope.launch {
                runCatching {
                    val text = itemShareText(item, withPassword)
                    val files = ArrayList<File>()
                    withContext(Dispatchers.IO) {
                        val dir = File(ctx.cacheDir, "export/share").apply { mkdirs() }
                        val safe = item.displayTitle().replace(Regex("[/\\\\:*?\"<>|]"), "_").take(60)
                        when (kind) {
                            1 -> files += File(dir, "$safe.vcf").apply { writeText(Vcf.export(listOf(item as Contact))) }
                            2 -> files += File(dir, "$safe.ics").apply { writeText(Ics.export(listOf(item as Event), emptyList())) }
                        }
                        if (withFiles) item.attachments.forEach { files += Repo.attachmentFile(it) }
                    }
                    if (files.isEmpty()) shareText(ctx, item.displayTitle(), text)
                    else {
                        val mime = when {
                            kind == 1 && files.size == 1 -> "text/x-vcard"
                            kind == 2 && files.size == 1 -> "text/calendar"
                            files.size == 1 && item.attachments.size == 1 -> item.attachments[0].mime
                            item.attachments.isNotEmpty() && item.attachments.all { it.isImage } && kind == 0 -> "image/*"
                            else -> "*/*"
                        }
                        shareFiles(ctx, files, mime, item.displayTitle(), if (kind == 0) text else null)
                    }
                }.onFailure { toast(ctx, "Ошибка: ${it.message}") }
                busy = false
                close()
            }
        }
        AlertDialog(
            onDismissRequest = { if (!busy) close() },
            icon = { Icon(Icons.Filled.Share, null) },
            title = { Text("Поделиться") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(item.displayTitle(), style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (item.attachments.isNotEmpty()) SwitchRow("Вложения (${item.attachments.size})", withFiles, { withFiles = it })
                    if (item is PasswordEntry) SwitchRow("Включить пароль", withPassword, { withPassword = it }, sub = "Пароль будет передан открытым текстом")
                    if (item is Contact) OutlinedButton(shape = ButtonShape, onClick = { go(1) }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text("Как файл vCard (.vcf)") }
                    if (item is Event) OutlinedButton(shape = ButtonShape, onClick = { go(2) }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text("Как файл календаря (.ics)") }
                    if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                }
            },
            confirmButton = { TextButton(shape = ButtonShape, enabled = !busy, onClick = { go(0) }) { Text(if (item is Contact || item is Event) "Как текст" else "Поделиться") } },
            dismissButton = { TextButton(shape = ButtonShape, enabled = !busy, onClick = { close() }) { Text("Отмена") } },
        )
    }
    ItemDialogs.saveTemplate?.let { item ->
        var name by remember(item) { mutableStateOf(item.displayTitle().take(60)) }
        AlertDialog(
            onDismissRequest = { ItemDialogs.saveTemplate = null },
            icon = { Icon(Icons.Filled.Bookmark, null) },
            title = { Text("Сохранить как шаблон") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Поля элемента («${item.type.title}») сохранятся как шаблон. Связи и вложения в шаблон не входят.", style = MaterialTheme.typography.bodyMedium)
                    OutlinedTextField(name, { name = it }, label = { Text("Название шаблона") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                TextButton(shape = ButtonShape, enabled = name.isNotBlank(), onClick = {
                    Repo.saveTemplate(item, name); toast(ctx, "Шаблон «${name.trim()}» сохранён"); ItemDialogs.saveTemplate = null
                }) { Text("Сохранить") }
            },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { ItemDialogs.saveTemplate = null }) { Text("Отмена") } },
        )
    }
    ItemDialogs.pickTemplate?.let { (item, onApply) ->
        val db by Repo.db.collectAsState()
        val list = db.templates.filter { it.type == item.type }
        var confirmDel by remember { mutableStateOf<Template?>(null) }
        AlertDialog(
            onDismissRequest = { ItemDialogs.pickTemplate = null },
            icon = { Icon(Icons.Filled.ContentPaste, null) },
            title = { Text("Шаблоны: ${item.type.title.lowercase()}") },
            text = {
                Column {
                    if (list.isEmpty()) Text("Шаблонов пока нет. Откройте элемент и выберите в меню «Сохранить как шаблон…».")
                    list.forEach { t ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).clickable {
                            onApply(applyTemplate(item, t)); ItemDialogs.pickTemplate = null
                        }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(typeIcon(t.type), null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(Modifier.width(12.dp))
                            Text(t.name, Modifier.weight(1f))
                            IconButton(onClick = { confirmDel = t }) { Icon(Icons.Filled.Delete, "Удалить шаблон") }
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(shape = ButtonShape, onClick = { ItemDialogs.pickTemplate = null }) { Text("Закрыть") } },
        )
        confirmDel?.let { t -> ConfirmDialog("Удалить шаблон?", "Шаблон «${t.name}» будет удалён.", "Удалить", onConfirm = { Repo.deleteTemplate(t.id) }, onDismiss = { confirmDel = null }) }
    }
}

// ---------------- Печать ----------------

/** Держим WebView печати, пока идёт печать (см. printHtml). */
private var printView: WebView? = null

private fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

/** HTML-представление элемента для печати / сохранения в PDF через системную печать. */
fun itemHtml(item: Item): String {
    val rows = ArrayList<Pair<String, String>>()
    var body = ""
    when (item) {
        is Event -> {
            rows += "Когда" to (if (item.allDay) Fmt.date(item.start) else Fmt.dateTime(item.start) + " – " + Fmt.time(item.end))
            if (item.location.isNotBlank()) rows += "Место" to item.location
            rows += "Категория" to Repo.db.value.categoryName(item.category)
            if (item.recurrence != Recurrence.NONE) rows += "Повторение" to item.recurrence.title
            body = item.description
        }
        is TaskItem -> {
            rows += "Статус" to item.status.title + " (${item.percent}%)"
            rows += "Приоритет" to Ui.priorityNames.getOrElse(item.priority) { "" }
            if (item.start > 0) rows += "Начало" to Fmt.dateTime(item.start)
            if (item.due > 0) rows += "Срок" to Fmt.dateTime(item.due)
            body = item.notes
        }
        is NoteItem -> { rows += "Изменена" to Fmt.dateTime(item.modified); body = item.content }
        is Contact -> {
            if (item.company.isNotBlank() || item.jobTitle.isNotBlank()) rows += "Организация" to listOf(item.company, item.jobTitle).filter { it.isNotBlank() }.joinToString(", ")
            item.phones.forEach { rows += it.label.ifBlank { "Телефон" } to it.value }
            item.emails.forEach { rows += it.label.ifBlank { "E-mail" } to it.value }
            if (item.address.isNotBlank()) rows += "Адрес" to item.address
            if (item.website.isNotBlank()) rows += "Сайт" to item.website
            if (item.birthday > 0) rows += "День рождения" to Fmt.date(item.birthday)
            item.custom.forEach { rows += it.label to it.value }
            body = item.notes
        }
        is PasswordEntry -> {
            if (item.url.isNotBlank()) rows += "Адрес" to item.url
            if (item.login.isNotBlank()) rows += "Логин" to item.login
            body = item.notes
        }
        is MindMap -> {
            rows += "Узлов" to item.nodes.size.toString()
            body = MindOps.toMarkdown(item)
        }
    }
    if (item.tags.isNotEmpty()) rows += "Теги" to item.tags.joinToString(" ") { "#$it" }
    if (item.attachments.isNotEmpty()) rows += "Вложения" to item.attachments.joinToString(", ") { it.name }
    return """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        body{font-family:sans-serif;font-size:12pt;margin:24px;color:#222}
        h1{font-size:20pt;margin:0 0 12px} table.f{border-collapse:collapse;margin-bottom:16px}
        table.f td{padding:3px 12px 3px 0;vertical-align:top} table.f td:first-child{color:#666}
        table.md{border-collapse:collapse} table.md td,table.md th{border:1px solid #bbb;padding:4px 8px}
        blockquote{border-left:4px solid #9ab;margin:6px 0;padding-left:10px;color:#555}
        pre,code{background:#f1f1f1;font-family:monospace} pre{padding:8px}
        .foot{margin-top:24px;color:#888;font-size:9pt}
        </style></head><body><h1>${esc(item.displayTitle())}</h1><div>${esc(item.type.title)}</div><br>
        <table class="f">${rows.joinToString("") { "<tr><td>${esc(it.first)}</td><td>${esc(it.second)}</td></tr>" }}</table>
        ${mdToHtml(body)}
        <div class="foot">Reslex PIM · ${esc(Fmt.dateTime(now()))}</div></body></html>"""
}

fun printItem(ctx: Context, item: Item) = printHtml(ctx, item.displayTitle(), itemHtml(item))

fun printHtml(ctx: Context, title: String, html: String) {
    val pm = ctx.getSystemService(PrintManager::class.java) ?: run { toast(ctx, "Печать недоступна"); return }
    // предыдущий документ уже передан в систему печати — освобождаем его WebView
    printView?.let { old -> printView = null; runCatching { old.destroy() } }
    val wv = WebView(ctx)
    // только локальный HTML: без JavaScript, сети и доступа к файлам
    wv.settings.javaScriptEnabled = false
    wv.settings.blockNetworkLoads = true
    wv.settings.allowFileAccess = false
    wv.settings.allowContentAccess = false
    wv.webViewClient = object : WebViewClient() {
        override fun onPageFinished(view: WebView, url: String?) {
            runCatching { pm.print("Reslex PIM — $title", view.createPrintDocumentAdapter(title), PrintAttributes.Builder().build()) }
                .onFailure { toast(ctx, "Печать недоступна: ${it.message}") }
        }
    }
    wv.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    // WebView должен жить, пока система печати читает документ, но не дольше экрана:
    // при уничтожении активности ссылка снимается и WebView уничтожается (иначе — утечка Activity).
    printView = wv
    (ctx as? androidx.lifecycle.LifecycleOwner)?.lifecycle?.addObserver(object : androidx.lifecycle.DefaultLifecycleObserver {
        override fun onDestroy(owner: androidx.lifecycle.LifecycleOwner) {
            if (printView === wv) printView = null
            runCatching { wv.destroy() }
        }
    })
}
