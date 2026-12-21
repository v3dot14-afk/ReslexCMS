package io.github.reslex.pim

import android.app.Application
import io.github.reslex.pim.data.Prefs
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.reminders.Reminders

class ReslexPimApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Prefs.init(this)
        io.github.reslex.pim.data.Favicons.init(this)
        Reminders.createChannel(this)
        Repo.init(this)
        io.github.reslex.pim.sites.SiteStore.init(this)
        io.github.reslex.pim.sites.SitesWorker.createChannel(this)
        runCatching { io.github.reslex.pim.sites.SitesWorker.schedule(this) }
    }

    /** Смена светлой/тёмной темы системы — перерисовать виджеты в режиме «Как в системе». */
    override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
        super.onConfigurationChanged(newConfig)
        io.github.reslex.pim.widget.Widgets.updateAll(this)
    }
}
