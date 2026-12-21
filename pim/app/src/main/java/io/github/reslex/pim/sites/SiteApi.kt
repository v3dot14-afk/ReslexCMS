package io.github.reslex.pim.sites

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.net.HttpURLConnection
import java.net.URL

/** Вызовы API ReslexCMS из нативной части (основное управление сайтом — в веб-приложении). */
object SiteApi {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /**
     * Отозвать ключ доступа на сайте (op=logout). Выполняется в фоне и «по возможности»:
     * без сети ключ просто удаляется с телефона, а на сайте его можно отозвать вручную.
     */
    fun revokeAsync(site: Site) {
        val api = site.api
        val key = site.kv["rx_key"].orEmpty()
        if (key.isEmpty() || !api.startsWith("https://", ignoreCase = true)) return
        scope.launch {
            runCatching {
                val c = URL("$api?event=api&op=logout").openConnection() as HttpURLConnection
                try {
                    c.requestMethod = "POST"
                    c.connectTimeout = 10_000
                    c.readTimeout = 10_000
                    c.instanceFollowRedirects = false
                    c.doOutput = true
                    c.setRequestProperty("X-Reslex-Key", key)
                    c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                    c.outputStream.use { it.write(ByteArray(0)) }
                    c.responseCode
                } finally {
                    c.disconnect()
                }
            }
        }
    }
}
