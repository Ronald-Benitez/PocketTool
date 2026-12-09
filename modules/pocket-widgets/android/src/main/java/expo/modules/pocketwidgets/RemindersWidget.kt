package expo.modules.pocketwidgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.provideContent
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.TextAlign
import org.json.JSONArray

internal class RemindersWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent {
      RemindersContent()
    }
  }
}

internal class RemindersWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget = RemindersWidget()
}

private fun JSONArray?.items(): List<org.json.JSONObject> {
  val result = mutableListOf<org.json.JSONObject>()
  if (this == null) return result
  for (index in 0 until length()) {
    optJSONObject(index)?.let { result.add(it) }
  }
  return result
}

@Composable
private fun RemindersContent() {
  val context = LocalContext.current
  val snapshot = WidgetStore.read(context)
  val data = snapshot?.optJSONObject("widgets")?.optJSONObject("reminders")

  WidgetFrame(snapshot, data?.link("reminders"), padding = 12.dp) { palette ->
    if (data == null || data.state() == "module_off") {
      WidgetStateView(state = data?.state() ?: "module_off", palette = palette, link = stateLink(data), snapshot = snapshot)
      return@WidgetFrame
    }

    val items = data.optJSONArray("items").items()

    Column(modifier = GlanceModifier.fillMaxSize()) {
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          widgetText(snapshot, context, "titles.reminders", R.string.widget_reminders_title),
          palette.text,
          11,
          FontWeight.Bold,
          maxLines = 1
        )
        Spacer(GlanceModifier.defaultWeight())
        WText(
          items.size.toString(),
          palette.textMuted,
          9,
          maxLines = 1
        )
        Spacer(GlanceModifier.width(4.dp))
        WidgetRefresh(snapshot, palette, data.link("refresh"))
      }

      if (items.isEmpty()) {
        Spacer(GlanceModifier.height(10.dp))
        WText(
          widgetText(snapshot, context, "states.noRemindersTitle", R.string.widget_state_no_reminders_title),
          palette.textMuted,
          9,
          maxLines = 1
        )
        WText(
          widgetText(snapshot, context, "states.noRemindersBody", R.string.widget_state_no_reminders_body),
          palette.textMuted,
          8,
          maxLines = 2
        )
      } else {
        items.take(3).forEachIndexed { index, item ->
          if (index > 0) {
            Spacer(GlanceModifier.height(5.dp))
          }
          Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.Vertical.CenterVertically
          ) {
            WText(
              item.optString("date"),
              palette.primary,
              8,
              FontWeight.Bold,
              maxLines = 1,
              modifier = GlanceModifier.width(46.dp)
            )
            WText(
              item.optString("title"),
              palette.text,
              9,
              FontWeight.Medium,
              maxLines = 1,
              modifier = GlanceModifier.defaultWeight()
            )
            WText(
              sourceSymbol(item.optString("source")),
              palette.textMuted,
              10,
              maxLines = 1,
              align = TextAlign.End
            )
          }
        }
      }

      Spacer(GlanceModifier.defaultWeight())
      val footer = data.text("footer")
      if (footer != null) {
        WText(footer, palette.textMuted, 8, maxLines = 1)
      } else if (isStale(snapshot)) {
        StaleBanner(context, palette, snapshot)
      }
    }
  }
}

private fun sourceSymbol(source: String): String = when (source) {
  "fixed" -> "repeat"
  "financing" -> "account_balance"
  "cardCut", "cardPayment" -> "credit_card"
  "vehicle" -> "directions_car"
  else -> "notifications"
}
