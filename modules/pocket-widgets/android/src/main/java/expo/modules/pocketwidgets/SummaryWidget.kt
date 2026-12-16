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
import androidx.glance.text.TextAlign

internal class SummaryWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent {
      SummaryContent()
    }
  }
}

internal class SummaryWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget = SummaryWidget()
}

@Composable
private fun SummaryContent() {
  val context = LocalContext.current
  val snapshot = WidgetStore.read(context)
  val data = snapshot?.optJSONObject("widgets")?.optJSONObject("summary")

  WidgetFrame(snapshot, data?.link("summary"), padding = 10.dp) { palette ->
    if (data == null || data.state() != "ready") {
      WidgetStateView(
        state = data?.state(),
        palette = palette,
        link = stateLink(data),
        snapshot = snapshot
      )
      return@WidgetFrame
    }

    Column(modifier = GlanceModifier.fillMaxSize()) {
      Row(
        modifier = GlanceModifier.fillMaxWidth(),
        verticalAlignment = Alignment.Vertical.CenterVertically
      ) {
        WText(
          data.text("groupName"),
          palette.text,
          11,
          FontWeight.Bold,
          modifier = GlanceModifier.defaultWeight()
        )
        WText(
          "${widgetText(snapshot, context, "updated", R.string.widget_updated)} ${data.optString("updated")}",
          palette.textMuted,
          7,
          align = TextAlign.End
        )
        Spacer(GlanceModifier.width(2.dp))
        WidgetRefresh(snapshot, palette, data.link("refresh"))
        Spacer(GlanceModifier.width(4.dp))
        WidgetChip(
          text = data.text("newRecordLabel") ?: widgetText(snapshot, context, "newRecord", R.string.widget_new_record),
          symbol = "+",
          color = palette.onPrimary,
          background = palette.primary,
          link = data.link("newRecord"),
          modifier = GlanceModifier.width(58.dp),
          height = 20.dp,
          padding = 3.dp,
          textSize = 8
        )
      }
      Spacer(GlanceModifier.height(4.dp))
      Row(modifier = GlanceModifier.fillMaxWidth()) {
        BalanceBlock(
          label = data.text("primaryLabel"),
          value = data.optString("primaryValue"),
          income = data.optString("primaryIncome"),
          expense = data.optString("primaryExpense"),
          text = palette.text,
          muted = palette.textMuted,
          success = palette.success,
          danger = palette.danger,
          incomeLabel = widgetText(snapshot, context, "income", R.string.widget_income),
          expenseLabel = widgetText(snapshot, context, "expense", R.string.widget_expense),
          modifier = GlanceModifier.defaultWeight()
        )
        Spacer(GlanceModifier.width(8.dp))
        BalanceBlock(
          label = data.text("secondaryLabel"),
          value = data.optString("secondaryValue"),
          income = data.optString("secondaryIncome"),
          expense = data.optString("secondaryExpense"),
          text = palette.text,
          muted = palette.textMuted,
          success = palette.success,
          danger = palette.danger,
          incomeLabel = widgetText(snapshot, context, "income", R.string.widget_income),
          expenseLabel = widgetText(snapshot, context, "expense", R.string.widget_expense),
          modifier = GlanceModifier.defaultWeight()
        )
      }
      Spacer(GlanceModifier.height(4.dp))
      WidgetDivider(palette.border)
      Spacer(GlanceModifier.height(4.dp))
      WText(
        widgetText(snapshot, context, "budgetAvailable", R.string.widget_budget_available),
        palette.textMuted,
        7,
        FontWeight.Bold,
        maxLines = 1
      )
      if (data.text("limitConsumption") == null && data.text("limitCash") == null) {
        WText(
          widgetText(snapshot, context, "noBudget", R.string.widget_no_budget),
          palette.text,
          8,
          FontWeight.Bold,
          maxLines = 1
        )
      } else {
        Row(modifier = GlanceModifier.fillMaxWidth()) {
          LimitValue(
            label = widgetText(snapshot, context, "limitConsumption", R.string.widget_limit_consumption),
            value = data.text("limitConsumption"),
            text = palette.text,
            muted = palette.textMuted,
            modifier = GlanceModifier.defaultWeight()
          )
          Spacer(GlanceModifier.width(8.dp))
          LimitValue(
            label = widgetText(snapshot, context, "limitCash", R.string.widget_limit_cash),
            value = data.text("limitCash"),
            text = palette.text,
            muted = palette.textMuted,
            modifier = GlanceModifier.defaultWeight()
          )
        }
      }
      Spacer(GlanceModifier.defaultWeight())
      if (isStale(snapshot)) {
        StaleBanner(context, palette, snapshot)
      }
    }
  }
}

@Composable
private fun BalanceBlock(
  label: String?,
  value: String,
  income: String,
  expense: String,
  text: Color,
  muted: Color,
  success: Color,
  danger: Color,
  incomeLabel: String,
  expenseLabel: String,
  modifier: GlanceModifier
) {
  Column(modifier = modifier) {
    WText(label, muted, 8, FontWeight.Bold, maxLines = 1)
    WText(value, text, 22, FontWeight.Bold, maxLines = 1)
    Spacer(GlanceModifier.height(1.dp))
    Row(modifier = GlanceModifier.fillMaxWidth()) {
      WText(
        incomeLabel,
        muted,
        7,
        maxLines = 1,
        modifier = GlanceModifier.defaultWeight()
      )
      WText(income, success, 8, FontWeight.Bold, maxLines = 1, align = TextAlign.End)
    }
    Row(modifier = GlanceModifier.fillMaxWidth()) {
      WText(
        expenseLabel,
        muted,
        7,
        maxLines = 1,
        modifier = GlanceModifier.defaultWeight()
      )
      WText(expense, danger, 8, FontWeight.Bold, maxLines = 1, align = TextAlign.End)
    }
  }
}

@Composable
private fun LimitValue(
  label: String,
  value: String?,
  text: Color,
  muted: Color,
  modifier: GlanceModifier
) {
  Row(modifier = modifier, verticalAlignment = Alignment.Vertical.CenterVertically) {
    WText(label, muted, 7, maxLines = 1, modifier = GlanceModifier.defaultWeight())
    WText(value ?: "—", text, 9, FontWeight.Bold, maxLines = 1, align = TextAlign.End)
  }
}
