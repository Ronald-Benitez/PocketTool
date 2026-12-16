package expo.modules.pocketwidgets

import android.content.Context
import android.content.res.Configuration
import androidx.compose.ui.graphics.Color
import org.json.JSONObject

internal data class WidgetPalette(
  val surface: Color,
  val surfaceMuted: Color,
  val text: Color,
  val textMuted: Color,
  val border: Color,
  val primary: Color,
  val onPrimary: Color,
  val success: Color,
  val danger: Color,
  val chipBg: Color,
  val chipText: Color,
)

internal object WidgetTheme {
  fun palette(snapshot: JSONObject?, context: Context): WidgetPalette {
    val dark = (context.resources.configuration.uiMode and
      Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    val theme = snapshot?.optJSONObject("theme")
    val values = theme?.optJSONObject(if (dark) "dark" else "light")
      ?: theme?.optJSONObject("light")
    return WidgetPalette(
      surface = color(values?.optString("surface"), "#FFFFFF"),
      surfaceMuted = color(values?.optString("surfaceMuted"), "#F9F9F9"),
      text = color(values?.optString("text"), "#1F2933"),
      textMuted = color(values?.optString("textMuted"), "#6B7280"),
      border = color(values?.optString("border"), "#E5E7EB"),
      primary = color(values?.optString("primary"), "#45ADBF"),
      onPrimary = color(values?.optString("onPrimary"), "#0F172A"),
      success = color(values?.optString("success"), "#2BC281"),
      danger = color(values?.optString("danger"), "#D22626"),
      chipBg = color(values?.optString("chipBg"), "#EFF5F5"),
      chipText = color(values?.optString("chipText"), "#1F2933"),
    )
  }

  private fun color(value: String?, fallback: String): Color =
    runCatching { Color(android.graphics.Color.parseColor(value)) }
      .getOrDefault(Color(android.graphics.Color.parseColor(fallback)))
}
