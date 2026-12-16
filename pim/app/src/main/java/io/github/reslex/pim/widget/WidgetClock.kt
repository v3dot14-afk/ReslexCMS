package io.github.reslex.pim.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import io.github.reslex.pim.data.Cal
import io.github.reslex.pim.data.Fmt
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.data.alive
import io.github.reslex.pim.data.now

/**
 * Часы списковых виджетов «Сегодня» и «Задачи».
 *
 * Раньше виджеты обновлялись системой каждые 30 минут (updatePeriodMillis), и система будила
 * телефон ради этого даже ночью и в кармане: до 96 пробуждений в сутки при двух виджетах.
 * Теперь обновление нужно только когда содержимое действительно устаревает: в полночь (сменилась
 * дата, «Завтра» стало «Сегодня», задачи стали просроченными) и когда заканчивается сегодняшнее
 * событие (оно исчезает из списка). Будильник ставится без пробуждения (RTC): если экран выключен,
 * обновление выполнится, когда телефон проснётся сам, то есть ровно к моменту, когда виджет снова видно.
 */
object WidgetClock {
    private const val ACTION = "io.github.reslex.pim.widget.TICK"
    private const val CODE = 7301

    private fun pi(ctx: Context, flags: Int): PendingIntent? = PendingIntent.getBroadcast(
        ctx, CODE, Intent(ctx, WidgetTickReceiver::class.java).setAction(ACTION), flags or PendingIntent.FLAG_IMMUTABLE,
    )

    fun schedule(ctx: Context) {
        runCatching { scheduleInner(ctx) }.onFailure { android.util.Log.w("ReslexWidgets", "clock failed", it) }
    }

    private fun scheduleInner(ctx: Context) {
        run {
            val am = ctx.getSystemService(AlarmManager::class.java) ?: return
            val mgr = AppWidgetManager.getInstance(ctx)
            val agenda = mgr.getAppWidgetIds(ComponentName(ctx, AgendaWidget::class.java)).isNotEmpty()
            val tasks = mgr.getAppWidgetIds(ComponentName(ctx, TasksWidget::class.java)).isNotEmpty()
            if (!agenda && !tasks) {
                pi(ctx, PendingIntent.FLAG_NO_CREATE)?.let { am.cancel(it); it.cancel() }
                android.util.Log.i("ReslexWidgets", "clock off: no list widgets")
                return
            }
            val t = now()
            var at = Fmt.addDays(Fmt.today(), 1) + 30_000L // чуть позже полуночи
            if (agenda && Widgets.visible()) {
                Cal.occurrences(Repo.db.value.events.alive(), t, at).forEach { o ->
                    if (!o.event.allDay && o.end > t && o.end + 1_000L < at) at = o.end + 1_000L
                }
            }
            val p = pi(ctx, PendingIntent.FLAG_UPDATE_CURRENT)
            if (p != null) am.set(AlarmManager.RTC, at, p)
            android.util.Log.i("ReslexWidgets", "clock at=$at in=${(at - t) / 1000}s agenda=$agenda tasks=$tasks pi=${p != null}")
        }
    }
}

class WidgetTickReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Widgets.updateLists(context)
        WidgetClock.schedule(context)
    }
}
