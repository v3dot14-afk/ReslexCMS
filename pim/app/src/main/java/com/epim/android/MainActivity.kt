package com.epim.android

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import com.epim.android.data.Prefs
import com.epim.android.data.Repo
import com.epim.android.ui.EpimRoot
import com.epim.android.ui.theme.EpimTheme

class MainActivity : ComponentActivity() {
    private var stoppedAt = 0L
    /** Ссылка на элемент, который нужно открыть (из уведомления). */
    val pendingRef = mutableStateOf<String?>(null)
    /** Файл базы (.epim), открытый из другого приложения. */
    val pendingDb = mutableStateOf<android.net.Uri?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        pendingRef.value = refOf(intent)
        if (savedInstanceState == null) pendingDb.value = dbUriOf(intent)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
        setContent {
            val theme by Prefs.theme.collectAsState()
            val secure by Prefs.secureScreen.collectAsState()
            androidx.compose.runtime.LaunchedEffect(secure) { applySecureFlag(secure) }
            EpimTheme(theme) { EpimRoot(pendingRef, pendingDb) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        refOf(intent)?.let { pendingRef.value = it }
        dbUriOf(intent)?.let { pendingDb.value = it }
    }

    /** Ссылка на элемент — только из собственных уведомлений/окон (с токеном). */
    private fun refOf(i: Intent?): String? =
        i?.getStringExtra("ref")?.takeIf { i.getStringExtra("tok") == Prefs.intentToken }

    private fun dbUriOf(i: Intent?): android.net.Uri? =
        if (i?.action == Intent.ACTION_VIEW) i.data else null

    override fun onStop() {
        super.onStop()
        Repo.saveNow()
        com.epim.android.widget.Widgets.onAppBackground(this)
        // переход в окно сайта — не уход из приложения: у окна сайта своя автоблокировка
        stoppedAt = if (com.epim.android.sites.SiteActivity.started > 0) 0 else SystemClock.elapsedRealtime()
    }

    override fun onStart() {
        super.onStart()
        com.epim.android.widget.Widgets.appInForeground = true
        val m = Prefs.autoLockMin
        if (stoppedAt > 0 && Repo.hasKey && m >= 0 && SystemClock.elapsedRealtime() - stoppedAt >= m * 60_000L) Repo.lock()
        stoppedAt = 0
    }
}

/** Применить настройку «Защита экрана» к окну активности. */
fun android.app.Activity.applySecureFlag(secure: Boolean) {
    if (secure) window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
    else window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
}
