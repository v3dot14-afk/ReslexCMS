package io.github.reslex.pim.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.font.createFontFamilyResolver
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import io.github.reslex.pim.R
import io.github.reslex.pim.data.*
import io.github.reslex.pim.ui.mindmap.MindColors
import io.github.reslex.pim.ui.mindmap.drawMind
import io.github.reslex.pim.ui.mindmap.layoutMind
import io.github.reslex.pim.ui.theme.Inter
import java.util.concurrent.Executors
import kotlin.math.min
import kotlin.math.roundToInt

/** Виджет «Карта мыслей»: изображение карты (первые уровни), стрелки листают карты. */
class MindMapWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { request(context, mgr, it) }
    }

    override fun onAppWidgetOptionsChanged(context: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle?) {
        request(context, mgr, id)
    }

    override fun onDeleted(context: Context, ids: IntArray) {
        ids.forEach { Prefs.setWidgetMap(it, null) }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action != ACTION_NAV) return
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID || !Widgets.visible()) return
        val dir = intent.getIntExtra("dir", 1)
        val maps = sortedMaps()
        if (maps.isEmpty()) return
        val cur = maps.indexOfFirst { it.id == Prefs.widgetMap(id) }.coerceAtLeast(0)
        Prefs.setWidgetMap(id, maps[(cur + dir + maps.size) % maps.size].id)
        request(context, AppWidgetManager.getInstance(context), id)
    }

    companion object {
        private const val ACTION_NAV = "io.github.reslex.pim.widget.MINDMAP_NAV"
        private val exec = Executors.newSingleThreadExecutor()

        private fun sortedMaps() = Repo.db.value.mindmaps.alive().sortedByDescending { it.modified }

        fun updateAll(ctx: Context, mgr: AppWidgetManager, force: Boolean = false) {
            mgr.getAppWidgetIds(ComponentName(ctx, MindMapWidget::class.java)).forEach { request(ctx, mgr, it, force) }
        }

        fun request(ctx: Context, mgr: AppWidgetManager, id: Int, force: Boolean = true) {
            val app = ctx.applicationContext
            exec.execute { runCatching { render(app, mgr, id, force) } }
        }

        /**
         * Что было нарисовано в каждом виджете: карта, размер, тема. Изменение задачи или заметки
         * вызывает обновление всех виджетов, но картинку карты (самую дорогую часть) перерисовываем,
         * только если изменилась сама карта. Доступ — только из однопоточного [exec].
         */
        private val drawn = HashMap<Int, List<Any?>>()

        private fun navPi(ctx: Context, id: Int, dir: Int): PendingIntent = PendingIntent.getBroadcast(
            ctx, id * 2 + (if (dir > 0) 1 else 0),
            Intent(ctx, MindMapWidget::class.java).setAction(ACTION_NAV).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra("dir", dir),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        private fun render(ctx: Context, mgr: AppWidgetManager, id: Int, force: Boolean) {
            val t = Widgets.theme(ctx)
            val v = RemoteViews(ctx.packageName, R.layout.widget_mindmap)
            Widgets.applyBackground(v, R.id.m_bg, t)
            v.setTextColor(R.id.m_title, t.accent)
            v.setTextColor(R.id.m_empty, t.sub)
            listOf(R.id.m_prev, R.id.m_next, R.id.m_add).forEach { Widgets.tintButton(v, it, t) }
            v.setOnClickPendingIntent(R.id.m_add, Widgets.openPi(ctx, "new:K"))
            v.setOnClickPendingIntent(R.id.m_title, Widgets.openPi(ctx, "go:mindmaps"))
            val maps = if (Widgets.visible()) sortedMaps() else emptyList()
            val m = maps.firstOrNull { it.id == Prefs.widgetMap(id) } ?: maps.firstOrNull()
            val opts0 = mgr.getAppWidgetOptions(id)
            val key = listOf(m, maps.size, t, Widgets.visible(),
                opts0.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), opts0.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT))
            if (!force && drawn[id] == key) return
            drawn[id] = key
            val arrows = if (maps.size > 1) View.VISIBLE else View.GONE
            v.setViewVisibility(R.id.m_prev, arrows)
            v.setViewVisibility(R.id.m_next, arrows)
            if (maps.size > 1) {
                v.setOnClickPendingIntent(R.id.m_prev, navPi(ctx, id, -1))
                v.setOnClickPendingIntent(R.id.m_next, navPi(ctx, id, 1))
            }
            if (!Widgets.visible() || m == null) {
                v.setViewVisibility(R.id.m_image, View.GONE)
                v.setViewVisibility(R.id.m_empty, View.VISIBLE)
                v.setViewVisibility(R.id.m_add, if (Widgets.visible()) View.VISIBLE else View.GONE)
                v.setTextViewText(R.id.m_title, "Карта мыслей")
                v.setTextViewText(R.id.m_empty, if (!Widgets.visible()) Widgets.hiddenText() else "Карт пока нет.\nНажмите «+», чтобы создать первую.")
                v.setOnClickPendingIntent(R.id.m_empty, Widgets.openPi(ctx, if (Widgets.visible()) "new:K" else null))
            } else {
                v.setTextViewText(R.id.m_title, m.displayTitle())
                v.setViewVisibility(R.id.m_add, View.VISIBLE)
                val opts = mgr.getAppWidgetOptions(id)
                val dm = ctx.resources.displayMetrics
                val wDp = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: 250
                val hDp = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: 180
                var wPx = ((wDp - 16) * dm.density).roundToInt().coerceAtLeast(120)
                var hPx = ((hDp - 52) * dm.density).roundToInt().coerceAtLeast(80)
                // RemoteViews передаётся через binder (лимит ~1 МБ): не больше ~120 тыс. пикселей (≈480 КБ)
                val k = min(1f, kotlin.math.sqrt(120_000f / (wPx.toFloat() * hPx)))
                wPx = (wPx * k).roundToInt(); hPx = (hPx * k).roundToInt()
                val bmp = renderBitmap(ctx, m, wPx, hPx, t.dark)
                v.setImageViewBitmap(R.id.m_image, bmp)
                v.setViewVisibility(R.id.m_image, View.VISIBLE)
                v.setViewVisibility(R.id.m_empty, View.GONE)
                v.setOnClickPendingIntent(R.id.m_image, Widgets.openPi(ctx, m.ref))
            }
            mgr.updateAppWidget(id, v)
        }

        /** Изображение карты (до 3-го уровня, не больше 150 узлов), вписанное в w×h пикселей. */
        fun renderBitmap(ctx: Context, m: MindMap, w: Int, h: Int, dark: Boolean): Bitmap {
            val density = Density(ctx)
            val measurer = TextMeasurer(createFontFamilyResolver(ctx), density, LayoutDirection.Ltr, 8)
            val colors = MindColors(
                background = if (dark) Color(0xFF1F1D22) else Color.White,
                text = if (dark) Color(0xFFECE6EA) else Color(0xFF1C1B1F),
                muted = Color(0xFF8A858C),
                surface = if (dark) Color(0xFF2A2830) else Color.White,
                selection = Color(0xFFC21020),
                grid = Color.Transparent,
                font = Inter,
            )
            val shallow = MindOps.outline(m, includeCollapsed = false).filter { it.second <= 3 }.map { it.first }.take(150)
            val lay = layoutMind(m.copy(nodes = shallow), measurer, density, colors) { n -> (if (n.icon.isNotBlank()) n.icon + " " else "") + n.text }
            val img = ImageBitmap(w, h)
            if (lay.boxes.isNotEmpty()) {
                val canvas = androidx.compose.ui.graphics.Canvas(img)
                CanvasDrawScope().draw(density, LayoutDirection.Ltr, canvas, Size(w.toFloat(), h.toFloat())) {
                    val k = min(w / lay.bounds.width, h / lay.bounds.height).coerceAtMost(1.1f)
                    withTransform({
                        translate(w / 2f - lay.bounds.center.x * k, h / 2f - lay.bounds.center.y * k)
                        scale(k, k, Offset.Zero)
                    }) { drawMind(lay, colors, measurer) }
                }
            }
            return img.asAndroidBitmap()
        }
    }
}
