package io.github.reslex.pim.sites

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import io.github.reslex.pim.MainActivity
import io.github.reslex.pim.R
import io.github.reslex.pim.data.Prefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Фоновая проверка событий на подключённых сайтах (заявки, чат, новые участники) раз в 15 минут,
 * как в прежнем приложении редакции, но для всех сайтов сразу. Уведомление открывает событие
 * на нужном сайте. Запросы — только по HTTPS, с ключом доступа этого сайта.
 */
class SitesWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {

    companion object {
        private const val WORK = "reslex-sites"
        const val CHANNEL = "reslex_sites"
        private const val MAX_BODY = 1_000_000

        /** Включить проверку, если есть сайт с входом и уведомлениями; иначе — выключить. */
        fun schedule(ctx: Context) {
            SiteStore.init(ctx)
            val wm = WorkManager.getInstance(ctx.applicationContext)
            if (SiteStore.sites.value.none { it.signedIn && it.notify }) {
                wm.cancelUniqueWork(WORK)
                return
            }
            val req = PeriodicWorkRequestBuilder<SitesWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            wm.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
        }

        fun createChannel(ctx: Context) {
            val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL, "Сайты: заявки, чат и участники", NotificationManager.IMPORTANCE_DEFAULT).apply {
                    description = "События на подключённых сайтах ReslexCMS"
                },
            )
        }
    }

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        SiteStore.init(applicationContext)
        var retry = false
        SiteStore.sites.value.filter { it.signedIn && it.notify }.forEach { site ->
            when (check(site)) {
                false -> retry = true
                else -> {}
            }
        }
        if (retry) Result.retry() else Result.success()
    }

    /** true — проверено, null — проверять не нужно (ключ отозван), false — временная ошибка. */
    private fun check(site: Site): Boolean? {
        val api = site.api
        if (!api.startsWith("https://", ignoreCase = true)) return null
        val cursor = site.kv["rx_cursor"]?.let { runCatching { JSONObject(it) }.getOrNull() }
        var url = "$api?event=api&op=activity"
        if (cursor != null) url += "&t=${cursor.optLong("t")}&c=${cursor.optLong("c")}&m=${cursor.optLong("m")}"
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 20_000
                instanceFollowRedirects = false
                setRequestProperty("X-Reslex-Key", site.kv["rx_key"].orEmpty())
                setRequestProperty("Accept", "application/json")
            }
            when (conn.responseCode) {
                401, 403 -> return null // ключ отозван или истёк: приложение попросит войти снова
                200 -> {}
                else -> return false
            }
            val body = conn.inputStream.use { inp ->
                val out = java.io.ByteArrayOutputStream()
                val buf = ByteArray(8192)
                while (true) {
                    val n = inp.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    if (out.size() > MAX_BODY) return false
                }
                out.toString("UTF-8")
            }
            val json = JSONObject(body)
            if (!json.optBoolean("ok")) return null
            json.optJSONObject("cursor")?.let { SiteStore.put(site.id, "rx_cursor", it.toString()) }
            // первая проверка только запоминает, где мы
            if (cursor != null) show(site, json.optJSONArray("items"))
            true
        } catch (_: Exception) {
            false
        } finally {
            conn?.disconnect()
        }
    }

    private fun show(site: Site, items: JSONArray?) {
        if (items == null || items.length() == 0) return
        val ctx = applicationContext
        if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        createChannel(ctx)
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val tag = "site:${site.id}"
        val group = "reslex-site-${site.id}"
        val count = items.length()
        for (i in maxOf(0, count - 5) until count) {
            val item = items.optJSONObject(i) ?: continue
            val type = item.optString("type").takeIf { Regex("^[a-z_]{1,20}$").matches(it) } ?: continue
            val ref = item.optInt("ref")
            val text = item.optString("text").take(500)
            val id = ((type.hashCode() * 31 + ref) and 0x7fffffff).coerceAtLeast(2)
            val n = Notification.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xFFD0021B.toInt())
                .setContentTitle(item.optString("title").take(200))
                .setContentText(text)
                .setSubText(site.title)
                .setStyle(Notification.BigTextStyle().bigText(text))
                .setWhen(item.optLong("time") * 1000L)
                .setShowWhen(true)
                .setAutoCancel(true)
                .setGroup(group)
                .setContentIntent(open(ctx, "site:${site.id}:$type:$ref", id xor site.id.hashCode()))
                .build()
            try { nm.notify(tag, id, n) } catch (_: SecurityException) { return }
        }
        if (count > 1) {
            val s = Notification.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xFFD0021B.toInt())
                .setContentTitle(site.title)
                .setContentText("Новых событий: $count")
                .setGroup(group)
                .setGroupSummary(true)
                .setAutoCancel(true)
                .setContentIntent(open(ctx, "site:${site.id}", site.id.hashCode()))
                .build()
            try { nm.notify(tag, 1, s) } catch (_: SecurityException) { }
        }
    }

    /** Открытие через основное окно: сначала разблокировка базы (если она под паролем), затем сайт. */
    private fun open(ctx: Context, ref: String, code: Int): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("ref", ref)
            putExtra("tok", Prefs.intentToken)
        }
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
}
