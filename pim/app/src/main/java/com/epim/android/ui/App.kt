@file:OptIn(ExperimentalMaterial3Api::class)

package com.epim.android.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.epim.android.data.*
import com.epim.android.ui.screens.*
import kotlinx.coroutines.launch
import java.time.LocalDate
import com.epim.android.ui.theme.SharpShapes
import com.epim.android.ui.theme.ButtonShape

sealed interface Route {
    data object Today : Route
    data object Calendar : Route
    data object Tasks : Route
    data object Notes : Route
    data object Contacts : Route
    data object Passwords : Route
    data object Trash : Route
    data object Settings : Route
    data class Search(val query: String = "") : Route
    data object Tags : Route
    data class TagItems(val tag: String) : Route
    data object Database : Route
    data class EditEvent(val id: String, val date: Long = 0L) : Route
    data class EditTask(val id: String, val parentId: String = "", val due: Long = 0L, val status: Int = 0) : Route
    data class EditNote(val id: String, val parentId: String = "") : Route
    data class ViewContact(val id: String) : Route
    data class EditContact(val id: String) : Route
    data class EditPassword(val id: String) : Route
    data object MindMaps : Route
    data object Widgets : Route
    data class EditMindMap(val id: String) : Route
    /** Подключённые сайты ReslexCMS (приложение редакции). */
    data object Sites : Route
}

class Nav {
    val stack = mutableStateListOf<Route>(Route.Today)
    val current: Route get() = stack.last()
    fun go(r: Route) { stack.add(r) }
    fun root(r: Route) { stack.clear(); stack.add(r) }
    fun back(): Boolean = if (stack.size > 1) { stack.removeAt(stack.lastIndex); true } else false
    fun replace(r: Route) { stack[stack.lastIndex] = r }

    fun open(ref: String) {
        val id = ref.substringAfter(':')
        // псевдоссылки виджетов: «go:раздел» — открыть раздел, «new:код» — создать элемент
        if (ref.startsWith("go:")) {
            when (id) {
                "today" -> root(Route.Today); "calendar" -> root(Route.Calendar); "tasks" -> root(Route.Tasks)
                "notes" -> root(Route.Notes); "contacts" -> root(Route.Contacts); "passwords" -> root(Route.Passwords)
                "mindmaps" -> root(Route.MindMaps); "search" -> root(Route.Search()); "sites" -> root(Route.Sites)
            }
            return
        }
        if (ref.startsWith("new:")) {
            ItemType.of(id)?.let { go(newItemRoute(it, newId())) }
            return
        }
        when (ItemType.of(ref.substringBefore(':'))) {
            ItemType.EVENT -> go(Route.EditEvent(id))
            ItemType.TASK -> go(Route.EditTask(id))
            ItemType.NOTE -> go(Route.EditNote(id))
            ItemType.CONTACT -> go(Route.ViewContact(id))
            ItemType.PASSWORD -> go(Route.EditPassword(id))
            ItemType.MINDMAP -> go(Route.EditMindMap(id))
            null -> {}
        }
    }
}

val LocalNav = staticCompositionLocalOf<Nav> { error("Nav not provided") }
val LocalOpenDrawer = staticCompositionLocalOf<() -> Unit> { {} }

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

@Composable
fun EpimRoot(pendingRef: MutableState<String?>, pendingDb: MutableState<android.net.Uri?>) {
    val locked by Repo.locked.collectAsState()
    pendingDb.value?.let { uri -> OpenDbFileDialog(uri) { pendingDb.value = null } }
    if (locked) {
        LockScreen()
        return
    }
    val nav = remember { Nav() }
    val ref = pendingRef.value
    val ctx = androidx.compose.ui.platform.LocalContext.current
    LaunchedEffect(ref) {
        if (ref != null) {
            // «site:<id>[:<тип>:<номер>]» — событие на сайте из уведомления: открыть сайт после разблокировки
            if (ref.startsWith("site:")) {
                nav.root(Route.Sites)
                val parts = ref.split(':')
                val id = parts.getOrNull(1).orEmpty()
                if (com.epim.android.sites.SiteStore.get(id) != null) {
                    com.epim.android.sites.SiteActivity.start(ctx, id, if (parts.size >= 4) parts[2] + ":" + parts[3] else null)
                }
            } else nav.open(ref)
            pendingRef.value = null
        }
    }
    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val db by Repo.db.collectAsState()
    val encrypted by Repo.encrypted.collectAsState()
    val dbName by Repo.currentName.collectAsState()

    BackHandler(enabled = drawerState.isOpen || nav.stack.size > 1 || nav.current != Route.Today) {
        when {
            drawerState.isOpen -> scope.launch { drawerState.close() }
            nav.stack.size > 1 -> nav.back()
            else -> nav.root(Route.Today)
        }
    }

    val current = nav.current
    val isRoot = nav.stack.size == 1
    CompositionLocalProvider(LocalNav provides nav, LocalOpenDrawer provides { scope.launch { drawerState.open() } }) {
        ModalNavigationDrawer(
            drawerState = drawerState,
            gesturesEnabled = isRoot,
            drawerContent = {
                ModalDrawerSheet(Modifier.width(300.dp), drawerShape = androidx.compose.ui.graphics.RectangleShape) {
                    Column(Modifier.verticalScroll(rememberScrollState())) {
                        Row(Modifier.padding(horizontal = 20.dp, vertical = 20.dp), verticalAlignment = Alignment.CenterVertically) {
                            androidx.compose.foundation.Image(
                                androidx.compose.ui.res.painterResource(com.epim.android.R.drawable.reslex_logo), "Reslex",
                                Modifier.size(48.dp),
                            )
                            Spacer(Modifier.width(14.dp))
                            Column {
                                Text("Reslex PIM", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                                Text(Fmt.dateLong(LocalDate.now()), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        fun go(r: Route) { nav.root(r); scope.launch { drawerState.close() } }
                        // все кнопки меню (карточка базы и пункты) — одной ширины, с одинаковыми отступами и формой
                        val itemMod = Modifier.padding(horizontal = 12.dp).fillMaxWidth()
                        Surface(
                            onClick = { go(Route.Database) }, shape = SharpShapes.medium,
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
                            val badge = when (m.route) {
                                Route.Tasks -> db.tasks.alive().count { !it.done && it.due in 1 until Fmt.addDays(Fmt.today(), 1) }
                                else -> 0
                            }
                            NavigationDrawerItem(shape = SharpShapes.medium, 
                                label = { Text(m.title) },
                                icon = { Icon(m.icon, null) },
                                selected = isRoot && current == m.route,
                                badge = { if (badge > 0) Badge { Text("$badge") } },
                                onClick = { go(m.route) },
                                modifier = itemMod,
                            )
                        }
                        HorizontalDivider(Modifier.padding(vertical = 8.dp, horizontal = 12.dp))
                        NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Поиск") }, icon = { Icon(Icons.Filled.Search, null) }, selected = isRoot && current is Route.Search, onClick = { go(Route.Search()) }, modifier = itemMod)
                        NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Теги") }, icon = { Icon(Icons.Filled.Tag, null) }, selected = isRoot && current == Route.Tags, badge = { val n = db.allTags().size; if (n > 0) Text("$n") }, onClick = { go(Route.Tags) }, modifier = itemMod)
                        val trash = db.all().count { it.deletedAt != 0L }
                        NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Корзина") }, icon = { Icon(Icons.Filled.Delete, null) }, selected = isRoot && current == Route.Trash, badge = { if (trash > 0) Text("$trash") }, onClick = { go(Route.Trash) }, modifier = itemMod)
                        NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("База данных") }, icon = { Icon(Icons.Filled.Storage, null) }, selected = isRoot && current == Route.Database, onClick = { go(Route.Database) }, modifier = itemMod)
                        NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Настройки") }, icon = { Icon(Icons.Filled.Settings, null) }, selected = isRoot && current == Route.Settings, onClick = { go(Route.Settings) }, modifier = itemMod)
                        if (encrypted) {
                            NavigationDrawerItem(shape = SharpShapes.medium, label = { Text("Заблокировать") }, icon = { Icon(Icons.Filled.Lock, null) }, selected = false, onClick = { scope.launch { drawerState.close() }; Repo.lock() }, modifier = itemMod)
                        }
                        Spacer(Modifier.height(16.dp))
                    }
                }
            },
        ) {
            when (val r = current) {
                Route.Today -> TodayScreen()
                Route.Calendar -> CalendarScreen()
                Route.Tasks -> TasksScreen()
                Route.Notes -> NotesScreen()
                Route.Contacts -> ContactsScreen()
                Route.Passwords -> PasswordsScreen()
                Route.Trash -> TrashScreen()
                Route.Settings -> SettingsScreen()
                is Route.Search -> SearchScreen(r.query)
                Route.Tags -> TagsScreen()
                Route.Database -> DatabaseScreen()
                is Route.TagItems -> key(r) { TagItemsScreen(r.tag) }
                is Route.EditEvent -> key(r) { EventEditor(r) }
                is Route.EditTask -> key(r) { TaskEditor(r) }
                is Route.EditNote -> key(r) { NoteEditor(r) }
                is Route.ViewContact -> key(r) { ContactView(r.id) }
                is Route.EditContact -> key(r) { ContactEditor(r.id) }
                is Route.EditPassword -> key(r) { PasswordEditor(r.id) }
                Route.MindMaps -> MindMapsScreen()
                Route.Sites -> SitesScreen()
                Route.Widgets -> WidgetsScreen()
                is Route.EditMindMap -> key(r) { MindMapEditor(r.id) }
            }
        }
        ItemDialogsHost()
    }
}

@Composable
fun LockScreen() {
    var pass by remember { mutableStateOf("") }
    var show by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var wipeAsk by remember { mutableIntStateOf(0) }
    var pickDb by remember { mutableStateOf(false) }
    val dbName by Repo.currentName.collectAsState()
    val scope = rememberCoroutineScope()
    fun unlock() {
        if (pass.isEmpty() || busy) return
        busy = true; error = null
        scope.launch {
            val ok = Repo.unlock(pass)
            busy = false
            if (!ok) { error = "Неверный пароль"; pass = "" }
        }
    }
    Surface(Modifier.fillMaxSize()) {
        Column(
            Modifier.fillMaxSize().systemBarsPadding().imePadding().padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            androidx.compose.foundation.Image(
                androidx.compose.ui.res.painterResource(com.epim.android.R.drawable.reslex_logo), "Reslex",
                Modifier.size(96.dp),
            )
            Spacer(Modifier.height(20.dp))
            Text("Reslex PIM", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("База «$dbName» зашифрована (SQLCipher, AES-256)", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(24.dp))
            OutlinedTextField(
                value = pass, onValueChange = { pass = it; error = null },
                label = { Text("Мастер-пароль") }, singleLine = true, isError = error != null,
                supportingText = { error?.let { Text(it) } },
                visualTransformation = if (show) VisualTransformation.None else PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { unlock() }),
                trailingIcon = { IconButton(onClick = { show = !show }) { Icon(if (show) Icons.Filled.VisibilityOff else Icons.Filled.Visibility, null) } },
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(12.dp))
            Button(shape = ButtonShape, onClick = { unlock() }, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
                if (busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp) else Text("Разблокировать")
            }
            Spacer(Modifier.height(32.dp))
            TextButton(shape = ButtonShape, onClick = { pickDb = true }) { Icon(Icons.Filled.Storage, null); Spacer(Modifier.width(6.dp)); Text("Открыть другую базу") }
            TextButton(shape = ButtonShape, onClick = { wipeAsk = 1 }) { Text("Забыли пароль?") }
        }
    }
    if (pickDb) DatabasePickerDialog { pickDb = false }
    if (wipeAsk == 1) ConfirmDialog(
        "Забыли пароль?",
        "Восстановить зашифрованные данные без пароля невозможно. Можно удалить базу «$dbName» и начать её заново (резервные копии и другие базы сохранятся).",
        "Удалить базу", onConfirm = { wipeAsk = 2 }, onDismiss = { if (wipeAsk == 1) wipeAsk = 0 },
    )
    if (wipeAsk == 2) ConfirmDialog("Точно удалить?", "Все данные будут безвозвратно удалены.", "Удалить", onConfirm = { Repo.wipe() }, onDismiss = { wipeAsk = 0 })
}

/** Открытие файла .epim, переданного другим приложением (файловый менеджер, почта, мессенджер). */
@Composable
fun OpenDbFileDialog(uri: android.net.Uri, onDone: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var merge by remember { mutableStateOf(false) }
    val fileName = remember(uri) { Repo.displayName(uri) ?: "файл" }
    if (merge) { MergeDbDialog(uri, onDone); return }
    AlertDialog(
        onDismissRequest = { if (!busy) onDone() },
        icon = { Icon(Icons.Filled.Storage, null) },
        title = { Text("Открыть файл базы?") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("«$fileName»")
                Text("Открыть — файл копируется в приложение как отдельная база, текущая база сохраняется.", style = MaterialTheme.typography.bodyMedium)
                Text("Объединить — элементы из файла добавляются в текущую базу «${Repo.currentName.value}» (более свежие версии заменяют старые), вложения копируются.", style = MaterialTheme.typography.bodyMedium)
                TextButton(shape = ButtonShape, enabled = !busy, onClick = { merge = true }, modifier = Modifier.align(Alignment.End)) {
                    Icon(Icons.Filled.MergeType, null); Spacer(Modifier.width(6.dp)); Text("Объединить с текущей")
                }
            }
        },
        confirmButton = {
            TextButton(shape = ButtonShape, enabled = !busy, onClick = {
                busy = true
                scope.launch {
                    val r = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { runCatching { Repo.importDatabase(uri) } }
                    r.onSuccess { n -> runCatching { Repo.switchTo(n) }.onFailure { toast(ctx, "Не удалось открыть: ${it.message}") } }
                        .onFailure { toast(ctx, it.message ?: "Файл не является базой Reslex PIM") }
                    busy = false
                    onDone()
                }
            }) { Text("Открыть") }
        },
        dismissButton = { TextButton(shape = ButtonShape, enabled = !busy, onClick = onDone) { Text("Отмена") } },
    )
}

/**
 * Объединение текущей базы с файлом базы с другого устройства.
 * Если файл зашифрован, запрашивается его пароль.
 */
@Composable
fun MergeDbDialog(uri: android.net.Uri, onDone: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var pass by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    val fileName = remember(uri) { Repo.displayName(uri) ?: "файл" }
    fun run() {
        busy = true; error = null
        scope.launch {
            runCatching { Repo.mergeFromFile(uri, pass) }
                .onSuccess { n -> toast(ctx, if (n == 0) "Новых изменений нет" else "Добавлено и обновлено элементов: $n"); onDone() }
                .onFailure { e ->
                    error = when (e) {
                        is NotEpimFileException -> "Файл не является базой Reslex PIM"
                        else -> if (pass.isEmpty()) "Файл зашифрован или повреждён. Введите пароль базы из файла." else "Неверный пароль или файл повреждён"
                    }
                }
            busy = false
        }
    }
    AlertDialog(
        onDismissRequest = { if (!busy) onDone() },
        icon = { Icon(Icons.Filled.MergeType, null) },
        title = { Text("Объединить базы") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Элементы из «$fileName» будут добавлены в базу «${Repo.currentName.value}». У совпадающих элементов остаётся более свежая версия.")
                OutlinedTextField(
                    pass, { pass = it; error = null }, label = { Text("Пароль файла (если зашифрован)") }, singleLine = true,
                    isError = error != null, supportingText = { error?.let { Text(it) } },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { if (!busy) run() }),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            }
        },
        confirmButton = { TextButton(shape = ButtonShape, enabled = !busy, onClick = { run() }) { Text("Объединить") } },
        dismissButton = { TextButton(shape = ButtonShape, enabled = !busy, onClick = onDone) { Text("Отмена") } },
    )
}
