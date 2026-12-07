package expo.modules.pocketwidgets

import android.content.Context
import org.json.JSONObject

internal object WidgetStore {
  private const val PREFS = "pocket_widgets_v1"
  private const val KEY = "snapshot"

  private fun prefs(context: Context) =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun save(context: Context, json: String) {
    prefs(context).edit().putString(KEY, json).apply()
  }

  fun read(context: Context): JSONObject? = runCatching {
    prefs(context).getString(KEY, null)?.let(::JSONObject)
  }.getOrNull()

  fun payload(context: Context, name: String): JSONObject? =
    read(context)?.optJSONObject("widgets")?.optJSONObject(name)
}
