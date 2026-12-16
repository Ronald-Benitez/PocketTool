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
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import org.json.JSONArray
import org.json.JSONObject

class HeatmapWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent { HeatmapContent() }
  }
}

class HeatmapWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = HeatmapWidget()
}

private fun JSONArray?.items(): List<JSONObject> {
  if (this == null) return emptyList()
  return (0 until length()).mapNotNull { index -> optJSONObject(index) }
}

private fun alphaColor(hex: String?, ratio: Float): Color {
  val base = runCatching {
    Color(android.graphics.Color.parseColor(hex))
  }.getOrDefault(Color(0xFF45ADBF))
  return base.copy(alpha = 0.2f + ratio.coerceIn(0f, 1f) * 0.8f)
}

@Composable
private fun HeatmapContent() {
  val context = LocalContext.current
  val snapshot = WidgetStore.read(context)
  val data = snapshot?.optJSONObject("widgets")?.optJSONObject("heatmap")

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

    val rows = data.optJSONArray("rows").items()
    Column(modifier = GlanceModifier.fillMaxSize()) {
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          widgetText(snapshot, context, "titles.heatmap", R.string.widget_heatmap_title),
          palette.text,
          10,
          FontWeight.Bold,
          modifier = GlanceModifier.defaultWeight()
        )
        WidgetRefresh(snapshot, palette, data.link("refresh"), size = 28.dp)
      }
      WText(data.text("groupName"), palette.textMuted, 8, maxLines = 1)
      Spacer(GlanceModifier.height(2.dp))
      rows.take(4).forEach { row ->
        val item = row as? JSONObject ?: return@forEach
        val ratio = item.optDouble("ratio", 0.0).toFloat()
        Row(
          modifier = GlanceModifier.fillMaxWidth(),
          verticalAlignment = Alignment.Vertical.CenterVertically
        ) {
          Box(
            modifier = GlanceModifier
              .width(16.dp)
              .height(10.dp)
              .background(ColorProvider(alphaColor(item.optString("color"), ratio)))
              .cornerRadius(3.dp)
          ) {}
          Spacer(GlanceModifier.width(4.dp))
          WText(
            item.optString("label"),
            palette.text,
            8,
            maxLines = 1,
            modifier = GlanceModifier.defaultWeight()
          )
          WText(item.optString("value"), palette.textMuted, 8, maxLines = 1)
        }
        Spacer(GlanceModifier.height(2.dp))
      }
    }
  }
}
