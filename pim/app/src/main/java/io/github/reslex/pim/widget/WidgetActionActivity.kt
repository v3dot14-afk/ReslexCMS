package io.github.reslex.pim.widget

import android.app.Activity
import android.os.Bundle
import android.widget.Toast
import io.github.reslex.pim.data.Repo
import io.github.reslex.pim.data.TaskItem

/**
 * Невидимое окно-посредник для строк списковых виджетов (не экспортируется — запускается
 * только PendingIntent'ом самого приложения).
 * op = "toggle" — отметить задачу выполненной/невыполненной, не открывая приложение;
 * op = "open"   — открыть элемент в Reslex.
 */
class WidgetActionActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val op = intent.getStringExtra("op")
        val ref = intent.getStringExtra("ref")?.takeIf { it.length in 3..200 }
        when (op) {
            "toggle" -> {
                val task = if (Widgets.visible() && ref != null) Repo.db.value.find(ref) as? TaskItem else null
                if (task != null && task.deletedAt == 0L) {
                    val done = !task.done
                    io.github.reslex.pim.ui.screens.Tasks.toggleDone(task)
                    Toast.makeText(this, if (done) "✓ «${task.displayTitle()}» выполнена" else "Задача снова открыта", Toast.LENGTH_SHORT).show()
                } else startActivity(Widgets.openIntent(this, ref))
            }
            else -> startActivity(Widgets.openIntent(this, ref))
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }
}
