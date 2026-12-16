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

internal class GasWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent {
      GasContent()
    }
  }
}

internal class GasWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget = GasWidget()
}

@Composable
private fun GasContent() {
  val context = LocalContext.current
  val snapshot = WidgetStore.read(context)
  val data = snapshot?.optJSONObject("widgets")?.optJSONObject("gas")

  WidgetFrame(snapshot, data?.link("fuel"), padding = 12.dp) { palette ->
    if (data == null || data.state() != "ready") {
      WidgetStateView(
        state = data?.state(),
        palette = palette,
        link = stateLink(data),
        snapshot = snapshot
      )
      return@WidgetFrame
    }
    val volumeLabel = if (data.text("volumeUnit") == "gal") {
      widgetText(snapshot, context, "gas.gallons", R.string.widget_gallons)
    } else {
      widgetText(snapshot, context, "gas.liters", R.string.widget_liters)
    }

    Column(modifier = GlanceModifier.fillMaxSize()) {
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          widgetText(snapshot, context, "titles.gas", R.string.widget_gas_title),
          palette.text,
          11,
          FontWeight.Bold,
          modifier = GlanceModifier.defaultWeight()
        )
        WText(data.text("vehicleName"), palette.textMuted, 9, maxLines = 1)
        Spacer(GlanceModifier.width(4.dp))
        WidgetRefresh(snapshot, palette, data.link("refresh"))
      }
      Spacer(GlanceModifier.height(2.dp))
      WText(
        widgetText(snapshot, context, "gas.consumption", R.string.widget_consumption_label),
        palette.textMuted,
        8,
        maxLines = 1
      )
      Row(verticalAlignment = Alignment.Vertical.Bottom) {
        WText(
          data.text("consumption") ?: "—",
          palette.text,
          22,
          FontWeight.Bold,
          maxLines = 1
        )
        WText(data.text("consumptionUnit")?.let { " $it" }, palette.textMuted, 9)
      }
      Spacer(GlanceModifier.height(4.dp))
      Row(modifier = GlanceModifier.fillMaxWidth()) {
        Stat(
          label = widgetText(snapshot, context, "gas.distance", R.string.widget_distance),
          value = data.text("distance") ?: "—",
          text = palette.text,
          muted = palette.textMuted,
          modifier = GlanceModifier.defaultWeight()
        )
        Stat(
          label = volumeLabel,
          value = data.text("volume") ?: "—",
          text = palette.text,
          muted = palette.textMuted,
          modifier = GlanceModifier.defaultWeight()
        )
      }
      Spacer(GlanceModifier.height(2.dp))
      Row(modifier = GlanceModifier.fillMaxWidth()) {
        Stat(
          label = widgetText(snapshot, context, "gas.groupTotal", R.string.widget_group_total),
          value = data.text("total") ?: "—",
          text = palette.text,
          muted = palette.textMuted,
          modifier = GlanceModifier.defaultWeight()
        )
        Stat(
          label = widgetText(snapshot, context, "gas.averagePrice", R.string.widget_average_price),
          value = data.text("averagePrice") ?: "—",
          text = palette.text,
          muted = palette.textMuted,
          modifier = GlanceModifier.defaultWeight()
        )
      }
      Spacer(GlanceModifier.defaultWeight())
      if (isStale(snapshot)) {
        StaleBanner(context, palette, snapshot)
      }
      WidgetChip(
        text = widgetText(snapshot, context, "registerFuel", R.string.widget_register_fuel),
        symbol = "⛽",
        color = palette.onPrimary,
        background = palette.primary,
        link = data.link("register")
      )
    }
  }
}

@Composable
private fun Stat(
  label: String,
  value: String,
  text: Color,
  muted: Color,
  modifier: GlanceModifier
) {
  Column(modifier = modifier) {
    WText(label, muted, 8, maxLines = 1)
    WText(value, text, 10, FontWeight.Bold, maxLines = 1)
  }
}
