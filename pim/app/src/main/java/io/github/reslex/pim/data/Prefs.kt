package io.github.reslex.pim.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow

object Prefs {
    private lateinit var sp: SharedPreferences
    val theme = MutableStateFlow(0) // id из ReslexThemes: 0 системная, 1 светлая, 2 тёмная, 3+ фирменные

    fun init(ctx: Context) {
        sp = ctx.getSharedPreferences("settings", Context.MODE_PRIVATE)
        theme.value = sp.getInt("theme", 0)
        secureScreen.value = sp.getBoolean("secureScreen", false)
        showSites.value = sp.getBoolean("showSites", true)
    }

    /** Пункт «Сайты» (сайты ReslexCMS) в боковом меню. Сайты и уведомления с них остаются и при выключенном пункте. */
    val showSites = MutableStateFlow(true)

    fun setShowSites(v: Boolean) {
        showSites.value = v
        sp.edit().putBoolean("showSites", v).apply()
    }

    /** Запрет снимков экрана и скрытие содержимого в списке недавних приложений (FLAG_SECURE). */
    val secureScreen = MutableStateFlow(false)

    fun setSecureScreen(v: Boolean) {
        secureScreen.value = v
        sp.edit().putBoolean("secureScreen", v).apply()
    }

    /**
     * Секрет для внутренних интентов «открыть элемент»: MainActivity экспортирована (лаунчер, .rpim),
     * поэтому чужое приложение не должно открывать элементы по ссылке без этого токена.
     */
    val intentToken: String by lazy {
        sp.getString("intentToken", null) ?: java.util.UUID.randomUUID().toString().also { sp.edit().putString("intentToken", it).apply() }
    }

    fun setTheme(v: Int) {
        theme.value = v
        sp.edit().putInt("theme", v).apply()
    }

    var weekMon: Boolean
        get() = sp.getBoolean("weekMon", true)
        set(v) = sp.edit().putBoolean("weekMon", v).apply()

    /** Системный запрос разрешения на уведомления уже показывался (дальше Android может его не показывать). */
    var notifAsked: Boolean
        get() = sp.getBoolean("notifAsked", false)
        set(v) = sp.edit().putBoolean("notifAsked", v).apply()

    /** -1 — никогда, 0 — сразу, иначе минуты. */
    var autoLockMin: Int
        get() = sp.getInt("autoLock", 5)
        set(v) = sp.edit().putInt("autoLock", v).apply()

    /** Режим редактора Markdown: false — визуальный (по умолчанию), true — исходный код. */
    var mdCode: Boolean
        get() = sp.getBoolean("mdCode", false)
        set(v) = sp.edit().putBoolean("mdCode", v).apply()

    /** Показывать служебные символы Markdown в строке с курсором (по умолчанию — чистый WYSIWYG). */
    var mdReveal: Boolean
        get() = sp.getBoolean("mdReveal", false)
        set(v) = sp.edit().putBoolean("mdReveal", v).apply()

    /** Оформление виджетов: 0 — как в системе, 1 — светлое, 2 — тёмное, 3 — фирменное красное. */
    var widgetTheme: Int
        get() = sp.getInt("widgetTheme", 0)
        set(v) = sp.edit().putInt("widgetTheme", v).apply()

    /** Непрозрачность фона виджетов, % (0 — полностью прозрачный, 100 — сплошной). */
    var widgetAlpha: Int
        get() = sp.getInt("widgetAlpha", 100).coerceIn(0, 100)
        set(v) = sp.edit().putInt("widgetAlpha", v.coerceIn(0, 100)).apply()

    /** Показывать содержимое зашифрованной (но открытой) базы в виджетах. По умолчанию — скрывать. */
    var widgetsShowEncrypted: Boolean
        get() = sp.getBoolean("widgetsShowEncrypted", false)
        set(v) = sp.edit().putBoolean("widgetsShowEncrypted", v).apply()

    /** Карта, показанная в виджете «Карта мыслей» (по id виджета). */
    fun widgetMap(widgetId: Int): String? = sp.getString("widgetMap_$widgetId", null)
    fun setWidgetMap(widgetId: Int, mapId: String?) = sp.edit().apply { if (mapId == null) remove("widgetMap_$widgetId") else putString("widgetMap_$widgetId", mapId) }.apply()

    /** На сколько минут откладывать напоминание кнопкой в уведомлении. */
    var snoozeMin: Int
        get() = sp.getInt("snoozeMin", 10)
        set(v) = sp.edit().putInt("snoozeMin", v).apply()

    var calView: Int
        get() = sp.getInt("calView", 2)
        set(v) = sp.edit().putInt("calView", v).apply()

    var taskView: Int
        get() = sp.getInt("taskView", 0)
        set(v) = sp.edit().putInt("taskView", v).apply()

    var noteView: Int
        get() = sp.getInt("noteView", 0)
        set(v) = sp.edit().putInt("noteView", v).apply()

    var defaultReminder: Int
        get() = sp.getInt("defReminder", 15)
        set(v) = sp.edit().putInt("defReminder", v).apply()

    var autoBackup: Boolean
        get() = sp.getBoolean("autoBackup", true)
        set(v) = sp.edit().putBoolean("autoBackup", v).apply()

    var lastBackup: Long
        get() = sp.getLong("lastBackup", 0L)
        set(v) = sp.edit().putLong("lastBackup", v).apply()

    var clipboardClearSec: Int
        get() = sp.getInt("clipClear", 30)
        set(v) = sp.edit().putInt("clipClear", v).apply()

    /** Имя открытой базы данных (файл <имя>.rpim). */
    var currentDb: String
        get() = sp.getString("currentDb", "") ?: ""
        set(v) = sp.edit().putString("currentDb", v).apply()

    /** Номера недель (ISO) в календаре. */
    var weekNumbers: Boolean
        get() = sp.getBoolean("weekNumbers", true)
        set(v) = sp.edit().putBoolean("weekNumbers", v).apply()

    /** Панель задач под календарём (день, неделя). */
    var calTasksPanel: Boolean
        get() = sp.getBoolean("calTasksPanel", true)
        set(v) = sp.edit().putBoolean("calTasksPanel", v).apply()

    /** Блоки экрана «Сегодня», которые скрыты пользователем. */
    var todayHidden: Set<String>
        get() = sp.getStringSet("todayHidden", emptySet())?.toSet() ?: emptySet()
        set(v) = sp.edit().putStringSet("todayHidden", v).apply()

    /** Порядок блоков экрана «Сегодня» (ключи через запятую; пусто — по умолчанию). */
    var todayOrder: String
        get() = sp.getString("todayOrder", "") ?: ""
        set(v) = sp.edit().putString("todayOrder", v).apply()

    /** Сколько дней вперёд показывать в блоке «Ближайшие». */
    var todayUpcomingDays: Int
        get() = sp.getInt("todayUpcoming", 7)
        set(v) = sp.edit().putInt("todayUpcoming", v).apply()

    /** За сколько дней показывать дни рождения. */
    var todayBirthdayDays: Int
        get() = sp.getInt("todayBirthdays", 14)
        set(v) = sp.edit().putInt("todayBirthdays", v).apply()

    /** Сохранённые поиски (JSON-массив объектов). */
    var savedSearches: String
        get() = sp.getString("savedSearches", "[]") ?: "[]"
        set(v) = sp.edit().putString("savedSearches", v).apply()

    /** Поля, показываемые в строке задачи. */
    var taskColumns: Set<String>
        get() = sp.getStringSet("taskColumns", null)?.toSet() ?: setOf("due", "priority", "percent", "tags", "category")
        set(v) = sp.edit().putStringSet("taskColumns", v).apply()

    /** Расширенный фильтр задач (JSON). */
    var taskFilter: String
        get() = sp.getString("taskFilter", "") ?: ""
        set(v) = sp.edit().putString("taskFilter", v).apply()

    /** Загружать значки сайтов для записей паролей. */
    var fetchIcons: Boolean
        get() = sp.getBoolean("fetchIcons", false)
        set(v) = sp.edit().putBoolean("fetchIcons", v).apply()

    /** Имя устройства для синхронизации по Wi-Fi. */
    var deviceName: String
        get() = sp.getString("deviceName", "") ?: ""
        set(v) = sp.edit().putString("deviceName", v).apply()

    /** Время последней синхронизации по Wi-Fi. */
    var lastWifiSync: Long
        get() = sp.getLong("lastWifiSync", 0L)
        set(v) = sp.edit().putLong("lastWifiSync", v).apply()
}
