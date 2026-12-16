package expo.modules.pocketwidgets

import android.content.Context
import androidx.glance.appwidget.updateAll
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class PocketWidgetsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PocketWidgets")

    AsyncFunction("updateWidgets") { json: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_WIDGET_CONTEXT", "React context is not available", null)
        return@AsyncFunction
      }
      WidgetStore.save(context, json)
      updateAll(context, promise)
    }

    AsyncFunction("refreshWidgets") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_WIDGET_CONTEXT", "React context is not available", null)
        return@AsyncFunction
      }
      updateAll(context, promise)
    }

    AsyncFunction("getStatus") {
      val context = appContext.reactContext
      val snapshot = context?.let(WidgetStore::read)
      mapOf(
        "updatedAt" to snapshot?.optLong("generatedAt"),
        "version" to snapshot?.optInt("version")
      )
    }
  }

  private fun updateAll(context: Context, promise: Promise) {
    CoroutineScope(Dispatchers.IO).launch {
      try {
        SummaryWidget().updateAll(context)
        ShoppingWidget().updateAll(context)
        GasWidget().updateAll(context)
        HeatmapWidget().updateAll(context)
        CalendarWidget().updateAll(context)
        promise.resolve(null)
      } catch (cause: Exception) {
        promise.reject("E_WIDGET_UPDATE", cause.message, cause)
      }
    }
  }
}
