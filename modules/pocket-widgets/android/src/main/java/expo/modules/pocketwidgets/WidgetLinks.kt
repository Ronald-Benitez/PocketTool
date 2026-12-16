package expo.modules.pocketwidgets

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.glance.action.Action
import androidx.glance.appwidget.action.actionStartActivity

internal object WidgetLinks {
  fun action(context: Context, link: String?): Action? {
    if (link.isNullOrBlank()) return null
    return runCatching {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      actionStartActivity(intent)
    }.getOrNull()
  }
}
