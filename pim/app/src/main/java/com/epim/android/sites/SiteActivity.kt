package com.epim.android.sites

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.webkit.GeolocationPermissions
import android.webkit.MimeTypeMap
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.epim.android.applySecureFlag
import com.epim.android.data.Prefs
import com.epim.android.data.Repo
import org.json.JSONObject
import java.io.File

/**
 * Управление сайтом ReslexCMS: веб-приложение редакции (mobile/www из репозитория ReslexCMS),
 * упакованное в APK и открытое во встроенном WebView.
 *
 * Безопасность:
 *  • страницы грузятся только из APK через WebViewAssetLoader (https://appassets.androidplatform.net),
 *    доступ к file:// и content:// выключен, переходы на другие адреса открываются во внешнем браузере;
 *  • мост к приложению — WebMessageListener, доступный только этому источнику и только главному фрейму
 *    (не addJavascriptInterface, который виден любой загруженной странице);
 *  • смешанное содержимое запрещено: к сайтам — только HTTPS;
 *  • ключ доступа к сайту хранится в SiteStore (Android Keystore), у каждого сайта свой.
 */
class SiteActivity : ComponentActivity() {

    companion object {
        const val EXTRA_SITE = "site"
        const val EXTRA_OPEN = "open"
        private const val HOST = "appassets.androidplatform.net"
        private const val ORIGIN = "https://$HOST"
        private const val START = "$ORIGIN/assets/www/index.html"

        /** Сколько окон сайтов сейчас на экране (для автоблокировки в MainActivity). */
        @Volatile var started = 0
            private set

        /**
         * Открыть сайт. [open] — «тип:номер» события (заявка, чат, участник) из уведомления.
         */
        fun start(ctx: Context, siteId: String, open: String? = null) {
            val i = Intent(ctx, SiteActivity::class.java)
                .putExtra(EXTRA_SITE, siteId)
                .addFlags(if (ctx is android.app.Activity) 0 else Intent.FLAG_ACTIVITY_NEW_TASK)
            if (open != null) i.putExtra(EXTRA_OPEN, open)
            ctx.startActivity(i)
        }
    }

    private lateinit var web: WebView
    private var siteId = ""
    private var proxy: JavaScriptReplyProxy? = null
    private var launchUrl: String? = null
    private var stoppedAt = 0L

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private var geoRequest: Pair<String, GeolocationPermissions.Callback>? = null
    private var notifReply: Int? = null

    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val cb = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        val data = r.data
        val uris = if (r.resultCode != RESULT_OK || data == null) null else {
            val clip = data.clipData
            if (clip != null && clip.itemCount > 0) Array(clip.itemCount) { clip.getItemAt(it).uri }
            else data.data?.let { arrayOf(it) }
        }
        cb.onReceiveValue(uris)
    }

    private val takePhoto = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val cb = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        cb.onReceiveValue(cameraUri?.takeIf { ok }?.let { arrayOf(it) })
    }

    private val askLocation = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        geoRequest?.let { (origin, cb) -> cb.invoke(origin, res.values.any { it }, false) }
        geoRequest = null
    }

    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        notifReply?.let { reply(it, JSONObject().put("display", notificationState())) }
        notifReply = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        SiteStore.init(this)
        siteId = intent.getStringExtra(EXTRA_SITE).orEmpty()
        if (SiteStore.get(siteId) == null || Repo.locked.value) {
            finish()
            return
        }
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Toast.makeText(this, "Обновите «Android System WebView» в Google Play, чтобы управлять сайтами", Toast.LENGTH_LONG).show()
            finish()
            return
        }
        applySecureFlag(Prefs.secureScreen.value)
        launchUrl = openUrlOf(intent)
        cleanCamera()

        val debuggable = (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
        WebView.setWebContentsDebuggingEnabled(debuggable)

        web = WebView(this)
        setContentView(web)
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            setGeolocationEnabled(true)
            mediaPlaybackRequiresUserGesture = true
            userAgentString = "$userAgentString ReslexPIM/${versionName()}"
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
            WebSettingsCompat.setSafeBrowsingEnabled(web.settings, true)
        }

        val loader = WebViewAssetLoader.Builder()
            .setDomain(HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        WebViewCompat.addWebMessageListener(web, "RxHost", setOf(ORIGIN)) { _, message, sourceOrigin, isMainFrame, replyProxy ->
            if (!isMainFrame || sourceOrigin.toString().trimEnd('/') != ORIGIN) return@addWebMessageListener
            proxy = replyProxy
            runCatching { handle(JSONObject(message.data ?: "{}")) }
        }

        web.webViewClient = object : android.webkit.WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.scheme == "https" && u.host == HOST) return false
                if (request.isForMainFrame) openExternal(u.toString())
                return true
            }

            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                // процесс отрисовки упал или был выгружен системой: окно закрывается, данные не теряются
                finish()
                return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: WebChromeClient.FileChooserParams): Boolean =
                chooseFiles(callback, params)

            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                if (origin.trimEnd('/') != ORIGIN) return callback.invoke(origin, false, false)
                val perms = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
                if (perms.any { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }) callback.invoke(origin, true, false)
                else { geoRequest = origin to callback; askLocation.launch(perms) }
            }
        }

        web.setDownloadListener { url, _, _, _, _ -> openExternal(url) }

        onBackPressedDispatcher.addCallback(this) {
            val p = proxy
            if (p != null) event(JSONObject().put("event", "backButton")) else finish()
        }

        web.loadUrl(START)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.getStringExtra(EXTRA_SITE) != siteId) {
            // другой сайт — в своём окне
            intent.getStringExtra(EXTRA_SITE)?.let { start(this, it, intent.getStringExtra(EXTRA_OPEN)) }
            return
        }
        openUrlOf(intent)?.let { event(JSONObject().put("event", "appUrlOpen").put("url", it)) }
    }

    override fun onStart() {
        super.onStart()
        started++
        // автоблокировка, как в основном окне: база заперта — сайты тоже закрываются
        val m = Prefs.autoLockMin
        if (stoppedAt > 0 && Repo.hasKey && m >= 0 && SystemClock.elapsedRealtime() - stoppedAt >= m * 60_000L) Repo.lock()
        stoppedAt = 0
        if (Repo.locked.value) finish()
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) event(JSONObject().put("event", "appStateChange").put("isActive", true))
    }

    override fun onPause() {
        if (::web.isInitialized) event(JSONObject().put("event", "appStateChange").put("isActive", false))
        super.onPause()
    }

    override fun onStop() {
        super.onStop()
        started = (started - 1).coerceAtLeast(0)
        stoppedAt = SystemClock.elapsedRealtime()
    }

    override fun onDestroy() {
        fileCallback?.onReceiveValue(null)
        fileCallback = null
        if (::web.isInitialized) {
            web.stopLoading()
            web.destroy()
        }
        // сайт добавили, но так и не вошли — не оставляем пустую запись
        if (isFinishing) SiteStore.dropEmpty()
        super.onDestroy()
    }

    // ---------------- мост JS ↔ приложение ----------------

    private fun handle(m: JSONObject) {
        val id = m.optInt("id")
        when (m.optString("op")) {
            "hello" -> reply(id, JSONObject().put("launchUrl", launchUrl ?: JSONObject.NULL).put("site", siteId))
            "get" -> reply(id, SiteStore.value(siteId, m.optString("key")) ?: JSONObject.NULL)
            "set" -> {
                val k = m.optString("key")
                SiteStore.put(siteId, k, m.optString("value"))
                if (k == "rx_key" || k == "rx_bg") SitesWorker.schedule(this)
                reply(id, JSONObject.NULL)
            }
            "remove" -> { SiteStore.delete(siteId, m.optString("key")); reply(id, JSONObject.NULL) }
            "site" -> {
                SiteStore.setInfo(siteId, m.optString("name"), m.optString("url"), m.optString("user"))
                reply(id, JSONObject.NULL)
            }
            "open" -> { openExternal(m.optString("url")); reply(id, JSONObject.NULL) }
            "exit" -> finish()
            "notifCheck" -> reply(id, JSONObject().put("display", notificationState()))
            "notifRequest" -> {
                if (Build.VERSION.SDK_INT >= 33 && notificationState() != "granted") {
                    notifReply = id
                    askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else reply(id, JSONObject().put("display", notificationState()))
            }
            else -> reply(id, JSONObject.NULL, "unknown")
        }
    }

    private fun reply(id: Int, data: Any, error: String? = null) {
        val o = JSONObject().put("id", id).put("data", data)
        if (error != null) o.put("error", error)
        runCatching { proxy?.postMessage(o.toString()) }
    }

    private fun event(o: JSONObject) {
        runCatching { proxy?.postMessage(o.toString()) }
    }

    private fun notificationState(): String = when {
        Build.VERSION.SDK_INT < 33 -> if (androidx.core.app.NotificationManagerCompat.from(this).areNotificationsEnabled()) "granted" else "denied"
        checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED -> "granted"
        else -> "prompt"
    }

    /** reslexcms://open?type=…&ref=… — то же, что понимает веб-приложение (openUrl в app.js). */
    private fun openUrlOf(i: Intent?): String? {
        val o = i?.getStringExtra(EXTRA_OPEN) ?: return null
        val type = o.substringBefore(':')
        val ref = o.substringAfter(':', "").toIntOrNull() ?: return null
        if (!Regex("^[a-z_]{1,20}$").matches(type)) return null
        return "reslexcms://open?type=$type&ref=$ref"
    }

    // ---------------- внешние ссылки, файлы, геопозиция ----------------

    private fun openExternal(url: String) {
        val u = Uri.parse(url)
        if (u.scheme?.lowercase() !in setOf("https", "http", "mailto", "tel")) return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Нет приложения, чтобы открыть ссылку", Toast.LENGTH_SHORT).show()
        }
    }

    private fun chooseFiles(callback: ValueCallback<Array<Uri>>, params: WebChromeClient.FileChooserParams): Boolean {
        fileCallback?.onReceiveValue(null)
        fileCallback = callback
        val accept = params.acceptTypes.flatMap { it.split(',') }.map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        if (params.isCaptureEnabled && (accept.isEmpty() || accept.any { it.startsWith("image/") })) {
            val dir = File(cacheDir, "export/camera").apply { mkdirs() }
            val f = File(dir, "photo-${System.currentTimeMillis()}.jpg")
            val uri = FileProvider.getUriForFile(this, "$packageName.files", f)
            cameraUri = uri
            return try { takePhoto.launch(uri); true } catch (_: ActivityNotFoundException) { fileCallback = null; false }
        }
        // типы из accept: MIME-типы как есть, расширения (.ply, .spz) — через MimeTypeMap или «любой файл»
        val mimes = accept.mapNotNull { a ->
            when {
                a.contains('/') -> a
                a.startsWith('.') -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(a.removePrefix("."))
                else -> null
            }
        }.distinct()
        val anyFile = mimes.isEmpty() || accept.any { it.startsWith('.') && MimeTypeMap.getSingleton().getMimeTypeFromExtension(it.removePrefix(".")) == null }
        val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
        if (anyFile) i.type = "*/*"
        else if (mimes.size == 1) i.type = mimes[0]
        else { i.type = "*/*"; i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray()) }
        if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        return try { pickFiles.launch(Intent.createChooser(i, null)); true } catch (_: ActivityNotFoundException) { fileCallback = null; false }
    }

    /** Снимки с камеры старше суток — удалить (их уже загрузили на сайт). */
    private fun cleanCamera() {
        val limit = System.currentTimeMillis() - 24 * 3600_000L
        File(cacheDir, "export/camera").listFiles()?.filter { it.lastModified() < limit }?.forEach { it.delete() }
    }

    private fun versionName(): String = runCatching {
        @Suppress("DEPRECATION") packageManager.getPackageInfo(packageName, 0).versionName
    }.getOrNull().orEmpty()
}
