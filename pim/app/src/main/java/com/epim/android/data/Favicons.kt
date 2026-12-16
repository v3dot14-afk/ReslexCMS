package com.epim.android.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Значки сайтов для записей паролей (как «Fetch website icons» в EssentialPIM).
 * Загружаются напрямую с сайта записи (без сторонних сервисов) только если включено в настройках,
 * и хранятся в кэше приложения (не в базе).
 */
object Favicons {
    private lateinit var dir: File
    /** Сайты без значка → когда проверены. Хранятся в файле: иначе после каждого запуска приложения список паролей снова ходит в сеть. */
    private val failed = HashMap<String, Long>()
    private const val RETRY_MS = 7 * 86_400_000L
    private val failedFile get() = File(dir, "failed.tsv")
    private val gate = Semaphore(3)
    /** Декодированные значки в памяти (64×64 ≈ 16 КБ каждый): список паролей не читает файлы при каждой прокрутке. */
    private val mem = android.util.LruCache<String, Bitmap>(96)

    fun init(ctx: Context) {
        dir = File(ctx.filesDir, "icons").apply { mkdirs() }
        runCatching {
            val t = now()
            if (failedFile.exists()) failedFile.readLines().forEach { l ->
                val p = l.split('\t')
                val ts = p.getOrNull(1)?.toLongOrNull()
                if (p.size == 2 && ts != null && t - ts < RETRY_MS) failed[p[0]] = ts
            }
        }
    }

    fun hostOf(url: String): String? = runCatching {
        val u = url.trim()
        if (u.isEmpty()) return null
        android.net.Uri.parse(if ("://" in u) u else "https://$u").host?.lowercase()?.removePrefix("www.")
    }.getOrNull()?.takeIf { it.contains('.') }

    private fun file(host: String) = File(dir, host.replace(Regex("[^a-z0-9.-]"), "_") + ".png")

    fun cached(url: String): Bitmap? {
        val h = hostOf(url) ?: return null
        mem.get(h)?.let { return it }
        val f = file(h)
        return if (f.exists()) BitmapFactory.decodeFile(f.path)?.also { mem.put(h, it) } else null
    }

    fun clear() { mem.evictAll(); dir.listFiles()?.forEach { it.delete() }; synchronized(failed) { failed.clear() } }

    /** Загрузить значок (или взять из кэша). null — нет значка. Выполнять в фоне. */
    suspend fun load(url: String): Bitmap? = withContext(Dispatchers.IO) {
        val h = hostOf(url) ?: return@withContext null
        mem.get(h)?.let { return@withContext it }
        val f = file(h)
        if (f.exists()) return@withContext BitmapFactory.decodeFile(f.path)?.also { mem.put(h, it) }
        if (!Prefs.fetchIcons || synchronized(failed) { h in failed }) return@withContext null
        val responded = BooleanArray(1)
        gate.withPermit {
            val candidates = ArrayList<String>()
            fetch("https://$h/", responded)?.let { html -> iconLinks(String(html, Charsets.UTF_8), h).forEach { candidates += it } }
            candidates += "https://$h/apple-touch-icon.png"
            candidates += "https://$h/favicon.ico"
            for (c in candidates.distinct()) {
                val bytes = fetch(c, responded) ?: continue
                // защита от «картинок-бомб»: сначала размеры, затем уменьшенное декодирование
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                if (bounds.outWidth < 8 || bounds.outHeight < 8 || bounds.outWidth > 8192 || bounds.outHeight > 8192) continue
                var sample = 1
                while (bounds.outWidth / (sample * 2) >= 64 && bounds.outHeight / (sample * 2) >= 64) sample *= 2
                val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample }) ?: continue
                val scaled = Bitmap.createScaledBitmap(bmp, 64, 64, true)
                if (scaled !== bmp) bmp.recycle()
                runCatching { f.outputStream().use { scaled.compress(Bitmap.CompressFormat.PNG, 100, it) } }
                mem.put(h, scaled)
                return@withPermit scaled
            }
            synchronized(failed) {
                failed[h] = now()
                // запоминаем надолго, только если сайт ответил: без сети пробуем снова при следующем запуске
                if (responded[0]) runCatching { failedFile.appendText("$h\t${now()}\n") }
            }
            null
        }
    }

    private fun iconLinks(html: String, host: String): List<String> {
        val res = ArrayList<String>()
        Regex("<link[^>]+>", RegexOption.IGNORE_CASE).findAll(html.take(200_000)).forEach { m ->
            val tag = m.value
            val rel = Regex("rel\\s*=\\s*[\"']([^\"']+)", RegexOption.IGNORE_CASE).find(tag)?.groupValues?.get(1)?.lowercase() ?: return@forEach
            if ("icon" !in rel) return@forEach
            val href = Regex("href\\s*=\\s*[\"']([^\"']+)", RegexOption.IGNORE_CASE).find(tag)?.groupValues?.get(1) ?: return@forEach
            if (href.endsWith(".svg", true)) return@forEach
            val abs = when {
                href.startsWith("http") -> href
                href.startsWith("//") -> "https:$href"
                href.startsWith("/") -> "https://$host$href"
                else -> "https://$host/$href"
            }
            if ("apple-touch" in rel) res.add(0, abs) else res += abs
        }
        return res
    }

    private fun fetch(u: String, responded: BooleanArray? = null): ByteArray? = runCatching {
        var url = URL(u)
        var redirects = 0
        while (true) {
            val c = url.openConnection() as HttpURLConnection
            c.connectTimeout = 6000; c.readTimeout = 6000
            c.instanceFollowRedirects = false
            c.setRequestProperty("User-Agent", "Mozilla/5.0 (Android) Reslex-PIM")
            val code = c.responseCode
            responded?.set(0, true)
            if (code in 300..399 && redirects++ < 4) {
                val loc = c.getHeaderField("Location") ?: return null
                url = URL(url, loc)
                if (url.protocol != "https") return null
                c.disconnect()
                continue
            }
            if (code != 200) return null
            val len = c.contentLengthLong
            if (len > 2_000_000) return null
            return c.inputStream.use { inp ->
                val out = java.io.ByteArrayOutputStream()
                val buf = ByteArray(16 * 1024)
                var total = 0
                while (true) {
                    val n = inp.read(buf); if (n < 0) break
                    total += n; if (total > 2_000_000) return null
                    out.write(buf, 0, n)
                }
                out.toByteArray()
            }
        }
        null
    }.getOrNull()
}
