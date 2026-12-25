package expo.modules.pocketwidgets

import android.content.Context
import android.util.Log
import androidx.glance.appwidget.updateAll

/** Refreshes every widget independently so one failure does not block the rest. */
internal suspend fun updateAllWidgetsNow(context: Context) {
  val updates: List<Pair<String, suspend () -> Unit>> = listOf(
    "summary" to { SummaryWidget().updateAll(context) },
    "shopping" to { ShoppingWidget().updateAll(context) },
    "gas" to { GasWidget().updateAll(context) },
    "reminders" to { RemindersWidget().updateAll(context) },
    "heatmap" to { HeatmapWidget().updateAll(context) },
    "calendar" to { CalendarWidget().updateAll(context) },
  )
  for ((name, update) in updates) {
    try {
      update()
    } catch (cause: Throwable) {
      Log.w("PocketWidgets", "widget update failed: $name", cause)
    }
  }
}
