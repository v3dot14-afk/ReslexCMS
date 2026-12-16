package io.github.reslex.pim.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import androidx.compose.ui.graphics.toArgb
import io.github.reslex.pim.MainActivity
import io.github.reslex.pim.R
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.theme.CategoryColors
import io.github.reslex.pim.ui.theme.NoteColorsLight
import io.github.reslex.pim.ui.theme.PriorityColors
import java.time.LocalDate

/**
 * Система виджетов Reslex: общие темы, правила приватности, обновление и переходы в приложение.
 *
 * Переходы: щелчок по элементу открывает MainActivity с «ref» + секретным «tok» (как у уведомлений).
 * Псевдоссылки: «go:раздел» — открыть раздел, «new:код» — создать элемент (см. Nav.open).
 * Строки списков используют один шаблон PendingIntent на WidgetActionActivity
 * (открыть элемент или отметить задачу выполненной без запуска приложения).
 */
object Widgets {
    /** Фон виджета отдельным слоем ImageView: оформление + прозрачность из настроек. */
    fun applyBackground(v: RemoteViews, bgId: Int, t: Theme) {
        v.setImageViewResource(bgId, t.bg)
        v.setInt(bgId, "setImageAlpha", Prefs.widgetAlpha * 255 / 100)
    }

    data class Theme(
        val bg: Int, val btn: Int,
        val text: Int, val sub: Int, val accent: Int, val icon: Int, val alert: Int,
        val dark: Boolean,
    )

    private val LIGHT = Theme(R.drawable.widget_bg_light, R.drawable.widget_btn_light, 0xFF1C1B1F.toInt(), 0xFF6B6770.toInt(), 0xFFC21020.toInt(), 0xFFC21020.toInt(), 0xFFD32F2F.toInt(), false)
    private val DARK = Theme(R.drawable.widget_bg_dark, R.drawable.widget_btn_dark, 0xFFECE6EA.toInt(), 0xFFA8A2AA.toInt(), 0xFFFF6B6B.toInt(), 0xFFFF8A8A.toInt(), 0xFFFF8A80.toInt(), true)
    private val RED = Theme(R.drawable.widget_bg_red, R.drawable.widget_btn_red, 0xFFFFFFFF.toInt(), 0xDDFFFFFF.toInt(), 0xFFFFFFFF.toInt(), 0xFFFFFFFF.toInt(), 0xFFFFE082.toInt(), true)

    val themeNames = listOf("Как в системе", "Светлое", "Тёмное", "Reslex (красное)")

    fun theme(ctx: Context): Theme = when (Prefs.widgetTheme) {
        1 -> LIGHT
        2 -> DARK
        3 -> RED
        else -> if ((ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES) DARK else LIGHT
    }

    /** Содержимое базы можно показывать: база открыта и не зашифрована (или пользователь разрешил). */
    fun visible(): Boolean = !Repo.locked.value && (!Repo.encrypted.value || Prefs.widgetsShowEncrypted)

    fun hiddenText(): String =
        if (Repo.locked.value) "\uD83D\uDD12 База заблокирована.\nНажмите, чтобы открыть Reslex."
        else "\uD83D\uDD12 База зашифрована — содержимое скрыто.\nПоказ можно разрешить: Настройки → Виджеты."

    private val mutableFlag = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0

    fun openIntent(ctx: Context, ref: String?): Intent = Intent(ctx, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        if (ref != null) { putExtra("ref", ref); putExtra("tok", Prefs.intentToken) }
    }

    /** Открыть приложение (ref = null) или элемент / раздел / создание элемента. */
    fun openPi(ctx: Context, ref: String?): PendingIntent =
        PendingIntent.getActivity(ctx, (ref ?: "app").hashCode(), openIntent(ctx, ref), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /** Шаблон для строк списков: дополняется fill-in интентом с «op» и «ref». */
    fun templatePi(ctx: Context, widgetId: Int): PendingIntent =
        PendingIntent.getActivity(ctx, 70_000 + widgetId, Intent(ctx, WidgetActionActivity::class.java), mutableFlag or PendingIntent.FLAG_UPDATE_CURRENT)

    /** Все провайдеры (для обновления и экрана «Виджеты»). */
    val listProviders: List<Class<out AppWidgetProvider>> = listOf(AgendaWidget::class.java, TasksWidget::class.java, StickyNotesWidget::class.java)

    /** Перерисовать все виджеты. [force] — и карту мыслей, даже если она не изменилась (запрос системы). */
    fun updateAll(ctx: Context, force: Boolean = false) {
        runCatching {
            val mgr = AppWidgetManager.getInstance(ctx)
            updateLists(ctx, mgr)
            QuickWidget.updateAll(ctx, mgr)
            MindMapWidget.updateAll(ctx, mgr, force)
        }
        WidgetClock.schedule(ctx)
    }

    /** Только списковые виджеты («Сегодня», «Задачи», «Стикеры»): их содержимое зависит от даты и времени. */
    fun updateLists(ctx: Context, mgr: AppWidgetManager = AppWidgetManager.getInstance(ctx)) {
        runCatching {
            listProviders.forEach { cls ->
                val ids = mgr.getAppWidgetIds(ComponentName(ctx, cls))
                if (ids.isNotEmpty()) {
                    val kind = kindOf(cls)
                    ids.forEach { ListWidget.render(ctx, mgr, it, kind) }
                    @Suppress("DEPRECATION")
                    mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list)
                }
            }
        }
    }

    /**
     * Пока приложение на экране, виджетов не видно: перерисовывать их после каждого изменения
     * (например, автосохранения карты мыслей раз в секунду) — лишняя работа процессора.
     * Обновления копятся и выполняются один раз: при уходе из приложения или после 10 секунд без изменений
     * (на случай разделённого экрана, когда рабочий стол виден рядом).
     */
    @Volatile var appInForeground = false
    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    private var pending: Runnable? = null

    fun requestUpdateAll(ctx: Context) {
        val app = ctx.applicationContext
        if (!appInForeground) { updateAll(app); return }
        main.post {
            pending?.let { main.removeCallbacks(it) }
            pending = Runnable { pending = null; updateAll(app) }.also { main.postDelayed(it, 10_000) }
        }
    }

    /** Вызывается из MainActivity.onStop (главный поток). */
    fun onAppBackground(ctx: Context) {
        appInForeground = false
        pending?.let { main.removeCallbacks(it); pending = null; updateAll(ctx.applicationContext) }
    }

    fun kindOf(cls: Class<*>): String = when (cls) {
        AgendaWidget::class.java -> ListWidget.AGENDA
        TasksWidget::class.java -> ListWidget.TASKS
        else -> ListWidget.NOTES
    }

    /** Предложить лаунчеру добавить виджет на рабочий стол (Android 8+). */
    fun requestPin(ctx: Context, cls: Class<out AppWidgetProvider>): Boolean = runCatching {
        val mgr = AppWidgetManager.getInstance(ctx)
        mgr.isRequestPinAppWidgetSupported && mgr.requestPinAppWidget(ComponentName(ctx, cls), null, null)
    }.getOrDefault(false)

    fun count(ctx: Context, cls: Class<out AppWidgetProvider>): Int =
        runCatching { AppWidgetManager.getInstance(ctx).getAppWidgetIds(ComponentName(ctx, cls)).size }.getOrDefault(0)

    fun tintButton(v: RemoteViews, id: Int, t: Theme) {
        v.setInt(id, "setBackgroundResource", t.btn)
        v.setInt(id, "setColorFilter", t.icon)
    }
}

// =====================================================================
// Списковые виджеты: «Сегодня», «Задачи», «Стикеры»
// =====================================================================

abstract class ListWidget : AppWidgetProvider() {
    abstract val kind: String

    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(context, mgr, it, kind) }
        @Suppress("DEPRECATION")
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list)
        WidgetClock.schedule(context)
    }

    // последний виджет «Сегодня»/«Задачи» убран — часы больше не нужны (и наоборот: первый добавлен)
    override fun onDisabled(context: Context) { WidgetClock.schedule(context) }
    override fun onEnabled(context: Context) { WidgetClock.schedule(context) }

    override fun onAppWidgetOptionsChanged(context: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle?) {
        render(context, mgr, id, kind)
    }

    companion object {
        const val AGENDA = "agenda"
        const val TASKS = "tasks"
        const val NOTES = "notes"

        fun render(ctx: Context, mgr: AppWidgetManager, id: Int, kind: String) {
            val t = Widgets.theme(ctx)
            val v = RemoteViews(ctx.packageName, R.layout.widget_list)
            Widgets.applyBackground(v, R.id.w_bg, t)
            v.setTextColor(R.id.w_title, t.accent)
            v.setTextColor(R.id.w_subtitle, t.sub)
            v.setTextColor(R.id.w_empty, t.sub)
            Widgets.tintButton(v, R.id.w_btn1, t)
            Widgets.tintButton(v, R.id.w_btn2, t)
            val d = Repo.db.value
            val visible = Widgets.visible()
            val today = Fmt.today()
            when (kind) {
                AGENDA -> {
                    val ld = LocalDate.now(Fmt.zone)
                    v.setTextViewText(R.id.w_title, "Сегодня")
                    v.setTextViewText(R.id.w_subtitle, "${Fmt.wdFull(ld.dayOfWeek)}, ${Fmt.dayMonth(ld)}")
                    v.setImageViewResource(R.id.w_btn1, R.drawable.ic_w_event)
                    v.setOnClickPendingIntent(R.id.w_btn1, Widgets.openPi(ctx, "new:E"))
                    v.setImageViewResource(R.id.w_btn2, R.drawable.ic_w_task)
                    v.setOnClickPendingIntent(R.id.w_btn2, Widgets.openPi(ctx, "new:T"))
                    v.setViewVisibility(R.id.w_btn2, View.VISIBLE)
                    v.setOnClickPendingIntent(R.id.w_header, Widgets.openPi(ctx, "go:today"))
                    v.setTextViewText(R.id.w_empty, "На неделю ничего не запланировано.\nНажмите «+», чтобы добавить событие.")
                }
                TASKS -> {
                    val open = d.tasks.alive().filter { !it.done }
                    val due = open.count { it.due in 1 until Fmt.addDays(today, 1) }
                    v.setTextViewText(R.id.w_title, "Задачи")
                    v.setTextViewText(R.id.w_subtitle, if (!visible) "Reslex PIM" else "Открыто: ${open.size}" + if (due > 0) " · на сегодня: $due" else "")
                    v.setImageViewResource(R.id.w_btn1, R.drawable.ic_w_add)
                    v.setOnClickPendingIntent(R.id.w_btn1, Widgets.openPi(ctx, "new:T"))
                    v.setViewVisibility(R.id.w_btn2, View.GONE)
                    v.setOnClickPendingIntent(R.id.w_header, Widgets.openPi(ctx, "go:tasks"))
                    v.setTextViewText(R.id.w_empty, "Все задачи выполнены \uD83C\uDF89\nНажмите «+», чтобы добавить новую.")
                }
                else -> {
                    v.setTextViewText(R.id.w_title, "Стикеры")
                    v.setTextViewText(R.id.w_subtitle, "Закреплённые заметки")
                    v.setImageViewResource(R.id.w_btn1, R.drawable.ic_w_add)
                    v.setOnClickPendingIntent(R.id.w_btn1, Widgets.openPi(ctx, "new:N"))
                    v.setViewVisibility(R.id.w_btn2, View.GONE)
                    v.setOnClickPendingIntent(R.id.w_header, Widgets.openPi(ctx, "go:notes"))
                    v.setTextViewText(R.id.w_empty, "Нет закреплённых заметок.\nВ меню заметки выберите «Закрепить стикер».")
                }
            }
            if (!visible) {
                v.setViewVisibility(R.id.w_list, View.GONE)
                v.setViewVisibility(R.id.w_empty, View.VISIBLE)
                v.setViewVisibility(R.id.w_btn1, View.GONE)
                v.setViewVisibility(R.id.w_btn2, View.GONE)
                v.setTextViewText(R.id.w_empty, Widgets.hiddenText())
                v.setOnClickPendingIntent(R.id.w_empty, Widgets.openPi(ctx, null))
            } else {
                v.setViewVisibility(R.id.w_list, View.VISIBLE)
                v.setViewVisibility(R.id.w_btn1, View.VISIBLE)
                val svc = Intent(ctx, WidgetListService::class.java).apply {
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                    putExtra("kind", kind)
                }
                // уникальный data — иначе система переиспользует фабрику другого виджета
                svc.data = Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME))
                @Suppress("DEPRECATION")
                v.setRemoteAdapter(R.id.w_list, svc)
                v.setEmptyView(R.id.w_list, R.id.w_empty)
                v.setPendingIntentTemplate(R.id.w_list, Widgets.templatePi(ctx, id))
            }
            mgr.updateAppWidget(id, v)
        }
    }
}

class AgendaWidget : ListWidget() { override val kind = AGENDA }
class TasksWidget : ListWidget() { override val kind = TASKS }
/** Имя класса сохранено с прежних версий, чтобы уже размещённые виджеты продолжили работать. */
class StickyNotesWidget : ListWidget() { override val kind = NOTES }

class WidgetListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory =
        ListFactory(applicationContext, intent.getStringExtra("kind") ?: ListWidget.TASKS)
}

private class ListFactory(private val ctx: Context, private val kind: String) : RemoteViewsService.RemoteViewsFactory {
    private data class Row(
        val section: Boolean = false,
        val title: String = "",
        val sub: String = "",
        val time: String = "",
        val bar: Int? = null,
        /** null — без флажка, иначе состояние задачи. */
        val check: Boolean? = null,
        val ref: String? = null,
        val subLines: Int = 1,
        val alert: Boolean = false,
    )

    private var rows: List<Row> = emptyList()
    private var t = Widgets.theme(ctx)

    override fun onCreate() {}
    override fun onDestroy() {}
    override fun getCount() = rows.size
    override fun getLoadingView(): RemoteViews? = null
    override fun getViewTypeCount() = 2
    override fun getItemId(position: Int) = position.toLong()
    override fun hasStableIds() = false

    override fun onDataSetChanged() {
        t = Widgets.theme(ctx)
        rows = if (!Widgets.visible()) emptyList() else runCatching {
            when (kind) {
                ListWidget.AGENDA -> agenda()
                ListWidget.TASKS -> tasks()
                else -> notes()
            }
        }.getOrDefault(emptyList())
    }

    private fun taskRow(x: TaskItem, today: Long): Row {
        val overdue = x.due in 1 until today
        val sub = buildString {
            if (x.due > 0) {
                if (overdue) append("Просрочено · ")
                append(Fmt.relativeDay(x.due))
                if (Fmt.startOfDay(x.due) != x.due) append(", ").append(Fmt.time(x.due))
            } else append(x.status.title)
            if (x.percent in 1..99) append(" · ").append(x.percent).append('%')
        }
        return Row(title = x.displayTitle(), sub = sub, bar = PriorityColors.getOrElse(x.priority) { PriorityColors[1] }.toArgb(), check = x.done, ref = x.ref, alert = overdue)
    }

    private fun agenda(): List<Row> {
        val d = Repo.db.value
        val today = Fmt.today()
        val tomorrow = Fmt.addDays(today, 1)
        val nowMs = now()
        val occ = Cal.occurrences(d.events.alive(), today, Fmt.addDays(today, 7))
            .filter { it.end > nowMs || it.event.allDay && it.start >= today }
            .sortedWith(compareBy({ Fmt.startOfDay(it.start) }, { !it.event.allDay }, { it.start }))
        val tasks = d.tasks.alive().filter { !it.done && it.due in 1 until tomorrow }.sortedWith(compareBy({ it.due }, { -it.priority })).take(30)
        val out = ArrayList<Row>()
        fun occRow(o: Occ): Row {
            val e = o.event
            val time = if (e.allDay) "весь день" else Fmt.time(maxOf(o.start, Fmt.startOfDay(o.start))) + "–" + Fmt.time(o.end)
            return Row(title = e.displayTitle(), sub = e.location, time = time, bar = CategoryColors.getOrElse(e.category) { CategoryColors[0] }.toArgb(), ref = e.ref)
        }
        val byDay = occ.groupBy { maxOf(today, Fmt.startOfDay(it.start)) }
        byDay[today]?.let { l -> out += Row(section = true, title = "События сегодня"); l.take(20).forEach { out += occRow(it) } }
        if (tasks.isNotEmpty()) { out += Row(section = true, title = "Задачи на сегодня"); tasks.forEach { out += taskRow(it, today) } }
        byDay.keys.filter { it != today }.sorted().forEach { day ->
            out += Row(section = true, title = Fmt.relativeDay(day))
            byDay.getValue(day).take(15).forEach { out += occRow(it) }
        }
        return out.take(120)
    }

    private fun tasks(): List<Row> {
        val d = Repo.db.value
        val today = Fmt.today()
        return d.tasks.alive().filter { !it.done }
            .sortedWith(compareBy<TaskItem>({ if (it.due == 0L) 2 else if (it.due < Fmt.addDays(today, 1)) 0 else 1 }, { if (it.due == 0L) Long.MAX_VALUE else it.due }, { -it.priority }, { -it.modified }))
            .take(80).map { taskRow(it, today) }
    }

    private fun notes(): List<Row> {
        val d = Repo.db.value
        return d.notes.alive().filter { it.pinned }.sortedByDescending { it.modified }.take(40).map { n ->
            val body = n.content.lines().map { it.trim() }.filter { it.isNotBlank() && !it.startsWith("# ") && !it.startsWith("![") }
                .take(4).joinToString("\n") { l ->
                    l.replace("**", "").replace("__", "").replace("==", "").replace("++", "").replace("~~", "")
                        .replace(Regex("^- \\[[xX]\\]"), "☑").replace(Regex("^- \\[ \\]"), "☐").replace(Regex("^[-*+] "), "• ")
                        .replace(Regex("\\[(.*?)\\]\\{\\.[a-z]+\\}"), "$1").replace(Regex("\\[(.*?)\\]\\((.*?)\\)"), "$1")
                }
            val c = if (n.color > 0) NoteColorsLight.getOrNull(n.color)?.toArgb() else null
            Row(title = n.displayTitle(), sub = body.ifBlank { "Пустая заметка" }, bar = c ?: t.accent, ref = n.ref, subLines = 3)
        }
    }

    override fun getViewAt(position: Int): RemoteViews {
        val r = rows.getOrNull(position) ?: return RemoteViews(ctx.packageName, R.layout.widget_section)
        if (r.section) {
            return RemoteViews(ctx.packageName, R.layout.widget_section).apply {
                setTextViewText(R.id.s_text, r.title)
                setTextColor(R.id.s_text, t.accent)
            }
        }
        val v = RemoteViews(ctx.packageName, R.layout.widget_row)
        v.setTextViewText(R.id.r_title, r.title)
        v.setTextColor(R.id.r_title, if (r.check == true) t.sub else t.text)
        v.setTextViewText(R.id.r_sub, r.sub)
        v.setViewVisibility(R.id.r_sub, if (r.sub.isBlank()) View.GONE else View.VISIBLE)
        v.setTextColor(R.id.r_sub, if (r.alert) t.alert else t.sub)
        v.setInt(R.id.r_sub, "setMaxLines", r.subLines)
        v.setTextViewText(R.id.r_time, r.time)
        v.setTextColor(R.id.r_time, t.sub)
        v.setViewVisibility(R.id.r_time, if (r.time.isBlank()) View.GONE else View.VISIBLE)
        if (r.bar != null) { v.setViewVisibility(R.id.r_bar, View.VISIBLE); v.setInt(R.id.r_bar, "setColorFilter", r.bar) }
        else v.setViewVisibility(R.id.r_bar, View.INVISIBLE)
        if (r.check != null) {
            v.setViewVisibility(R.id.r_check, View.VISIBLE)
            v.setImageViewResource(R.id.r_check, if (r.check) R.drawable.ic_w_checked else R.drawable.ic_w_box)
            v.setInt(R.id.r_check, "setColorFilter", t.icon)
            v.setOnClickFillInIntent(R.id.r_check, Intent().putExtra("op", "toggle").putExtra("ref", r.ref))
        } else v.setViewVisibility(R.id.r_check, View.GONE)
        if (r.ref != null) v.setOnClickFillInIntent(R.id.r_root, Intent().putExtra("op", "open").putExtra("ref", r.ref))
        return v
    }
}

// =====================================================================
// «Быстрые действия»
// =====================================================================

class QuickWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(context, mgr, it) }
    }

    companion object {
        private val buttons = listOf(
            Triple(R.id.q_note, "new:N", "Заметка"), Triple(R.id.q_task, "new:T", "Задача"), Triple(R.id.q_event, "new:E", "Событие"),
            Triple(R.id.q_map, "new:K", "Карта"), Triple(R.id.q_search, "go:search", "Поиск"),
        )
        private val icons = mapOf(R.id.q_note to R.id.q_note_icon, R.id.q_task to R.id.q_task_icon, R.id.q_event to R.id.q_event_icon, R.id.q_map to R.id.q_map_icon, R.id.q_search to R.id.q_search_icon)
        private val labels = mapOf(R.id.q_note to R.id.q_note_label, R.id.q_task to R.id.q_task_label, R.id.q_event to R.id.q_event_label, R.id.q_map to R.id.q_map_label, R.id.q_search to R.id.q_search_label)

        fun updateAll(ctx: Context, mgr: AppWidgetManager) {
            mgr.getAppWidgetIds(ComponentName(ctx, QuickWidget::class.java)).forEach { render(ctx, mgr, it) }
        }

        fun render(ctx: Context, mgr: AppWidgetManager, id: Int) {
            val t = Widgets.theme(ctx)
            val v = RemoteViews(ctx.packageName, R.layout.widget_quick)
            Widgets.applyBackground(v, R.id.q_bg, t)
            v.setOnClickPendingIntent(R.id.q_logo, Widgets.openPi(ctx, null))
            buttons.forEach { (vid, ref, _) ->
                v.setInt(vid, "setBackgroundResource", t.btn)
                v.setInt(icons.getValue(vid), "setColorFilter", t.icon)
                v.setTextColor(labels.getValue(vid), t.text)
                v.setOnClickPendingIntent(vid, Widgets.openPi(ctx, ref))
            }
            mgr.updateAppWidget(id, v)
        }
    }
}
