package io.github.reslex.pim.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Article
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.theme.SharpShapes
import java.time.LocalDate

private data class DrawerEntry(val route: Route, val title: String, val icon: ImageVector)

private val modules = listOf(
    DrawerEntry(Route.Today, "Сегодня", Icons.Filled.Today),
    DrawerEntry(Route.Calendar, "Календарь", Icons.Filled.CalendarMonth),
    DrawerEntry(Route.Tasks, "Задачи", Icons.Filled.TaskAlt),
    DrawerEntry(Route.Notes, "Заметки", Icons.Filled.Description),
    DrawerEntry(Route.MindMaps, "Карты мыслей", Icons.Filled.AccountTree),
    DrawerEntry(Route.Contacts, "Контакты", Icons.Filled.Contacts),
    DrawerEntry(Route.Passwords, "Пароли", Icons.Filled.Key),
    DrawerEntry(Route.Sites, "Сайты", Icons.Filled.Language),
)

/** Раздел открытого сайта ReslexCMS — подпункт «Сайты» в меню окна сайта. */
data class SiteSection(val id: String, val title: String, val badge: Int = 0, val active: Boolean = false)

/** Значок раздела сайта по его коду из веб-приложения редакции. */
fun siteSectionIcon(id: String): ImageVector = when (id) {
    "home" -> Icons.Filled.Home
    "articles" -> Icons.AutoMirrored.Filled.Article
    "media" -> Icons.Filled.PhotoLibrary
    "chat" -> Icons.AutoMirrored.Filled.Chat
    "tickets" -> Icons.Filled.SupportAgent
    "members" -> Icons.Filled.Group
    "wiki" -> Icons.AutoMirrored.Filled.MenuBook
    "settings" -> Icons.Filled.Settings
    else -> Icons.Filled.Circle
}

/**
 * Боковое меню Reslex PIM. Одно и то же в главном окне и в окне сайта ReslexCMS,
 * чтобы сайты выглядели частью приложения.
 *
 * [selected] — выбранный пункт (null — ни один), [onGo] — переход в раздел, [onLock] — «Заблокировать».
 * [siteName] и [siteSections] — открытый сайт: его разделы показываются под пунктом «Сайты».
 */
@Composable
fun PimDrawerSheet(
    selected: Route?,
    onGo: (Route) -> Unit,
    onLock: () -> Unit,
    siteName: String? = null,
    siteSections: List<SiteSection> = emptyList(),
    onSiteSection: (SiteSection) -> Unit = {},
) {
    val db by Repo.db.collectAsState()
    val encrypted by Repo.encrypted.collectAsState()
    val dbName by Repo.currentName.collectAsState()
    val showSites by Prefs.showSites.collectAsState()
    ModalDrawerSheet(Modifier.width(300.dp), drawerShape = androidx.compose.ui.graphics.RectangleShape) {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            Row(Modifier.padding(horizontal = 20.dp, vertical = 20.dp), verticalAlignment = Alignment.CenterVertically) {
                androidx.compose.foundation.Image(
                    androidx.compose.ui.res.painterResource(io.github.reslex.pim.R.drawable.reslex_logo), "Reslex",
                    Modifier.size(48.dp),
                )
                Spacer(Modifier.width(14.dp))
                Column {
                    Text("Reslex PIM", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text(Fmt.dateLong(LocalDate.now()), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            // все кнопки меню (карточка базы и пункты) — одной ширины, с одинаковыми отступами и формой
            val itemMod = Modifier.padding(horizontal = 12.dp).fillMaxWidth()
            Surface(
                onClick = { onGo(Route.Database) }, shape = SharpShapes.medium,
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = itemMod.padding(bottom = 8.dp).heightIn(min = 56.dp),
            ) {
                Row(Modifier.padding(start = 16.dp, end = 24.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Storage, null, Modifier.size(24.dp))
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(dbName, fontWeight = FontWeight.SemiBold, maxLines = 1)
                        Text("База данных" + if (encrypted) " · зашифрована" else "", style = MaterialTheme.typography.bodySmall)
                    }
                    Icon(if (encrypted) Icons.Filled.Lock else Icons.Filled.LockOpen, null, Modifier.size(16.dp))
                }
            }
            modules.forEach { m ->
                // пункт «Сайты» можно скрыть в настройках; в окне сайта он виден всегда
                if (m.route == Route.Sites && !showSites && selected != Route.Sites) return@forEach
                val badge = when (m.route) {
                    Route.Tasks -> db.tasks.alive().count { !it.done && it.due in 1 until Fmt.addDays(Fmt.today(), 1) }
                    else -> 0
                }
                NavigationDrawerItem(
                    shape = SharpShapes.medium,
                    label = { Text(m.title) },
                    icon = { Icon(m.icon, null) },
                    // в окне сайта выделен раздел сайта, а «Сайты» остаётся заголовком группы
                    selected = selected == m.route && !(m.route == Route.Sites && siteSections.isNotEmpty()),
                    badge = { if (badge > 0) Badge { Text("$badge") } },
                    onClick = { onGo(m.route) },
                    modifier = itemMod,
                )
                if (m.route == Route.Sites && (siteName != null || siteSections.isNotEmpty())) {
                    if (!siteName.isNullOrBlank()) Text(
                        siteName, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1, overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(start = 56.dp, end = 24.dp, top = 6.dp, bottom = 2.dp),
                    )
                    siteSections.forEach { sec ->
                        NavigationDrawerItem(
                            shape = SharpShapes.medium,
                            label = { Text(sec.title) },
                            icon = { Icon(siteSectionIcon(sec.id), null, Modifier.size(20.dp)) },
                            selected = sec.active,
                            badge = { if (sec.badge > 0) Badge { Text(if (sec.badge > 99) "99+" else "${sec.badge}") } },
                            onClick = { onSiteSection(sec) },
                            modifier = Modifier.padding(start = 32.dp, end = 12.dp).fillMaxWidth(),
                        )
                    }
                }
            }
            HorizontalDivider(Modifier.padding(vertical = 8.dp, horizontal = 12.dp))
            NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Поиск") }, icon = { Icon(Icons.Filled.Search, null) }, selected = selected is Route.Search, onClick = { onGo(Route.Search()) }, modifier = itemMod)
            NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Теги") }, icon = { Icon(Icons.Filled.Tag, null) }, selected = selected == Route.Tags, badge = { val n = db.allTags().size; if (n > 0) Text("$n") }, onClick = { onGo(Route.Tags) }, modifier = itemMod)
            val trash = db.all().count { it.deletedAt != 0L }
            NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Корзина") }, icon = { Icon(Icons.Filled.Delete, null) }, selected = selected == Route.Trash, badge = { if (trash > 0) Text("$trash") }, onClick = { onGo(Route.Trash) }, modifier = itemMod)
            NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("База данных") }, icon = { Icon(Icons.Filled.Storage, null) }, selected = selected == Route.Database, onClick = { onGo(Route.Database) }, modifier = itemMod)
            NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Настройки") }, icon = { Icon(Icons.Filled.Settings, null) }, selected = selected == Route.Settings, onClick = { onGo(Route.Settings) }, modifier = itemMod)
            if (encrypted) {
                NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Заблокировать") }, icon = { Icon(Icons.Filled.Lock, null) }, selected = false, onClick = onLock, modifier = itemMod)
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

/** Код раздела для псевдоссылки «go:…» (переход из окна сайта в главное окно). */
fun Route.goKey(): String? = when (this) {
    Route.Today -> "today"; Route.Calendar -> "calendar"; Route.Tasks -> "tasks"; Route.Notes -> "notes"
    Route.Contacts -> "contacts"; Route.Passwords -> "passwords"; Route.MindMaps -> "mindmaps"
    is Route.Search -> "search"; Route.Sites -> "sites"; Route.Tags -> "tags"; Route.Trash -> "trash"
    Route.Database -> "database"; Route.Settings -> "settings"; Route.Widgets -> "widgets"
    else -> null
}
