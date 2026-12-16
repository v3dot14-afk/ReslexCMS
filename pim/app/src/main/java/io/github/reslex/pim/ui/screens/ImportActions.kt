package io.github.reslex.pim.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.provider.Settings
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import io.github.reslex.pim.ui.theme.ButtonShape
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.SupervisorJob
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.toast
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Общие операции импорта: чтение и разбор файлов выполняются в фоновом потоке,
 * применение к базе — в главном, через [ImportMerge] (без дубликатов при повторном импорте).
 */
object ImportActions {
    /**
     * Прочитать файл с автоопределением кодировки (UTF-8/16, Windows-1251, KOI8-R, CP866) и исправлением
     * «кракозябр» ([repair]; для резервных копий JSON выключено). Вызывать в IO.
     */
    fun readText(ctx: Context, uri: Uri, repair: Boolean = true): String {
        val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: error("Не удалось прочитать файл")
        return TextUtil.decodeBytes(bytes, repair)
    }

    private inline fun applyMerge(crossinline f: (Db) -> ImportMerge.Result): ImportMerge.Result {
        var r: ImportMerge.Result? = null
        Repo.update { d -> f(d).also { r = it }.db }
        return r!!
    }

    suspend fun contacts(list: List<Contact>, what: String = "Контакты"): String {
        if (list.isEmpty()) return "$what: записей не найдено"
        return withContext(Dispatchers.Main) { applyMerge { ImportMerge.contacts(it, list) }.summary(what) }
    }

    suspend fun vcf(text: String): String = contacts(withContext(Dispatchers.Default) { Vcf.import(text) })

    suspend fun ics(text: String): String {
        val (ev, ts) = withContext(Dispatchers.Default) { Ics.import(text) }
        if (ev.isEmpty() && ts.isEmpty()) return "В файле нет событий и задач"
        return withContext(Dispatchers.Main) { applyMerge { ImportMerge.calendar(it, ev, ts) }.summary("Календарь (событий ${ev.size}, задач ${ts.size})") }
    }

    suspend fun csv(kind: CsvKind, items: List<Item>): String = withContext(Dispatchers.Main) {
        applyMerge { d ->
            when (kind) {
                CsvKind.CONTACTS -> ImportMerge.contacts(d, items.filterIsInstance<Contact>())
                CsvKind.TASKS -> ImportMerge.tasks(d, items.filterIsInstance<TaskItem>())
                CsvKind.PASSWORDS -> ImportMerge.passwords(d, items.filterIsInstance<PasswordEntry>())
            }
        }.summary(kind.title)
    }
}

/**
 * Импорт из телефонной книги — состояние на уровне процесса: уход с экрана, поворот или пересоздание
 * активности (бывает на Xiaomi после системного запроса) не теряют ни сам импорт, ни его результат.
 */
object PhoneImport {
    sealed interface St
    data object Idle : St
    data object Reading : St
    /** [trouble] — не удалось: показать подсказки, кнопки «Разрешения», «Из файла .vcf» и отчёт [diag]. */
    data class Done(val msg: String, val trouble: Boolean = false, val diag: String = "") : St

    val state = MutableStateFlow<St>(Idle)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var reading: Deferred<Result<List<Contact>>>? = null
    private var job: Job? = null
    private const val TIMEOUT_MS = 30_000L

    fun show(msg: String, trouble: Boolean, app: Context) {
        if (!trouble) { state.value = Done(msg); return }
        state.value = Done(msg, true, "Сбор сведений…")
        scope.launch {
            val d = withTimeoutOrNull(8_000) { withContext(Dispatchers.IO) { runCatching { PhoneContacts.diagnose(app) }.getOrElse { "Отчёт не собран: ${it.javaClass.simpleName}" } } }
                ?: "Отчёт не собран: система не ответила за 8 с"
            val cur = state.value
            if (cur is Done && cur.msg == msg) state.value = cur.copy(diag = d)
        }
    }

    fun hints(): String = if (PhoneContacts.isXiaomi())
        "На Xiaomi, Redmi и POCO у прошивки свой контроль доступа поверх Android. Нажмите «Разрешения» ниже (или Настройки → Приложения → Все приложения → Reslex PIM → Разрешения приложений) и для «Контакты» выберите «Разрешить» — не «Спрашивать». Если там же есть «Другие разрешения», проверьте и их."
    else "Проверьте: Настройки → Приложения → Reslex PIM → Разрешения → «Контакты» → «Разрешить»."

    /**
     * Разрешение выдано, AppOps «разрешено», а система отдаёт ноль записей — так выглядит «Пустой пропуск»
     * (Blank pass, 空白通行证) китайских прошивок Xiaomi: приложению подставляются пустые данные. Отличить его
     * от действительно пустой адресной книги программно нельзя, поэтому говорим об этом прямо.
     */
    private fun blankPass(app: Context): Boolean = PhoneContacts.isXiaomi() &&
        ContextCompat.checkSelfPermission(app, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED &&
        PhoneContacts.appOpMode(app).let { it == null || it == android.app.AppOpsManager.MODE_ALLOWED || it == 4 }

    private const val BLANK_PASS = "Система отдала приложению пустую адресную книгу, хотя разрешение «Контакты» выдано.\n\n" +
        "Так работает «Пустой пропуск» (Blank pass, 空白通行证) в прошивках Xiaomi для Китая: приложению сообщают, что доступ есть, а вместо контактов подставляют пустые данные. Обойти это из приложения нельзя — только выключить.\n\n" +
        "Как выключить: нажмите «Разрешения» → «Контакты» и выберите «Разрешить» (Allow, 允许), а не «Пустой пропуск». " +
        "Если такого выбора нет: Настройки → «Защита конфиденциальности» (Privacy protection, 隐私保护) → «Специальные разрешения» (Special permissions, 特殊权限) → «Пустой пропуск» и выключите его для Reslex PIM. Затем закройте Reslex PIM полностью и повторите импорт.\n\n" +
        "Без разрешения вообще: в приложении «Контакты» выделите все → «Отправить» (Share) → «vCard» → Reslex PIM. Или «Импорт и экспорт» → «Экспорт в память», затем здесь «Из файла .vcf»."

    private const val VCF_HINT = "Без разрешения: в приложении «Контакты» откройте ⋮ или «Настройки» → «Импорт и экспорт» → «Экспорт в память» (файл .vcf), затем нажмите здесь «Из файла .vcf»."

    fun start(app: Context) {
        if (job?.isActive == true) { state.value = Reading; return }
        state.value = Reading
        job = scope.launch {
            // чтение — отдельной задачей: если прошивка «повесила» запрос к адресной книге, ждём не дольше TIMEOUT_MS
            val r = reading?.takeIf { it.isActive } ?: scope.async(Dispatchers.IO) { runCatching { PhoneContacts.read(app.contentResolver) } }.also { reading = it }
            val res = withTimeoutOrNull(TIMEOUT_MS) { r.await() }
            when {
                res == null -> show("Телефон не отдал контакты за ${TIMEOUT_MS / 1000} с — доступ к адресной книге, похоже, заблокирован.\n\n${hints()}\n\n$VCF_HINT", true, app)
                res.isFailure -> show("Ошибка чтения адресной книги: ${res.exceptionOrNull()?.let { it.message ?: it.javaClass.simpleName }}\n\n${hints()}\n\n$VCF_HINT", true, app)
                res.getOrThrow().isEmpty() && blankPass(app) -> show(BLANK_PASS, true, app)
                res.getOrThrow().isEmpty() -> show("В адресной книге телефона не найдено контактов.\n\nЕсли в приложении «Контакты» они есть, значит система не даёт их прочитать. ${hints()}\n\nКонтакты только на SIM-карте видны не всегда.\n\n$VCF_HINT", true, app)
                else -> {
                    val list = res.getOrThrow()
                    val msg = try {
                        ImportActions.contacts(list, "Контакты телефона") + "\nПрочитано в телефоне: ${list.size}" +
                            PhoneContacts.badRows.let { if (it > 0) "\nПропущено повреждённых записей: $it" else "" }
                    } catch (e: CancellationException) { throw e } catch (e: Throwable) {
                        show("Ошибка импорта: ${e.message ?: e.javaClass.simpleName}", true, app); return@launch
                    }
                    runCatching { Repo.saveNow() }
                    show(msg, false, app)
                }
            }
        }
    }

    fun importVcf(app: Context, uri: Uri) {
        state.value = Reading
        scope.launch {
            val msg = try {
                ImportActions.vcf(withContext(Dispatchers.IO) { ImportActions.readText(app, uri) })
            } catch (e: CancellationException) { throw e } catch (e: Throwable) { "Ошибка импорта: ${e.message ?: e.javaClass.simpleName}" }
            runCatching { Repo.saveNow() }
            state.value = Done(msg)
        }
    }

    /** Экран разрешений приложения: на Xiaomi — свой редактор MIUI/HyperOS, иначе — «О приложении» Android. */
    fun openPermissions(ctx: Context): Boolean {
        val pkg = ctx.packageName
        val tries = buildList {
            if (PhoneContacts.isXiaomi()) {
                add(Intent("miui.intent.action.APP_PERM_EDITOR").setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity").putExtra("extra_pkgname", pkg))
                add(Intent("miui.intent.action.APP_PERM_EDITOR").setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.AppPermissionsEditorActivity").putExtra("extra_pkgname", pkg))
                add(Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname", pkg))
            }
            add(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", pkg, null)))
        }
        return tries.any { runCatching { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess }
    }
}

private fun Context.findActivity(): Activity? {
    var c: Context? = this
    while (c is ContextWrapper) { if (c is Activity) return c; c = c.baseContext }
    return null
}

/**
 * Импорт контактов из адресной книги телефона: запрос разрешения → фоновое чтение → объединение.
 * Каждый шаг виден: сразу открывается окно «Чтение контактов…», итог и ошибки — диалогом с подсказками
 * и техническим отчётом. Если разрешение отклонено навсегда — переход в настройки, после возврата импорт продолжается сам.
 */
@Composable
fun rememberPhoneContactsImporter(): () -> Unit {
    val ctx = LocalContext.current
    val app = ctx.applicationContext
    val st by PhoneImport.state.collectAsState()
    var askSettings by remember { mutableStateOf(false) }
    var waitSettings by rememberSaveable { mutableStateOf(false) }
    var requested by rememberSaveable { mutableStateOf(false) }
    var hideProgress by remember { mutableStateOf(false) }
    val uiScope = rememberCoroutineScope()
    val clipboard = LocalClipboardManager.current
    fun granted() = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED
    fun onPermission(ok: Boolean) {
        if (!requested) return
        requested = false
        when {
            ok || granted() -> PhoneImport.start(app)
            // система больше не показывает запрос (отказ «навсегда», запрет политикой или прошивкой) — только через настройки
            ctx.findActivity()?.let { ActivityCompat.shouldShowRequestPermissionRationale(it, Manifest.permission.READ_CONTACTS) } != true -> askSettings = true
            else -> PhoneImport.show("Без разрешения «Контакты» прочитать адресную книгу нельзя. Нажмите «Импорт из телефонной книги» ещё раз и выберите «Разрешить».", true, app)
        }
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { onPermission(it) }
    val vcfPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> uri?.let { PhoneImport.importVcf(app, it) } }
    val owner = remember(ctx) { ctx.findActivity() as? LifecycleOwner }
    DisposableEffect(owner) {
        if (owner == null) return@DisposableEffect onDispose { }
        val obs = LifecycleEventObserver { _, e ->
            if (e != Lifecycle.Event.ON_RESUME) return@LifecycleEventObserver
            if (waitSettings) {
                // возврат из настроек Android: если разрешение выдали — продолжить импорт
                waitSettings = false
                if (granted()) PhoneImport.start(app)
                else PhoneImport.show("Разрешение «Контакты» по-прежнему не выдано.", true, app)
            } else if (requested) {
                // некоторые прошивки (Xiaomi) не возвращают результат запроса разрешения — не оставляем нажатие без ответа
                uiScope.launch { delay(1200); onPermission(granted()) }
            }
        }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    if (askSettings) AlertDialog(
        onDismissRequest = { askSettings = false },
        title = { Text("Нужно разрешение «Контакты»") },
        text = { Text("Доступ к контактам отклонён, и Android больше не показывает запрос. " + PhoneImport.hints() + " После возврата импорт начнётся автоматически.") },
        confirmButton = {
            TextButton(shape = ButtonShape, onClick = {
                askSettings = false
                waitSettings = PhoneImport.openPermissions(ctx)
                if (!waitSettings) toast(ctx, "Не удалось открыть настройки")
            }) { Text("Открыть настройки") }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = { askSettings = false }) { Text("Отмена") } },
    )
    when (val s = st) {
        PhoneImport.Reading -> if (!hideProgress) AlertDialog(
            onDismissRequest = { },
            title = { Text("Импорт из телефона") },
            text = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.size(28.dp))
                    Spacer(Modifier.width(16.dp))
                    Text("Чтение контактов телефона…")
                }
            },
            confirmButton = { TextButton(shape = ButtonShape, onClick = { hideProgress = true }) { Text("Скрыть") } },
        )
        is PhoneImport.Done -> AlertDialog(
            onDismissRequest = { PhoneImport.state.value = PhoneImport.Idle },
            title = { Text("Импорт из телефона") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Text(s.msg)
                    if (s.trouble) {
                        Spacer(Modifier.height(8.dp))
                        Row {
                            TextButton(shape = ButtonShape, onClick = { waitSettings = PhoneImport.openPermissions(ctx); PhoneImport.state.value = PhoneImport.Idle }) { Text("Разрешения") }
                            TextButton(shape = ButtonShape, onClick = { PhoneImport.state.value = PhoneImport.Idle; vcfPicker.launch(arrayOf("text/x-vcard", "text/vcard", "text/directory", "*/*")) }) { Text("Из файла .vcf") }
                        }
                        Spacer(Modifier.height(8.dp))
                        Text("Отчёт для разработчика", style = MaterialTheme.typography.labelLarge)
                        SelectionContainer { Text(s.diag, style = MaterialTheme.typography.bodySmall) }
                        TextButton(shape = ButtonShape, onClick = {
                            clipboard.setText(AnnotatedString(s.msg.substringBefore('\n') + "\n" + s.diag)); toast(ctx, "Отчёт скопирован")
                        }) { Text("Копировать отчёт") }
                    }
                }
            },
            confirmButton = { TextButton(shape = ButtonShape, onClick = { PhoneImport.state.value = PhoneImport.Idle }) { Text("OK") } },
        )
        else -> {}
    }
    return {
        hideProgress = false
        if (granted()) PhoneImport.start(app)
        else {
            requested = true
            runCatching { launcher.launch(Manifest.permission.READ_CONTACTS) }.onFailure { requested = false; askSettings = true }
        }
    }
}
