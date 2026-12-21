package io.github.reslex.pim.autofill

import android.app.Activity
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.IntentSender
import android.os.Build
import android.os.Bundle
import android.service.autofill.FillResponse
import android.view.autofill.AutofillId
import android.view.autofill.AutofillManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.LockScreen
import io.github.reslex.pim.ui.theme.ReslexPimTheme

/**
 * Окно автозаполнения: разблокировка базы (если она зашифрована) и выбор записи пароля.
 * pick = false — разблокировка всего ответа (результат — FillResponse);
 * pick = true — выбор записи для одного набора (результат — Dataset).
 */
class AutofillAuthActivity : ComponentActivity() {
    private lateinit var form: ParsedForm
    private var pick = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val user = ids(EXTRA_USER)
        val pass = ids(EXTRA_PASS)
        form = ParsedForm(user, pass, intent.getStringExtra(EXTRA_PKG).orEmpty(), intent.getStringExtra(EXTRA_DOMAIN).orEmpty())
        pick = intent.getBooleanExtra(EXTRA_PICK, false)
        // список паролей не должен попадать в снимки экрана и превью недавних приложений
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        setContent {
            val theme by Prefs.theme.collectAsState()
            ReslexPimTheme(theme) {
                val locked by Repo.locked.collectAsState()
                if (locked) LockScreen()
                else {
                    val matches = remember { AutofillMatch.find(Repo.db.value, form) }
                    LaunchedEffect(Unit) { if (!pick && matches.isNotEmpty()) finishWithResponse(matches.take(5)) }
                    if (pick || matches.isEmpty()) Picker { finishWith(it) }
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun ids(key: String): List<AutofillId> =
        (if (Build.VERSION.SDK_INT >= 33) intent.getParcelableArrayListExtra(key, AutofillId::class.java) else intent.getParcelableArrayListExtra<AutofillId>(key)).orEmpty()

    private fun finishWithResponse(list: List<PasswordEntry>) {
        val b = FillResponse.Builder()
        list.forEach { b.addDataset(ReslexAutofillService.dataset(this, it, form)) }
        setResult(Activity.RESULT_OK, Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, b.build()))
        finish()
    }

    private fun finishWith(p: PasswordEntry) {
        if (pick) {
            setResult(Activity.RESULT_OK, Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, ReslexAutofillService.dataset(this, p, form)))
            finish()
        } else finishWithResponse(listOf(p))
    }

    @OptIn(ExperimentalMaterial3Api::class)
    @Composable
    private fun Picker(onPick: (PasswordEntry) -> Unit) {
        var q by remember { mutableStateOf("") }
        // вероятные записи (по словам из имени пакета) — сверху, но выбирает их только пользователь
        val all = remember {
            val likely = AutofillMatch.find(Repo.db.value, form, fuzzy = true).map { it.id }.toSet()
            Repo.db.value.passwords.alive().sortedWith(compareBy({ it.id !in likely }, { it.displayTitle().lowercase() }))
        }
        val list = all.filter { q.isBlank() || it.searchText().contains(q, ignoreCase = true) }
        val target = form.webDomain.ifEmpty { ReslexAutofillService.appLabel(this, form.packageName) }
        Scaffold(topBar = { TopAppBar(title = { Text("Заполнить: $target", maxLines = 1, overflow = TextOverflow.Ellipsis) }, colors = io.github.reslex.pim.ui.theme.reslexBarColors()) }) { p ->
            Column(Modifier.padding(p).fillMaxSize().imePadding()) {
                OutlinedTextField(q, { q = it }, leadingIcon = { Icon(Icons.Filled.Search, null) }, placeholder = { Text("Поиск записи") },
                    singleLine = true, modifier = Modifier.fillMaxWidth().padding(12.dp))
                if (list.isEmpty()) Text("Нет записей", modifier = Modifier.padding(16.dp))
                LazyColumn {
                    items(list, key = { it.id }) { e ->
                        ListItem(
                            leadingContent = { Icon(Icons.Filled.Key, null) },
                            headlineContent = { Text(e.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            supportingContent = { Text(listOf(e.login, e.url).filter { it.isNotBlank() }.joinToString(" · "), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            modifier = Modifier.clickable { onPick(e) },
                        )
                    }
                }
            }
        }
    }

    companion object {
        private const val EXTRA_USER = "user"
        private const val EXTRA_PASS = "pass"
        private const val EXTRA_PKG = "pkg"
        private const val EXTRA_DOMAIN = "domain"
        private const val EXTRA_PICK = "pick"
        private var code = 1

        fun intentSender(ctx: Context, form: ParsedForm, pick: Boolean): IntentSender {
            val i = Intent(ctx, AutofillAuthActivity::class.java)
                .putParcelableArrayListExtra(EXTRA_USER, ArrayList(form.username))
                .putParcelableArrayListExtra(EXTRA_PASS, ArrayList(form.password))
                .putExtra(EXTRA_PKG, form.packageName)
                .putExtra(EXTRA_DOMAIN, form.webDomain)
                .putExtra(EXTRA_PICK, pick)
            return PendingIntent.getActivity(ctx, code++, i, PendingIntent.FLAG_CANCEL_CURRENT or PendingIntent.FLAG_MUTABLE).intentSender
        }
    }
}
