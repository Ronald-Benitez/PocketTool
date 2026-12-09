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

internal class ShoppingWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent {
      ShoppingContent()
    }
  }
}

internal class ShoppingWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget = ShoppingWidget()
}

@Composable
private fun ShoppingContent() {
  val context = LocalContext.current
  val snapshot = WidgetStore.read(context)
  val data = snapshot?.optJSONObject("widgets")?.optJSONObject("shopping")

  WidgetFrame(snapshot, data?.link("shopping"), padding = 6.dp) { palette ->
    val newAction = WidgetLinks.action(context, data?.link("new"))
    val newModifier = if (newAction != null) GlanceModifier.clickable(newAction) else GlanceModifier

    if (data?.state() == "no_shopping") {
      Row(
        modifier = GlanceModifier.fillMaxSize(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        Column(modifier = GlanceModifier.defaultWeight()) {
          WText(
            widgetText(snapshot, context, "titles.shopping", R.string.widget_shopping_title),
            palette.text,
            8,
            FontWeight.Bold,
            maxLines = 1
          )
          WText(
            widgetText(snapshot, context, "states.noShoppingTitle", R.string.widget_state_no_shopping_title),
            palette.textMuted,
            8,
            maxLines = 1
          )
        }
        WText(
          "+ ${widgetText(snapshot, context, "newPurchase", R.string.widget_new_purchase)}",
          palette.primary,
          8,
          FontWeight.Bold,
          maxLines = 1,
          modifier = newModifier
        )
      }
      return@WidgetFrame
    }

    if (data == null || data.state() != "ready") {
      WidgetStateView(
        state = data?.state(),
        palette = palette,
        link = stateLink(data),
        snapshot = snapshot
      )
      return@WidgetFrame
    }

    val count = data.optInt("itemCount", 0)
    val fallback = context.resources.getQuantityString(
      R.plurals.widget_items,
      count,
      count
    )
    val template = snapshot
      ?.optJSONObject("text")
      ?.bundleText(if (count == 1) "shopping.itemsOne" else "shopping.itemsOther")
      ?: fallback
    val items = template.replace("%d", count.toString())

    Column(modifier = GlanceModifier.fillMaxSize()) {
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          widgetText(snapshot, context, "titles.shopping", R.string.widget_shopping_title),
          palette.text,
          8,
          FontWeight.Bold,
          maxLines = 1
        )
        Spacer(GlanceModifier.width(4.dp))
        WidgetRefresh(snapshot, palette, data.link("refresh"), size = 28.dp)
        Spacer(GlanceModifier.width(4.dp))
        WText(
          data.text("statusLabel"),
          if (data.optString("status") == "open") palette.primary else palette.textMuted,
          7,
          FontWeight.Bold,
          maxLines = 1
        )
        Spacer(GlanceModifier.defaultWeight())
        WText(
          "+ ${widgetText(snapshot, context, "newPurchase", R.string.widget_new_purchase)}",
          palette.primary,
          7,
          FontWeight.Bold,
          maxLines = 1,
          modifier = newModifier
        )
      }
      Spacer(GlanceModifier.height(1.dp))
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          data.text("name"),
          palette.text,
          9,
          FontWeight.Bold,
          maxLines = 1,
          modifier = GlanceModifier.defaultWeight()
        )
        WText(data.optString("total"), palette.text, 16, FontWeight.Bold, maxLines = 1)
      }
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(items, palette.textMuted, 7, maxLines = 1, modifier = GlanceModifier.defaultWeight())
        WText(data.text("date"), palette.textMuted, 7, maxLines = 1, align = TextAlign.End)
      }
      Spacer(GlanceModifier.defaultWeight())
      if (isStale(snapshot)) {
        StaleBanner(context, palette, snapshot)
      }
    }
  }
}
