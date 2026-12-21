package io.github.reslex.pim.reminders

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import io.github.reslex.pim.MainActivity
import io.github.reslex.pim.R
import io.github.reslex.pim.data.Cal
import io.github.reslex.pim.data.Db
import io.github.reslex.pim.data.Fmt
import io.github.reslex.pim.data.Prefs
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.data.TaskStatus
import io.github.reslex.pim.data.alive
import io.github.reslex.pim.data.now

/**
 * Напоминания через AlarmManager. Текст напоминания передаётся в Intent,
 * поэтому уведомления работают и когда база заблокирована.
 */
object Reminders {
    const val CHANNEL = "reminders"
    private const val MAX = 100

    fun createChannel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Напоминания", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Напоминания о событиях и задачах"
            enableVibration(true)
        })
    }

    private data class Alarm(val at: Long, val title: String, val text: String, val ref: String)

    /** Что поставлено в этом процессе: если новый расчёт совпал, будильники не трогаем (каждый — вызов системной службы). */
    private var scheduled: List<Alarm>? = null

    /** [force] — после перезагрузки, смены времени или часового пояса: поставить заново в любом случае. */
    @Synchronized
    fun reschedule(ctx: Context, db: Db, force: Boolean = false) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val t = now()
        val list = ArrayList<Alarm>()
        Cal.occurrences(db.events.filter { it.reminderMin >= 0 }, t, t + 35 * Fmt.DAY).forEach { o ->
            val at = o.start - o.event.reminderMin * 60_000L
            if (at > t) {
                val whenTxt = if (o.event.allDay) Fmt.relativeDay(o.start) else "${Fmt.relativeDay(o.start)}, ${Fmt.time(o.start)}"
                list += Alarm(at, o.event.displayTitle(), whenTxt + if (o.event.location.isNotBlank()) " · ${o.event.location}" else "", "E:${o.event.id}")
            }
        }
        db.tasks.alive().filter { it.reminderAt > t && it.status != TaskStatus.DONE }.forEach {
            list += Alarm(it.reminderAt, "Задача: ${it.displayTitle()}", if (it.due > 0) "Срок: ${Fmt.dateTime(it.due)}" else "Напоминание о задаче", "T:${it.id}")
        }
        val next = list.sortedBy { it.at }.take(MAX)
        if (!force && next == scheduled) return
        val sp = ctx.getSharedPreferences("alarms", Context.MODE_PRIVATE)
        val old = sp.getStringSet("codes", emptySet()).orEmpty().toSet()
        val codes = next.mapTo(HashSet()) { a -> (a.ref + a.at).hashCode().toString() }
        // Коды записываются синхронно (commit) и ДО постановки будильников, вместе со старыми:
        // если процесс убьют посередине (Xiaomi чистит память агрессивно), следующий запуск снимет всё,
        // и не останется «сирот» — напоминаний об удалённых или перенесённых событиях, которые будят телефон.
        sp.edit().putStringSet("codes", old + codes).commit()
        (old - codes).forEach { c ->
            val pi = PendingIntent.getBroadcast(ctx, c.toInt(), Intent(ctx, ReminderReceiver::class.java), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
            if (pi != null) { am.cancel(pi); pi.cancel() }
        }
        next.forEach { a ->
            val code = (a.ref + a.at).hashCode()
            val intent = Intent(ctx, ReminderReceiver::class.java).apply {
                putExtra("title", a.title); putExtra("text", a.text); putExtra("ref", a.ref); putExtra("code", code)
            }
            val pi = PendingIntent.getBroadcast(ctx, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
            try {
                if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a.at, pi)
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a.at, pi)
            } catch (e: SecurityException) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a.at, pi)
            }
        }
        sp.edit().putStringSet("codes", codes).commit()
        scheduled = next
        android.util.Log.i("ReslexAlarms", "reminders=${next.size} cancelled=${(old - codes).size}")
    }

    fun show(ctx: Context, title: String, text: String, ref: String, code: Int) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        val open = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("ref", ref); putExtra("tok", io.github.reslex.pim.data.Prefs.intentToken)
        }
        val pi = PendingIntent.getActivity(ctx, code, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        fun action(act: String) = PendingIntent.getBroadcast(
            ctx, code xor act.hashCode(),
            Intent(ctx, ReminderReceiver::class.java).setAction(act).apply {
                putExtra("title", title); putExtra("text", text); putExtra("ref", ref); putExtra("code", code)
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val m = Prefs.snoozeMin
        val snoozeLabel = if (m < 60) "Отложить на $m мин" else "Отложить на 1 ч"
        val b = Notification.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .addAction(Notification.Action.Builder(null, snoozeLabel, action(ACTION_SNOOZE)).build())
        if (ref.startsWith("T:")) b.addAction(Notification.Action.Builder(null, "Выполнено", action(ACTION_DONE)).build())
        val n = b.build()
        try { nm.notify(code, n) } catch (_: SecurityException) { }
    }
}

const val ACTION_SNOOZE = "io.github.reslex.pim.action.SNOOZE"
const val ACTION_DONE = "io.github.reslex.pim.action.DONE"

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val code = intent.getIntExtra("code", 0)
        val ref = intent.getStringExtra("ref") ?: ""
        when (intent.action) {
            ACTION_SNOOZE -> {
                context.getSystemService(NotificationManager::class.java).cancel(code)
                val am = context.getSystemService(AlarmManager::class.java) ?: return
                val at = now() + Prefs.snoozeMin * 60_000L
                val again = Intent(context, ReminderReceiver::class.java).apply {
                    putExtra("title", intent.getStringExtra("title")); putExtra("text", intent.getStringExtra("text"))
                    putExtra("ref", ref); putExtra("code", code)
                }
                val pi = PendingIntent.getBroadcast(context, code xor 0x5a5a, again, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
                try {
                    if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi) else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                } catch (e: SecurityException) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                }
                return
            }
            ACTION_DONE -> {
                context.getSystemService(NotificationManager::class.java).cancel(code)
                if (!Repo.locked.value) {
                    val t = Repo.db.value.tasks.find { "T:${it.id}" == ref }
                    if (t != null && t.status != TaskStatus.DONE) {
                        Repo.save(t.copy(status = TaskStatus.DONE, percent = 100, completedAt = now(), modified = now()))
                        Repo.saveNow()
                    }
                }
                return
            }
        }
        Reminders.show(
            context, intent.getStringExtra("title") ?: "Напоминание", intent.getStringExtra("text") ?: "",
            intent.getStringExtra("ref") ?: "", intent.getIntExtra("code", 0),
        )
    }
}

/** Перезагрузка, обновление приложения, смена времени или часового пояса. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Repo уже инициализирован в Application.onCreate
        if (!Repo.locked.value) Reminders.reschedule(context, Repo.db.value, force = true)
        // виджеты больше не обновляются по таймеру системы: после обновления приложения и смены даты/пояса — сразу
        io.github.reslex.pim.widget.Widgets.updateAll(context, force = true)
    }
}
