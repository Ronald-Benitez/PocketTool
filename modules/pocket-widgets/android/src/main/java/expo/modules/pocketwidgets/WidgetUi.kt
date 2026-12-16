package expo.modules.pocketwidgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.appwidget.cornerRadius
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
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import androidx.glance.action.clickable
import org.json.JSONObject

private const val STALE_MS = 24L * 60L * 60L * 1000L
private const val LARGE_TEXT_SCALE = 1.15f

internal val LocalWidgetTextScale = compositionLocalOf { "auto" }

internal fun JSONObject.link(key: String): String? =
  optJSONObject("links")?.optString(key)?.takeIf { it.isNotBlank() }

internal fun JSONObject.text(key: String): String? {
  if (!has(key) || isNull(key)) return null
  return optString(key).takeIf { it.isNotBlank() && it != "null" }
}

internal fun JSONObject.state(): String = optString("state", "error")

internal fun stateLink(data: JSONObject?): String? = when (data?.state()) {
  "no_group" -> data?.link("home")
  "module_off" -> data?.link("settings")
  "no_shopping" -> data?.link("new")
  "no_vehicle" -> data?.link("fuel")
  else -> data?.link("home")
}

internal fun JSONObject?.bundleText(path: String): String? {
  var node: JSONObject = this ?: return null
  val parts = path.split('.')
  for (index in parts.indices) {
    if (index == parts.size - 1) {
      return node.optString(parts[index]).takeIf { it.isNotBlank() && it != "null" }
    }
    node = node.optJSONObject(parts[index]) ?: return null
  }
  return null
}

internal fun widgetText(
  snapshot: JSONObject?,
  context: Context,
  key: String,
  fallback: Int
): String = snapshot?.optJSONObject("text").bundleText(key) ?: context.getString(fallback)

@Composable
internal fun WidgetRefresh(
  snapshot: JSONObject?,
  palette: WidgetPalette,
  link: String?,
  size: Dp = 36.dp,
  modifier: GlanceModifier = GlanceModifier
) {
  val context = LocalContext.current
  val action = WidgetLinks.action(context, link)
  val label = snapshot
    ?.optJSONObject("text")
    ?.optString("refresh")
    ?.takeIf { it.isNotBlank() }
    ?: context.getString(R.string.widget_refresh)
  val base = modifier
    .width(size)
    .height(size)
    .background(ColorProvider(palette.chipBg))
    .cornerRadius(12.dp)
    .semantics { contentDescription = label }
  val clickable = if (action != null) base.clickable(action) else base
  Box(modifier = clickable, contentAlignment = Alignment.Center) {
    WText(
      "\u21bb",
      palette.primary,
      if (size < 30.dp) 13 else 16,
      FontWeight.Bold,
      maxLines = 1,
      align = TextAlign.Center
    )
  }
}

internal fun isStale(snapshot: JSONObject?): Boolean {
  val generated = snapshot?.optLong("generatedAt", 0L) ?: 0L
  return generated > 0L && System.currentTimeMillis() - generated > STALE_MS
}

@Composable
internal fun WidgetFrame(
  snapshot: JSONObject?,
  link: String?,
  padding: Dp = 14.dp,
  content: @Composable (WidgetPalette) -> Unit
) {
  val context = LocalContext.current
  val palette = WidgetTheme.palette(snapshot, context)
  val action = WidgetLinks.action(context, link)
  val base = GlanceModifier
    .fillMaxSize()
    .background(ColorProvider(palette.surface))
    .cornerRadius(20.dp)
    .padding(padding)
  val modifier = if (action != null) base.clickable(action) else base
  val textScale = snapshot?.optString("textScale", "auto") ?: "auto"
  CompositionLocalProvider(LocalWidgetTextScale provides textScale) {
    Column(modifier = modifier) {
      content(palette)
    }
  }
}

@Composable
internal fun WText(
  text: String?,
  color: Color,
  size: Int,
  weight: FontWeight = FontWeight.Normal,
  maxLines: Int = 1,
  align: TextAlign = TextAlign.Start,
  modifier: GlanceModifier = GlanceModifier
) {
  if (text.isNullOrBlank()) return
  val context = LocalContext.current
  val fontSize = widgetFontSize(context, size, LocalWidgetTextScale.current)
  Text(
    text = text,
    maxLines = maxLines,
    modifier = modifier,
    style = TextStyle(
      color = ColorProvider(color),
      fontSize = fontSize,
      fontWeight = weight,
      textAlign = align
    )
  )
}

private fun widgetFontSize(context: Context, baseSize: Int, mode: String): TextUnit {
  val systemScale = context.resources.configuration.fontScale
    .takeIf { it > 0f } ?: 1f
  val targetScale = when (mode) {
    "normal" -> 1f
    "large" -> LARGE_TEXT_SCALE
    else -> maxOf(1f, systemScale)
  }
  return (baseSize * targetScale / systemScale).sp
}

@Composable
internal fun WidgetDivider(color: Color) {
  Spacer(
    modifier = GlanceModifier
      .fillMaxWidth()
      .height(1.dp)
      .background(ColorProvider(color))
  )
}

@Composable
internal fun WidgetProgress(
  progress: Float,
  track: Color,
  fill: Color,
  width: Dp = 132.dp
) {
  Box(
    modifier = GlanceModifier
      .width(width)
      .height(8.dp)
      .background(ColorProvider(track))
      .cornerRadius(4.dp)
  ) {
    Box(
      modifier = GlanceModifier
        .width(width * progress.coerceIn(0f, 1f))
        .height(8.dp)
        .background(ColorProvider(fill))
        .cornerRadius(4.dp)
    ) {}
  }
}

@Composable
internal fun WidgetChip(
  text: String,
  symbol: String,
  color: Color,
  background: Color,
  link: String?,
  modifier: GlanceModifier = GlanceModifier.fillMaxWidth(),
  height: Dp = 38.dp,
  padding: Dp = 10.dp,
  textSize: Int = 10
) {
  val context = LocalContext.current
  val action = WidgetLinks.action(context, link)
  val base = modifier
    .height(height)
    .background(ColorProvider(background))
    .cornerRadius(12.dp)
    .padding(padding)
  val clickable = if (action != null) base.clickable(action) else base
  Row(
    modifier = clickable,
    verticalAlignment = Alignment.Vertical.CenterVertically
  ) {
    if (symbol.isNotBlank()) {
      WText(symbol, color, if (height < 34.dp) 11 else 13, FontWeight.Bold, maxLines = 1)
      Spacer(GlanceModifier.width(4.dp))
    }
    WText(text, color, textSize, FontWeight.Medium, maxLines = 1)
  }
}

@Composable
internal fun WidgetStateView(
  state: String?,
  palette: WidgetPalette,
  link: String?,
  snapshot: JSONObject? = null
) {
  val context = LocalContext.current
  val titleKey = when (state) {
    "no_group" -> "states.noGroupTitle"
    "module_off" -> "states.moduleOffTitle"
    "no_shopping" -> "states.noShoppingTitle"
    "no_vehicle" -> "states.noVehicleTitle"
    else -> "states.emptyTitle"
  }
  val bodyKey = when (state) {
    "no_group" -> "states.noGroupBody"
    "module_off" -> "states.moduleOffBody"
    "no_shopping" -> "states.noShoppingBody"
    "no_vehicle" -> "states.noVehicleBody"
    else -> "states.emptyBody"
  }
  val titleRes = when (state) {
    "no_group" -> R.string.widget_state_no_group_title
    "module_off" -> R.string.widget_state_module_off_title
    "no_shopping" -> R.string.widget_state_no_shopping_title
    "no_vehicle" -> R.string.widget_state_no_vehicle_title
    else -> R.string.widget_empty_title
  }
  val bodyRes = when (state) {
    "no_group" -> R.string.widget_state_no_group_body
    "module_off" -> R.string.widget_state_module_off_body
    "no_shopping" -> R.string.widget_state_no_shopping_body
    "no_vehicle" -> R.string.widget_state_no_vehicle_body
    else -> R.string.widget_empty_body
  }
  Column(
    modifier = GlanceModifier.fillMaxSize(),
    verticalAlignment = Alignment.Vertical.CenterVertically
  ) {
    WText(widgetText(snapshot, context, titleKey, titleRes), palette.text, 13, FontWeight.Bold, maxLines = 2)
    Spacer(GlanceModifier.height(4.dp))
    WText(widgetText(snapshot, context, bodyKey, bodyRes), palette.textMuted, 10, maxLines = 3)
    if (link != null) {
      Spacer(GlanceModifier.height(8.dp))
      WidgetChip(
        text = context.getString(
          if (state == "no_shopping") R.string.widget_new_purchase else R.string.widget_open
        ),
        symbol = if (state == "no_shopping") "+" else "›",
        color = palette.primary,
        background = palette.chipBg,
        link = link
      )
    }
  }
}

@Composable
internal fun StaleBanner(
  context: Context,
  palette: WidgetPalette,
  snapshot: JSONObject? = null
) {
  WText(
    widgetText(snapshot, context, "states.stale", R.string.widget_stale),
    palette.danger,
    9,
    FontWeight.Medium,
    maxLines = 1
  )
}
