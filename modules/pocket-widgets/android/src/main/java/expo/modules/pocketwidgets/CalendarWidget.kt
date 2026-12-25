package expo.modules.pocketwidgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.TextAlign
import androidx.glance.unit.ColorProvider
import org.json.JSONArray
import org.json.JSONObject

class CalendarWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent { CalendarContent() }
  }
}

class CalendarWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = CalendarWidget()
}

private fun JSONArray?.calendarItems(): List<JSONObject> {
  if (this == null) return emptyList()
  return (0 until length()).mapNotNull { index -> optJSONObject(index) }
}

private fun dayColor(hex: String?, ratio: Float, fallback: Color): Color {
  if (hex.isNullOrBlank()) return fallback
  val base = runCatching {
    Color(android.graphics.Color.parseColor(hex))
  }.getOrDefault(fallback)
  return base.copy(alpha = 0.25f + ratio.coerceIn(0f, 1f) * 0.75f)
}

@Composable
private fun DayCell(day: JSONObject, palette: WidgetPalette, modifier: GlanceModifier) {
  val ratio = day.optDouble("ratio", 0.0).toFloat()
  val hasRecords = day.optBoolean("hasRecords", false)
  val color = if (hasRecords) {
    dayColor(day.optString("color"), ratio, palette.primary)
  } else {
    palette.surfaceMuted
  }
  Box(
    modifier = modifier.padding(horizontal = 2.dp, vertical = 2.dp),
    contentAlignment = Alignment.Center
  ) {
    Box(
      modifier = GlanceModifier
        .fillMaxSize()
        .background(ColorProvider(color))
        .cornerRadius(4.dp),
      contentAlignment = Alignment.Center
    ) {
      WText(
        day.optInt("day").toString(),
        if (hasRecords) palette.text else palette.textMuted,
        9,
        maxLines = 1,
        align = TextAlign.Center
      )
    }
  }
}

@Composable
private fun CalendarContent() {
  val context = LocalContext.current
  val snapshot = WidgetStore.read(context)
  val data = snapshot?.optJSONObject("widgets")?.optJSONObject("calendar")

  WidgetFrame(snapshot, data?.link("evolution"), padding = 10.dp) { palette ->
    if (data == null || data.state() != "ready") {
      WidgetStateView(
        state = data?.state(),
        palette = palette,
        link = data?.link("evolution") ?: stateLink(data),
        snapshot = snapshot
      )
      return@WidgetFrame
    }

    val weekdays = data.optJSONArray("weekdays")
      ?.let { array ->
        (0 until array.length()).mapNotNull { index ->
          array.optString(index).takeIf { it.isNotBlank() }
        }
      }
      ?: listOf("M", "T", "W", "T", "F", "S", "S")
    val days = data.optJSONArray("days").calendarItems()
    val startWeekday = data.optInt("startWeekday", 0)
    val totalCells = startWeekday + days.size
    val rows = ((totalCells + 6) / 7).coerceAtMost(6)

    Column(modifier = GlanceModifier.fillMaxSize()) {
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          widgetText(snapshot, context, "titles.calendar", R.string.widget_calendar_title),
          palette.text,
          11,
          FontWeight.Bold,
          modifier = GlanceModifier.defaultWeight()
        )
        WidgetRefresh(snapshot, palette, data.link("refresh"), size = 28.dp)
      }
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          data.optString("monthLabel"),
          palette.textMuted,
          8,
          maxLines = 1,
          modifier = GlanceModifier.defaultWeight()
        )
        WText(data.text("groupName"), palette.textMuted, 7, maxLines = 1)
      }
      Spacer(GlanceModifier.height(4.dp))
      Row(modifier = GlanceModifier.fillMaxWidth()) {
        weekdays.take(7).forEach { label ->
          Box(
            modifier = GlanceModifier.defaultWeight().height(12.dp),
            contentAlignment = Alignment.Center
          ) {
            WText(label, palette.textMuted, 8, maxLines = 1, align = TextAlign.Center)
          }
        }
      }
      Column(modifier = GlanceModifier.fillMaxWidth().defaultWeight()) {
        for (row in 0 until rows) {
          Row(modifier = GlanceModifier.fillMaxWidth().defaultWeight()) {
            for (column in 0 until 7) {
              val index = row * 7 + column - startWeekday
              if (index in days.indices) {
                DayCell(
                  days[index],
                  palette,
                  GlanceModifier.defaultWeight().fillMaxHeight()
                )
              } else {
                Spacer(GlanceModifier.defaultWeight().fillMaxHeight())
              }
            }
          }
        }
      }
    }
  }
}
