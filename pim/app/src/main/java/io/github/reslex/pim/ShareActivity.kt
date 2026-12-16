package io.github.reslex.pim

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.LinkPickerDialog
import io.github.reslex.pim.ui.LocalNav
import io.github.reslex.pim.ui.MergeDbDialog
import io.github.reslex.pim.ui.Nav
import io.github.reslex.pim.ui.OpenDbFileDialog
import io.github.reslex.pim.ui.attachmentIcon
import io.github.reslex.pim.ui.nextHour
import io.github.reslex.pim.ui.theme.ReslexPimTheme
import io.github.reslex.pim.ui.toast
import io.github.reslex.pim.ui.typeIcon
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import io.github.reslex.pim.ui.theme.ButtonShape

/** Что передали из другого приложения. */
data class SharedPayload(
    val subject: String,
    val text: String,
    val files: List<Uri>,
    val fromSelection: Boolean,
)

/**
 * Окно «Сохранить в Reslex» — открывается из меню «Поделиться» любого приложения
 * (текст, ссылка, фото, файлы) и из меню выделенного текста («В Reslex»).
 * Из переданного создаётся заметка, задача, событие, контакт или запись пароля;
 * файлы становятся вложениями. Текст можно дописать в существующую заметку.
 * Файлы .vcf / .ics импортируются, файл базы (.rpim или расширение версий до 2.1) открывается или объединяется с текущей.
 */
class ShareActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val payload = parse(intent)
        if (payload == null) { finish(); return }
        setContent {
            val theme by Prefs.theme.collectAsState()
            ReslexPimTheme(theme) {
                CompositionLocalProvider(LocalNav provides remember { Nav() }) {
                    ShareSheet(payload, onClose = { finish() }, onOpen = { ref -> openInApp(ref) })
                }
            }
        }
    }

    private fun openInApp(ref: String?) {
        val i = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        if (ref != null) i.putExtra("ref", ref).putExtra("tok", Prefs.intentToken)
        startActivity(i)
        finish()
    }

    /**
     * `file://` из чужого намерения не должен указывать внутрь каталога самого приложения:
     * иначе другое приложение может «поделиться» нашей же базой и вынести её как вложение.
     * `content://` от своего FileProvider тоже отсекается — наружу он отдаёт только экспорт.
     * Исключение — папка `files/inbox`: приложение само туда ничего не пишет, её заполняют снаружи
     * (`adb root` в стресс-тесте), поэтому вынести через неё данные приложения нельзя.
     */
    private fun safeUri(u: Uri): Boolean = runCatching {
        when (u.scheme?.lowercase()) {
            "content" -> u.authority?.startsWith(packageName + ".") != true
            "file" -> {
                val f = java.io.File(u.path ?: return false).canonicalFile
                val own = listOfNotNull(applicationInfo.dataDir, filesDir.parent)
                    .map { java.io.File(it).canonicalPath + java.io.File.separator }
                val inbox = java.io.File(filesDir, "inbox").canonicalPath + java.io.File.separator
                f.path.startsWith(inbox) || own.none { (f.path + java.io.File.separator).startsWith(it) }
            }
            else -> false
        }
    }.getOrDefault(false)

    @Suppress("DEPRECATION")
    private fun parse(i: Intent?): SharedPayload? {
        i ?: return null
        return when (i.action) {
            Intent.ACTION_PROCESS_TEXT -> {
                val t = io.github.reslex.pim.data.Encodings.repairMojibake(i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString().orEmpty())
                if (t.isBlank()) null else SharedPayload("", t, emptyList(), true)
            }
            Intent.ACTION_SEND, Intent.ACTION_SEND_MULTIPLE -> {
                // текст из чужих приложений иногда приходит «кракозябрами» (UTF-8, прочитанный как Windows-1251)
                val text = io.github.reslex.pim.data.Encodings.repairMojibake(i.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString().orEmpty().take(Repo.MAX_TEXT_CHARS))
                val subject = io.github.reslex.pim.data.Encodings.repairMojibake(i.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty())
                val files = ArrayList<Uri>()
                if (i.action == Intent.ACTION_SEND) {
                    (if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java) else i.getParcelableExtra(Intent.EXTRA_STREAM) as? Uri)
                        ?.let { files += it }
                } else {
                    (if (Build.VERSION.SDK_INT >= 33) i.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) else i.getParcelableArrayListExtra(Intent.EXTRA_STREAM))
                        ?.let { files += it }
                }
                if (files.isEmpty()) i.clipData?.let { c -> for (k in 0 until c.itemCount) c.getItemAt(k).uri?.let { files += it } }
                val safe = files.distinct().filter { safeUri(it) }
                if (text.isBlank() && safe.isEmpty() && subject.isBlank()) null else SharedPayload(subject, text, safe, false)
            }
            else -> null
        }
    }
}

private enum class Target(val title: String, val type: ItemType) {
    NOTE("Заметка", ItemType.NOTE), TASK("Задача", ItemType.TASK), EVENT("Событие", ItemType.EVENT),
    CONTACT("Контакт", ItemType.CONTACT), PASSWORD("Пароль", ItemType.PASSWORD),
}

@Composable
private fun ShareSheet(p: SharedPayload, onClose: () -> Unit, onOpen: (String?) -> Unit) {
    val locked by Repo.locked.collectAsState()
    Box(
        Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.45f))
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { onClose() },
        contentAlignment = Alignment.BottomCenter,
    ) {
        Surface(
            shape = RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp),
            tonalElevation = 2.dp,
            modifier = Modifier.fillMaxWidth().heightIn(max = 640.dp)
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { },
        ) {
            Column(Modifier.navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Archive, null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Сохранить в Reslex", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        Text("База «${Repo.currentName.collectAsState().value}»", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    IconButton(onClick = onClose) { Icon(Icons.Filled.Close, "Закрыть") }
                }
                if (locked) UnlockBox() else ShareForm(p, onClose, onOpen)
            }
        }
    }
}

@Composable
private fun UnlockBox() {
    var pass by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    fun go() {
        if (pass.isEmpty() || busy) return
        busy = true
        scope.launch { if (!Repo.unlock(pass)) { error = "Неверный пароль"; pass = "" }; busy = false }
    }
    Text("База зашифрована. Введите мастер-пароль, чтобы сохранить данные.")
    OutlinedTextField(
        pass, { pass = it; error = null }, label = { Text("Мастер-пароль") }, singleLine = true,
        isError = error != null, supportingText = { error?.let { Text(it) } },
        visualTransformation = PasswordVisualTransformation(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { go() }),
        modifier = Modifier.fillMaxWidth(),
    )
    Button(shape = ButtonShape, onClick = { go() }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text("Разблокировать") }
}

private data class FileInfo(val uri: Uri, val name: String, val mime: String)

@Composable
private fun ShareForm(p: SharedPayload, onClose: () -> Unit, onOpen: (String?) -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    val files = remember(p) {
        p.files.map { u ->
            val name = Repo.displayName(u) ?: u.lastPathSegment?.substringAfterLast('/') ?: "файл"
            FileInfo(u, name, runCatching { ctx.contentResolver.getType(u) }.getOrNull() ?: "")
        }
    }
    val text = p.text.trim()
    val urls = remember(text) { TextUtil.urlsIn(text) }
    val firstLine = text.lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }.orEmpty()
    var title by remember {
        mutableStateOf(
            p.subject.ifBlank {
                when {
                    firstLine.isNotEmpty() && firstLine.length <= 80 && !(urls.size == 1 && firstLine == urls[0]) -> firstLine
                    files.isNotEmpty() -> files[0].name.substringBeforeLast('.')
                    urls.isNotEmpty() -> Uri.parse(urls[0]).host?.removePrefix("www.") ?: "Ссылка"
                    else -> firstLine.take(80)
                }
            },
        )
    }
    val dbFile = files.singleOrNull()?.takeIf { io.github.reslex.pim.data.PimDatabase.isDbFileName(it.name) }
    fun isVcf(f: FileInfo) = f.name.endsWith(".vcf", true) || f.mime.contains("vcard", true) || f.mime == "text/directory"
    // «Контакты» → выделить все → «Отправить»: один общий .vcf, по файлу на контакт или текст vCard
    val vcfs = files.takeIf { it.isNotEmpty() && it.all { f -> isVcf(f) } }.orEmpty()
    val vcfText = text.takeIf { files.isEmpty() && it.contains("BEGIN:VCARD", true) }
    val vcf = vcfs.firstOrNull() ?: vcfText?.let { FileInfo(Uri.EMPTY, "vCard", "text/x-vcard") }
    var done by remember { mutableStateOf<String?>(null) }
    // итог — прямо в окне: на Xiaomi всплывающие сообщения приложения часто не видны
    done?.let { msg ->
        Text(msg)
        Button(shape = ButtonShape, onClick = onClose, modifier = Modifier.fillMaxWidth()) { Text("Готово") }
        return
    }
    val ics = files.singleOrNull()?.takeIf { it.name.endsWith(".ics", true) || it.mime.contains("calendar") }
    var target by remember { mutableStateOf(if (TextUtil.emailsIn(text).isNotEmpty() && TextUtil.phonesIn(text).isNotEmpty() && text.length < 300) Target.CONTACT else Target.NOTE) }
    var busy by remember { mutableStateOf(false) }
    var pickNote by remember { mutableStateOf(false) }
    var dbAction by remember { mutableIntStateOf(0) } // 1 открыть, 2 объединить

    if (dbFile != null) {
        Text("Файл базы данных «${dbFile.name}»", fontWeight = FontWeight.SemiBold)
        Button(shape = ButtonShape, onClick = { dbAction = 1 }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Filled.Storage, null); Spacer(Modifier.width(8.dp)); Text("Открыть как отдельную базу") }
        OutlinedButton(shape = ButtonShape, onClick = { dbAction = 2 }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Filled.MergeType, null); Spacer(Modifier.width(8.dp)); Text("Объединить с текущей базой") }
        if (dbAction == 1) OpenDbFileDialog(dbFile.uri) { onOpen(null) }
        if (dbAction == 2) MergeDbDialog(dbFile.uri) { onOpen(null) }
        return
    }

    // предпросмотр
    if (text.isNotEmpty()) {
        Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = RoundedCornerShape(4.dp), modifier = Modifier.fillMaxWidth()) {
            Text(text.take(600), maxLines = 6, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(12.dp))
        }
    }
    files.forEach { f ->
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(attachmentIcon(Attachment(name = f.name, mime = f.mime)), null, tint = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(10.dp))
            Text(f.name, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
    if (files.isNotEmpty()) Text("Файлы будут сохранены во вложения внутри базы.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

    if (vcf != null || ics != null) {
        Button(shape = ButtonShape, enabled = !busy, onClick = {
            busy = true
            scope.launch {
                val t0 = android.os.SystemClock.elapsedRealtime()
                val msg = withContext(Dispatchers.IO) {
                    runCatching {
                        if (vcf != null) {
                            val s = vcfText ?: vcfs.joinToString("\n") { io.github.reslex.pim.ui.screens.ImportActions.readText(ctx, it.uri) }
                            io.github.reslex.pim.ui.screens.ImportActions.vcf(s) + if (vcfs.size > 1) "\nФайлов: ${vcfs.size}" else ""
                        } else io.github.reslex.pim.ui.screens.ImportActions.ics(io.github.reslex.pim.ui.screens.ImportActions.readText(ctx, ics!!.uri))
                    }.getOrElse { "Ошибка импорта: ${it.message ?: it.javaClass.simpleName}" }
                }
                runCatching { Repo.saveNow() }
                // время импорта — для смоук-теста (logcat -s ReslexImport)
                android.util.Log.i("ReslexImport", "done ms=${android.os.SystemClock.elapsedRealtime() - t0} | ${msg.replace('\n', ' ')}")
                busy = false; done = msg
            }
        }, modifier = Modifier.fillMaxWidth()) {
            Icon(if (vcf != null) Icons.Filled.Contacts else Icons.Filled.Event, null); Spacer(Modifier.width(8.dp))
            Text(if (vcf != null) "Импортировать контакты" else "Импортировать в календарь")
        }
        Text("или сохранить файл как вложение:", style = MaterialTheme.typography.bodySmall)
    }

    // куда сохранить
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Target.entries.forEach { t ->
            FilterChip(selected = target == t, onClick = { target = t }, label = { Text(t.title) }, leadingIcon = { Icon(typeIcon(t.type), null, Modifier.size(18.dp)) })
        }
    }
    OutlinedTextField(title, { title = it }, label = { Text(if (target == Target.CONTACT) "Имя" else "Название") }, singleLine = true, modifier = Modifier.fillMaxWidth())
    if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())

    fun build(onDone: (Item) -> Unit) {
        busy = true
        scope.launch {
            val atts = ArrayList<Attachment>()
            val errors = ArrayList<String>()
            withContext(Dispatchers.IO) {
                files.forEach { f -> runCatching { Repo.addAttachment(f.uri, f.name) }.onSuccess { atts += it }.onFailure { errors += "${f.name}: ${it.message}" } }
            }
            if (errors.isNotEmpty()) toast(ctx, "Не удалось сохранить: ${errors.first()}")
            val links = urls.take(5).map { ExtLink.URL + it }
            val name = title.trim()
            val body = if (p.subject.isNotBlank() || name != firstLine) text else text.lines().dropWhile { it.isBlank() }.drop(1).joinToString("\n").trim()
            val item: Item = when (target) {
                Target.NOTE -> NoteItem(title = name, content = body, attachments = atts, links = links)
                Target.TASK -> TaskItem(title = name.ifBlank { "Задача" }, notes = body, attachments = atts, links = links)
                Target.EVENT -> {
                    val st = nextHour()
                    Event(title = name.ifBlank { "Событие" }, description = body, start = st, end = st + Fmt.HOUR, reminderMin = Prefs.defaultReminder, attachments = atts, links = links)
                }
                Target.CONTACT -> {
                    val emails = TextUtil.emailsIn(text).map { LV("Личный", it) }
                    val phones = TextUtil.phonesIn(text).map { LV("Мобильный", it) }
                    val parts = name.split(' ').filter { it.isNotBlank() }
                    val isName = name.isNotBlank() && !name.contains('@') && name.count { it.isDigit() } < 5
                    Contact(
                        firstName = if (isName) parts.firstOrNull().orEmpty() else "", lastName = if (isName) parts.drop(1).joinToString(" ") else "",
                        emails = emails, phones = phones, website = urls.firstOrNull().orEmpty(), notes = text, attachments = atts,
                    )
                }
                Target.PASSWORD -> PasswordEntry(
                    title = name.ifBlank { urls.firstOrNull()?.let { Uri.parse(it).host } ?: "Запись" }, url = urls.firstOrNull().orEmpty(),
                    login = TextUtil.emailsIn(text).firstOrNull().orEmpty(), notes = text, attachments = atts,
                )
            }
            Repo.save(item)
            Repo.saveNow()
            busy = false
            onDone(item)
        }
    }

    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedButton(shape = ButtonShape, enabled = !busy, onClick = { build { onOpen(it.ref) } }, modifier = Modifier.weight(1f)) { Text("Открыть") }
        Button(shape = ButtonShape, enabled = !busy, onClick = { build { toast(ctx, savedMessage(it)); onClose() } }, modifier = Modifier.weight(1f)) { Text("Сохранить") }
    }
    TextButton(shape = ButtonShape, enabled = !busy, onClick = { pickNote = true }, modifier = Modifier.fillMaxWidth()) {
        Icon(Icons.Filled.NoteAdd, null); Spacer(Modifier.width(8.dp)); Text("Дописать в существующую заметку…")
    }
    if (pickNote) LinkPickerDialog(exclude = emptySet(), filter = ItemType.NOTE, onDismiss = { pickNote = false }, onPick = { ref ->
        pickNote = false
        val n = Repo.db.value.find(ref) as? NoteItem ?: return@LinkPickerDialog
        busy = true
        scope.launch {
            val atts = withContext(Dispatchers.IO) { files.mapNotNull { f -> runCatching { Repo.addAttachment(f.uri, f.name) }.getOrNull() } }
            val add = listOfNotNull(
                p.subject.takeIf { it.isNotBlank() }?.let { "**$it**" },
                text.takeIf { it.isNotEmpty() },
            ).joinToString("\n")
            val content = if (add.isEmpty()) n.content else (n.content.trimEnd() + (if (n.content.isBlank()) "" else "\n\n---\n") + "*${Fmt.dateTime(now())}*\n" + add)
            Repo.save(n.copy(content = content, attachments = n.attachments + atts, links = (n.links + urls.take(5).map { ExtLink.URL + it }).distinct(), modified = now()))
            Repo.saveNow()
            busy = false
            toast(ctx, "Добавлено в «${n.displayTitle()}»")
            onClose()
        }
    })
}

private fun savedMessage(i: Item) = when (i.type) {
    ItemType.NOTE -> "Заметка сохранена в Reslex"
    ItemType.TASK -> "Задача сохранена в Reslex"
    ItemType.EVENT -> "Событие сохранено в Reslex"
    ItemType.CONTACT -> "Контакт сохранён в Reslex"
    ItemType.PASSWORD -> "Запись сохранена в Reslex"
    ItemType.MINDMAP -> "Карта сохранена в Reslex"
}
