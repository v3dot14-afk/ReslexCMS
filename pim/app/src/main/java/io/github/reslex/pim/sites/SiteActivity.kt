package io.github.reslex.pim.sites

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
import android.provider.Settings
import android.webkit.GeolocationPermissions
import android.webkit.MimeTypeMap
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.view.View
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.ComposeView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.content.FileProvider
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import io.github.reslex.pim.applySecureFlag
import io.github.reslex.pim.data.Prefs
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.ui.PimDrawerSheet
import io.github.reslex.pim.ui.Route
import io.github.reslex.pim.ui.SiteSection
import io.github.reslex.pim.ui.goKey
import io.github.reslex.pim.ui.theme.ReslexPimTheme
import io.github.reslex.pim.ui.theme.ReslexTheme
import io.github.reslex.pim.ui.theme.resolveTheme
import kotlinx.coroutines.launch
import org.json.JSONArray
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
 *
 * Оформление — как в остальном приложении: кнопка ☰ в веб-приложении открывает то же боковое меню
 * (PimDrawerSheet), разделы сайта показываются в нём под пунктом «Сайты», цвета темы Reslex PIM
 * передаются веб-приложению (native.js) и применяются к нему. WebView — обычный View (ввод текста и
 * фокус работают как в 2.0), меню — ComposeView поверх него, видимый только пока меню открыто.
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
    /** Запрос из веб-приложения ждёт возврата из системных настроек уведомлений. */
    private var notifSettingsReply: Int? = null
    private var notifSettingsLeft = false
    private var notifAskedAt = 0L

    /** Разделы сайта для бокового меню (присылает веб-приложение). */
    private val sections = mutableStateListOf<SiteSection>()
    private val siteName = mutableStateOf("")
    /** Запрос веб-приложения открыть боковое меню (кнопка ☰). */
    private val menuRequest = mutableIntStateOf(0)
    /** Цвета текущей темы для веб-приложения. */
    private var themeJson = JSONObject()
    private lateinit var rootView: FrameLayout
    private lateinit var webBox: FrameLayout
    private lateinit var statusStrip: View
    private lateinit var menuView: ComposeView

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

    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val id = notifReply ?: return@registerForActivityResult
        notifReply = null
        // ответ пришёл мгновенно — система окно не показала (отказ «навсегда», запрет политикой):
        // остаётся только экран настроек уведомлений
        if (!granted && SystemClock.elapsedRealtime() - notifAskedAt < 600) {
            openNotificationSettings(id)
        } else {
            reply(id, notifJson())
        }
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

        val theme = currentTheme()
        themeJson = themeToJson(theme)
        siteName.value = SiteStore.get(siteId)?.title.orEmpty()

        web = WebView(this)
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

        // WebView под системными панелями (отступы по WindowInsets), полоса под строкой состояния
        // в цвете шапки, поверх — боковое меню (ComposeView, скрыт, пока меню закрыто)
        val match = FrameLayout.LayoutParams.MATCH_PARENT
        rootView = FrameLayout(this)
        webBox = FrameLayout(this).apply { addView(web, FrameLayout.LayoutParams(match, match)) }
        statusStrip = View(this)
        menuView = ComposeView(this).apply {
            visibility = View.GONE
            setContent {
                val mode by Prefs.theme.collectAsState()
                ReslexPimTheme(mode) { SiteMenu() }
            }
        }
        rootView.addView(webBox, FrameLayout.LayoutParams(match, match))
        rootView.addView(statusStrip, FrameLayout.LayoutParams(match, 0, android.view.Gravity.TOP))
        rootView.addView(menuView, FrameLayout.LayoutParams(match, match))
        setContentView(rootView)
        ViewCompat.setOnApplyWindowInsetsListener(rootView) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            webBox.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
            statusStrip.layoutParams = statusStrip.layoutParams.apply { height = bars.top }
            // меню получает отступы само; WebView — нет (он уже не заходит под панели)
            ViewCompat.dispatchApplyWindowInsets(menuView, insets)
            WindowInsetsCompat.CONSUMED
        }
        applyThemeColors(theme)

        web.loadUrl(START)
    }

    /** Цвета окна и системных панелей по теме Reslex PIM. */
    private fun applyThemeColors(t: ReslexTheme) {
        val bg = t.scheme.background.toArgb()
        rootView.setBackgroundColor(bg)
        webBox.setBackgroundColor(bg)
        web.setBackgroundColor(bg)
        statusStrip.setBackgroundColor((if (t.brandBar) t.scheme.primary else t.scheme.background).toArgb())
        val clear = android.graphics.Color.TRANSPARENT
        enableEdgeToEdge(
            statusBarStyle = if (t.dark || t.brandBar) SystemBarStyle.dark(clear) else SystemBarStyle.light(clear, clear),
            navigationBarStyle = if (t.dark) SystemBarStyle.dark(clear) else SystemBarStyle.light(clear, clear),
        )
    }

    private fun currentTheme(): ReslexTheme = resolveTheme(
        Prefs.theme.value,
        (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES,
    )

    /** Тему сменили в настройках, пока окно сайта было в фоне, — перекрасить окно и веб-приложение. */
    private fun refreshTheme() {
        val t = currentTheme()
        val j = themeToJson(t)
        if (j.toString() == themeJson.toString()) return
        themeJson = j
        applyThemeColors(t)
        event(JSONObject().put("event", "theme").put("theme", j))
    }

    /** Открыть боковое меню (кнопка ☰ веб-приложения). */
    private fun openMenu() {
        menuView.visibility = View.VISIBLE
        menuRequest.intValue++
    }

    /** Боковое меню Reslex PIM поверх веб-приложения. */
    @Composable
    private fun SiteMenu() {
        val drawerState = rememberDrawerState(DrawerValue.Closed)
        val scope = rememberCoroutineScope()
        val req by menuRequest
        LaunchedEffect(req) { if (req > 0) drawerState.open() }
        // меню закрылось — слой убирается, касания и ввод снова идут прямо в WebView
        LaunchedEffect(drawerState) {
            snapshotFlow { drawerState.isClosed && !drawerState.isAnimationRunning }.collect { closed ->
                if (closed) menuView.visibility = View.GONE
            }
        }
        BackHandler(enabled = drawerState.isOpen) { scope.launch { drawerState.close() } }
        ModalNavigationDrawer(
            drawerState = drawerState,
            // жесты только для закрытия: открывающий свайп мешал бы картам и прокрутке на страницах сайта
            gesturesEnabled = drawerState.isOpen,
            drawerContent = {
                PimDrawerSheet(
                    selected = Route.Sites,
                    onGo = { r -> scope.launch { drawerState.close() }; goPim(r) },
                    onLock = { Repo.lock(); finish() },
                    siteName = siteName.value.ifBlank { null },
                    siteSections = sections.toList(),
                    onSiteSection = { sec ->
                        scope.launch { drawerState.close() }
                        event(JSONObject().put("event", "navigate").put("section", sec.id))
                    },
                )
            },
        ) {}
    }

    /** Переход в раздел PIM из меню окна сайта: главное окно открывает раздел, окно сайта закрывается. */
    private fun goPim(r: Route) {
        // «Сайты» — к списку сайтов; CLEAR_TOP в openIntent закрывает и это окно
        startActivity(io.github.reslex.pim.widget.Widgets.openIntent(this, "go:" + (r.goKey() ?: "sites")))
        finish()
    }

    private fun hex(c: Color): String = String.format("#%06X", c.toArgb() and 0xFFFFFF)

    /** Цвета темы Reslex PIM для веб-приложения (CSS-переменные в native.js). */
    private fun themeToJson(t: ReslexTheme): JSONObject {
        val c = t.scheme
        return JSONObject()
            .put("dark", t.dark).put("brandBar", t.brandBar)
            .put("primary", hex(c.primary)).put("onPrimary", hex(c.onPrimary))
            .put("primaryContainer", hex(c.primaryContainer)).put("onPrimaryContainer", hex(c.onPrimaryContainer))
            .put("secondaryContainer", hex(c.secondaryContainer)).put("onSecondaryContainer", hex(c.onSecondaryContainer))
            .put("background", hex(c.background)).put("onBackground", hex(c.onBackground))
            .put("surface", hex(c.surface)).put("onSurface", hex(c.onSurface))
            .put("surfaceVariant", hex(c.surfaceVariant)).put("onSurfaceVariant", hex(c.onSurfaceVariant))
            .put("surfaceContainerLow", hex(c.surfaceContainerLow)).put("surfaceContainer", hex(c.surfaceContainer))
            .put("surfaceContainerHigh", hex(c.surfaceContainerHigh))
            .put("outline", hex(c.outline)).put("outlineVariant", hex(c.outlineVariant))
            .put("error", hex(c.error)).put("errorContainer", hex(c.errorContainer)).put("onErrorContainer", hex(c.onErrorContainer))
            .put("tertiary", hex(c.tertiary))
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
        if (::rootView.isInitialized) refreshTheme()
        // вернулись из настроек уведомлений (окно действительно уходило в фон)
        if (notifSettingsLeft) {
            notifSettingsReply?.let { reply(it, notifJson()) }
            notifSettingsReply = null
            notifSettingsLeft = false
        }
        if (::web.isInitialized) event(JSONObject().put("event", "appStateChange").put("isActive", true))
    }

    override fun onPause() {
        if (::web.isInitialized) event(JSONObject().put("event", "appStateChange").put("isActive", false))
        super.onPause()
    }

    override fun onStop() {
        super.onStop()
        if (notifSettingsReply != null) notifSettingsLeft = true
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
            "hello" -> reply(id, JSONObject().put("launchUrl", launchUrl ?: JSONObject.NULL).put("site", siteId).put("theme", themeJson))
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
                runOnUiThread { siteName.value = SiteStore.get(siteId)?.title.orEmpty() }
                reply(id, JSONObject.NULL)
            }
            // кнопка ☰ в шапке веб-приложения
            "menu" -> { runOnUiThread { openMenu() }; reply(id, JSONObject.NULL) }
            // разделы сайта для бокового меню: [{id, title, badge, active}]
            "sections" -> {
                val list = m.optJSONArray("items") ?: JSONArray()
                val items = (0 until minOf(list.length(), 12)).mapNotNull { i ->
                    val o = list.optJSONObject(i) ?: return@mapNotNull null
                    val sid = o.optString("id")
                    if (!Regex("^[a-z_]{1,20}$").matches(sid)) return@mapNotNull null
                    SiteSection(sid, o.optString("title").take(40), o.optInt("badge").coerceIn(0, 9999), o.optBoolean("active"))
                }
                runOnUiThread { if (sections.toList() != items) { sections.clear(); sections.addAll(items) } }
                reply(id, JSONObject.NULL)
            }
            "open" -> { openExternal(m.optString("url")); reply(id, JSONObject.NULL) }
            "exit" -> finish()
            "notifCheck" -> reply(id, notifJson())
            // кнопка «Разрешить уведомления»: системный запрос, а если Android его больше не показывает
            // (уже отказали, уведомления или канал «Сайты» выключены) — экран настроек уведомлений;
            // settings=false (переключатель «Уведомления в фоне») — только запрос, без перехода в настройки
            "notifRequest" -> runOnUiThread {
                val st = notificationState()
                val settings = m.optBoolean("settings", true)
                when {
                    st == "granted" -> reply(id, notifJson())
                    st == "prompt" -> {
                        notifReply = id
                        notifAskedAt = SystemClock.elapsedRealtime()
                        Prefs.notifAsked = true
                        askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                    settings -> openNotificationSettings(id)
                    else -> reply(id, notifJson())
                }
            }
            // «Настройки уведомлений» (когда уже разрешены): канал «Сайты» — звук, вид, важность
            "notifSettings" -> runOnUiThread { openNotificationSettings(id) }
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

    /** Канал уведомлений «Сайты» выключен пользователем. */
    private fun channelOff(): Boolean {
        val nm = getSystemService(android.app.NotificationManager::class.java) ?: return false
        return nm.getNotificationChannel(SitesWorker.CHANNEL)?.importance == android.app.NotificationManager.IMPORTANCE_NONE
    }

    /**
     * granted — уведомления о событиях сайтов дойдут; prompt — можно показать системный запрос;
     * denied — только через настройки (отказ, выключены уведомления приложения или канал «Сайты»).
     */
    private fun notificationState(): String {
        val enabled = androidx.core.app.NotificationManagerCompat.from(this).areNotificationsEnabled()
        return when {
            enabled && !channelOff() -> "granted"
            enabled -> "denied"
            Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
                (!Prefs.notifAsked || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) -> "prompt"
            else -> "denied"
        }
    }

    private fun notifJson(): JSONObject = JSONObject().put("display", notificationState()).put("channelOff", channelOff())

    /** Системные настройки уведомлений: канала «Сайты», если выключен только он, иначе всего приложения. */
    private fun openNotificationSettings(id: Int) {
        SitesWorker.createChannel(this)
        val appOn = androidx.core.app.NotificationManagerCompat.from(this).areNotificationsEnabled()
        val intents = listOfNotNull(
            if (appOn) Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                .putExtra(Settings.EXTRA_CHANNEL_ID, SitesWorker.CHANNEL) else null,
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName),
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)),
        )
        for (i in intents) {
            try {
                startActivity(i)
                // ответ — когда пользователь вернётся (onResume)
                notifSettingsReply?.let { reply(it, notifJson()) }
                notifSettingsReply = id
                notifSettingsLeft = false
                return
            } catch (_: ActivityNotFoundException) {
            } catch (_: SecurityException) {
            }
        }
        reply(id, notifJson())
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
