package io.github.reslex.pim.autofill

import android.app.PendingIntent
import android.app.assist.AssistStructure
import android.content.Context
import android.content.Intent
import android.os.CancellationSignal
import android.service.autofill.*
import android.text.InputType
import android.view.View
import android.view.autofill.AutofillId
import android.view.autofill.AutofillValue
import android.widget.RemoteViews
import io.github.reslex.pim.R
import io.github.reslex.pim.data.*

/** Найденные в окне поля логина и пароля, а также приложение/сайт. */
data class ParsedForm(
    val username: List<AutofillId>,
    val password: List<AutofillId>,
    val packageName: String,
    val webDomain: String,
    val usernameValue: String = "",
    val passwordValue: String = "",
) {
    val allIds: List<AutofillId> get() = username + password
    val isEmpty: Boolean get() = username.isEmpty() && password.isEmpty()
}

object FormParser {
    private val userWords = listOf("user", "login", "email", "e-mail", "mail", "phone", "логин", "почт", "имя польз", "телефон", "account", "username")
    private val passWords = listOf("pass", "pwd", "парол", "pin")

    fun parse(structure: AssistStructure): ParsedForm {
        val user = ArrayList<AutofillId>()
        val pass = ArrayList<AutofillId>()
        var domain = ""
        var userVal = ""
        var passVal = ""
        fun visit(n: AssistStructure.ViewNode) {
            n.webDomain?.takeIf { it.isNotBlank() && domain.isEmpty() }?.let { domain = it }
            val id = n.autofillId
            if (id != null && n.autofillType == View.AUTOFILL_TYPE_TEXT && n.visibility == View.VISIBLE) {
                val hints = n.autofillHints?.map { it.lowercase() }.orEmpty()
                val html = n.htmlInfo?.attributes?.associate { (it.first ?: "").lowercase() to (it.second ?: "").lowercase() }.orEmpty()
                val text = listOfNotNull(n.idEntry, n.hint, html["name"], html["id"], html["autocomplete"], html["placeholder"]).joinToString(" ").lowercase()
                val variation = n.inputType and InputType.TYPE_MASK_VARIATION
                val cls = n.inputType and InputType.TYPE_MASK_CLASS
                val isPassInput = cls == InputType.TYPE_CLASS_TEXT && (variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
                    variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD || variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD) ||
                    cls == InputType.TYPE_CLASS_NUMBER && (n.inputType and InputType.TYPE_NUMBER_VARIATION_PASSWORD) != 0 ||
                    html["type"] == "password"
                val isPass = hints.any { "password" in it } || isPassInput || (hints.isEmpty() && passWords.any { it in text } && "new" !in text)
                val isUser = !isPass && (hints.any { it.contains("username") || it.contains("email") || it.contains("phone") } ||
                    variation == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS || variation == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS ||
                    html["type"] == "email" || userWords.any { it in text })
                val v = n.autofillValue?.takeIf { it.isText }?.textValue?.toString().orEmpty()
                if (isPass) { pass += id; if (v.isNotEmpty()) passVal = v }
                else if (isUser) { user += id; if (v.isNotEmpty()) userVal = v }
            }
            for (i in 0 until n.childCount) visit(n.getChildAt(i))
        }
        for (i in 0 until structure.windowNodeCount) visit(structure.getWindowNodeAt(i).rootViewNode)
        // поле перед паролем без явных признаков считаем логином
        if (user.isEmpty() && pass.isNotEmpty()) {
            var prev: AutofillId? = null
            var found: AutofillId? = null
            fun scan(n: AssistStructure.ViewNode) {
                val id = n.autofillId
                if (id != null && n.autofillType == View.AUTOFILL_TYPE_TEXT && n.visibility == View.VISIBLE) {
                    if (id == pass.first() && found == null) found = prev
                    if (id !in pass) prev = id
                }
                for (i in 0 until n.childCount) scan(n.getChildAt(i))
            }
            for (i in 0 until structure.windowNodeCount) scan(structure.getWindowNodeAt(i).rootViewNode)
            found?.let { user += it }
        }
        val pkg = structure.activityComponent?.packageName.orEmpty()
        return ParsedForm(user.distinct(), pass.distinct(), pkg, domain.lowercase().removePrefix("www."), userVal, passVal)
    }
}

object AutofillMatch {
    private val ignorePkgParts = setOf("com", "org", "net", "ru", "android", "app", "mobile", "client", "www", "io", "co")

    /**
     * Подходит ли запись форме. Сайты — по домену (точно или поддомен). Приложения — по имени пакета,
     * записанному в адресе (androidapp://пакет) или заметке записи. Догадки по словам из имени пакета
     * и названия записи ([fuzzy]) не предлагаются в выпадающем списке автоматически: приложение
     * с похожим именем пакета (например, поддельный «банк») не должно получать подсказки паролей —
     * такие записи только поднимаются наверх в окне ручного выбора.
     */
    fun matches(p: PasswordEntry, form: ParsedForm, fuzzy: Boolean = false): Boolean {
        val host = Favicons.hostOf(p.url).orEmpty()
        if (form.webDomain.isNotEmpty()) {
            val d = form.webDomain.lowercase().trim().trimEnd('.').removePrefix("www.")
            if (host.isEmpty() || '.' !in d) return false
            return d == host || d.endsWith(".$host") || host.endsWith(".$d")
        }
        val pkg = form.packageName.lowercase()
        if (pkg.isEmpty()) return false
        if (p.url.contains(pkg, ignoreCase = true) || p.notes.contains(pkg, ignoreCase = true)) return true
        if (!fuzzy) return false
        val parts = pkg.split('.').filter { it.length > 2 && it !in ignorePkgParts }
        val words = (host.split('.') + p.title.lowercase().split(' ', '.', '-')).filter { it.length > 2 && it !in ignorePkgParts }
        return parts.any { part -> words.any { w -> w == part || (part.length >= 4 && w.startsWith(part)) || (w.length >= 4 && part.startsWith(w)) } }
    }

    fun find(d: Db, form: ParsedForm, fuzzy: Boolean = false): List<PasswordEntry> =
        d.passwords.alive().filter { matches(it, form, fuzzy) }.sortedByDescending { it.modified }
}

class ReslexAutofillService : AutofillService() {

    override fun onFillRequest(request: FillRequest, cancellationSignal: CancellationSignal, callback: FillCallback) {
        val structure = request.fillContexts.lastOrNull()?.structure ?: return callback.onSuccess(null)
        val form = FormParser.parse(structure)
        if (form.isEmpty || form.packageName == packageName) return callback.onSuccess(null)
        val resp = FillResponse.Builder()
        if (Repo.locked.value) {
            // база зашифрована и заблокирована: предлагаем разблокировать
            val sender = AutofillAuthActivity.intentSender(this, form, pick = false)
            resp.setAuthentication(form.allIds.toTypedArray(), sender, presentation(this, "Reslex: разблокируйте, чтобы заполнить"))
        } else {
            val list = AutofillMatch.find(Repo.db.value, form).take(5)
            list.forEach { resp.addDataset(dataset(this, it, form)) }
            // всегда можно выбрать любую запись вручную
            val pickSender = AutofillAuthActivity.intentSender(this, form, pick = true)
            resp.addDataset(
                Dataset.Builder(presentation(this, if (list.isEmpty()) "Reslex: выбрать запись…" else "Reslex: другая запись…")).apply {
                    form.allIds.forEach { setValue(it, null) }
                    setAuthentication(pickSender)
                }.build()
            )
        }
        if (form.password.isNotEmpty()) {
            val type = SaveInfo.SAVE_DATA_TYPE_PASSWORD or (if (form.username.isNotEmpty()) SaveInfo.SAVE_DATA_TYPE_USERNAME else 0)
            val b = SaveInfo.Builder(type, form.password.toTypedArray())
            if (form.username.isNotEmpty()) b.setOptionalIds(form.username.toTypedArray())
            resp.setSaveInfo(b.build())
        }
        callback.onSuccess(runCatching { resp.build() }.getOrNull())
    }

    override fun onSaveRequest(request: SaveRequest, callback: SaveCallback) {
        val structure = request.fillContexts.lastOrNull()?.structure ?: return callback.onSuccess()
        val form = FormParser.parse(structure)
        if (form.passwordValue.isEmpty()) return callback.onSuccess()
        if (Repo.locked.value) return callback.onFailure("Разблокируйте Reslex PIM, чтобы сохранить пароль")
        val d = Repo.db.value
        val existing = d.passwords.alive().firstOrNull { AutofillMatch.matches(it, form) && it.login.equals(form.usernameValue, ignoreCase = true) }
        if (existing != null) {
            if (existing.password != form.passwordValue) Repo.save(existing.copy(password = form.passwordValue, modified = now()))
        } else {
            val url = if (form.webDomain.isNotEmpty()) "https://${form.webDomain}" else "androidapp://${form.packageName}"
            val title = form.webDomain.ifEmpty { appLabel(this, form.packageName) }
            Repo.save(PasswordEntry(title = title, login = form.usernameValue, password = form.passwordValue, url = url))
        }
        Repo.saveNow()
        callback.onSuccess()
    }

    companion object {
        fun presentation(ctx: Context, text: String): RemoteViews =
            RemoteViews(ctx.packageName, R.layout.autofill_item).apply { setTextViewText(R.id.autofill_text, text) }

        fun dataset(ctx: Context, p: PasswordEntry, form: ParsedForm): Dataset {
            val label = p.displayTitle() + if (p.login.isNotBlank()) " · ${p.login}" else ""
            val b = Dataset.Builder(presentation(ctx, label))
            form.username.forEach { b.setValue(it, AutofillValue.forText(p.login), presentation(ctx, label)) }
            form.password.forEach { b.setValue(it, AutofillValue.forText(p.password), presentation(ctx, label)) }
            return b.build()
        }

        fun appLabel(ctx: Context, pkg: String): String = runCatching {
            val pm = ctx.packageManager
            pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
        }.getOrDefault(pkg)
    }
}
