package com.epim.android

import android.app.Application
import com.epim.android.data.Prefs
import com.epim.android.data.Repo
import com.epim.android.reminders.Reminders

class EpimApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Prefs.init(this)
        com.epim.android.data.Favicons.init(this)
        Reminders.createChannel(this)
        Repo.init(this)
        com.epim.android.sites.SiteStore.init(this)
        com.epim.android.sites.SitesWorker.createChannel(this)
        runCatching { com.epim.android.sites.SitesWorker.schedule(this) }
    }

    /** Смена светлой/тёмной темы системы — перерисовать виджеты в режиме «Как в системе». */
    override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
        super.onConfigurationChanged(newConfig)
        com.epim.android.widget.Widgets.updateAll(this)
    }
}
