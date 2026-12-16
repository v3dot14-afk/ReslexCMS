@file:OptIn(ExperimentalMaterial3Api::class)

package io.github.reslex.pim.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.sites.Site
import io.github.reslex.pim.sites.SiteActivity
import io.github.reslex.pim.sites.SiteApi
import io.github.reslex.pim.sites.SiteStore
import io.github.reslex.pim.sites.SitesWorker
import io.github.reslex.pim.ui.*
import io.github.reslex.pim.ui.theme.ButtonShape

/**
 * Подключённые сайты ReslexCMS. Нажатие открывает приложение редакции выбранного сайта:
 * статьи, фото и панорамы, сплаты, файлы, заявки, чат, участники, wiki.
 */
@Composable
fun SitesScreen() {
    val ctx = LocalContext.current
    val sites by SiteStore.sites.collectAsState()
    var menuFor by remember { mutableStateOf<String?>(null) }
    var renameSite by remember { mutableStateOf<Site?>(null) }
    var removeSite by remember { mutableStateOf<Site?>(null) }
    var signOutSite by remember { mutableStateOf<Site?>(null) }

    fun add() {
        val s = SiteStore.add()
        SiteActivity.start(ctx, s.id)
    }

    ModuleScaffold(
        "Сайты",
        subtitle = if (sites.isEmpty()) null else "Подключено: ${sites.size}",
        fab = {
            ExtendedFloatingActionButton(
                onClick = { add() }, shape = ButtonShape,
                icon = { Icon(Icons.Filled.Add, null) }, text = { Text("Добавить сайт") },
            )
        },
    ) { p ->
        LazyColumn(Modifier.padding(p).fillMaxSize(), contentPadding = PaddingValues(bottom = 96.dp)) {
            if (SiteStore.damaged) item {
                Text(
                    "Сохранённые сайты не удалось расшифровать (ключ хранилища Android сброшен). Подключите сайты заново.",
                    color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(16.dp),
                )
            }
            if (sites.isEmpty()) item {
                EmptyState(
                    Icons.Filled.Language,
                    "Подключите сайт на ReslexCMS, чтобы писать статьи, загружать фото, панорамы и сплаты, " +
                        "отвечать на заявки и в чате прямо с телефона. Можно подключить несколько сайтов и переключаться между ними.",
                )
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Button(onClick = { add() }, shape = ButtonShape) { Text("Подключить сайт") }
                }
            }
            items(sites, key = { it.id }) { s ->
                Row(
                    Modifier.fillMaxWidth().clickable { SiteActivity.start(ctx, s.id) }.padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Avatar(s.title, icon = if (s.name.isBlank()) Icons.Filled.Language else null)
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text(s.title, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        val sub = listOfNotNull(
                            s.host.takeIf { it.isNotBlank() && it != s.title },
                            s.user.takeIf { it.isNotBlank() },
                        ).joinToString(" · ")
                        if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            when {
                                !s.signedIn -> "Вход не выполнен"
                                s.notify -> "Подключён · уведомления включены"
                                else -> "Подключён · без уведомлений"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (s.signedIn) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error,
                        )
                    }
                    Box {
                        IconButton(onClick = { menuFor = s.id }) { Icon(Icons.Filled.MoreVert, "Действия") }
                        DropdownMenu(expanded = menuFor == s.id, onDismissRequest = { menuFor = null }) {
                            DropdownMenuItem(text = { Text("Открыть") }, leadingIcon = { Icon(Icons.AutoMirrored.Filled.OpenInNew, null) }, onClick = { menuFor = null; SiteActivity.start(ctx, s.id) })
                            DropdownMenuItem(text = { Text("Переименовать") }, leadingIcon = { Icon(Icons.Filled.Edit, null) }, onClick = { menuFor = null; renameSite = s })
                            if (s.signedIn) DropdownMenuItem(
                                text = { Text(if (s.notify) "Выключить уведомления" else "Включить уведомления") },
                                leadingIcon = { Icon(if (s.notify) Icons.Filled.NotificationsOff else Icons.Filled.Notifications, null) },
                                onClick = {
                                    menuFor = null
                                    SiteStore.put(s.id, "rx_bg", if (s.notify) "0" else "1")
                                    SitesWorker.schedule(ctx)
                                },
                            )
                            if (sites.size > 1) {
                                DropdownMenuItem(text = { Text("Выше") }, leadingIcon = { Icon(Icons.Filled.ArrowUpward, null) }, enabled = sites.first().id != s.id, onClick = { menuFor = null; SiteStore.move(s.id, -1) })
                                DropdownMenuItem(text = { Text("Ниже") }, leadingIcon = { Icon(Icons.Filled.ArrowDownward, null) }, enabled = sites.last().id != s.id, onClick = { menuFor = null; SiteStore.move(s.id, 1) })
                            }
                            if (s.signedIn) DropdownMenuItem(text = { Text("Выйти") }, leadingIcon = { Icon(Icons.AutoMirrored.Filled.Logout, null) }, onClick = { menuFor = null; signOutSite = s })
                            DropdownMenuItem(text = { Text("Удалить") }, leadingIcon = { Icon(Icons.Filled.Delete, null) }, onClick = { menuFor = null; removeSite = s })
                        }
                    }
                }
                HorizontalDivider(Modifier.padding(start = 70.dp))
            }
            if (sites.isNotEmpty()) item {
                Text(
                    "Ключи доступа к сайтам зашифрованы ключом из защищённого хранилища Android и не попадают в резервные копии. " +
                        "Соединение с сайтами — только по HTTPS.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(16.dp),
                )
            }
        }
    }

    renameSite?.let { s ->
        var name by remember(s.id) { mutableStateOf(s.title) }
        AlertDialog(
            onDismissRequest = { renameSite = null },
            title = { Text("Название сайта") },
            text = { OutlinedTextField(name, { name = it }, singleLine = true, label = { Text("Название") }) },
            confirmButton = { TextButton(shape = ButtonShape, onClick = { SiteStore.rename(s.id, name); renameSite = null }) { Text("Сохранить") } },
            dismissButton = { TextButton(shape = ButtonShape, onClick = { renameSite = null }) { Text("Отмена") } },
        )
    }
    signOutSite?.let { s ->
        ConfirmDialog(
            "Выйти с сайта?",
            "Ключ доступа «${s.title}» будет отозван на сайте и удалён с телефона. Адрес и имя пользователя сохранятся.",
            confirm = "Выйти",
            onConfirm = { SiteApi.revokeAsync(s); SiteStore.signOut(s.id); SitesWorker.schedule(ctx) },
            onDismiss = { signOutSite = null },
        )
    }
    removeSite?.let { s ->
        ConfirmDialog(
            "Удалить сайт?",
            "«${s.title}» исчезнет из списка, ключ доступа будет отозван на сайте и удалён с телефона.",
            confirm = "Удалить",
            onConfirm = { SiteApi.revokeAsync(s); SiteStore.remove(s.id); SitesWorker.schedule(ctx) },
            onDismiss = { removeSite = null },
        )
    }
}
