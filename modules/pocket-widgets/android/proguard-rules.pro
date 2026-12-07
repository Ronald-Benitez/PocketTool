# WorkManager is initialized through AndroidX Startup and builds its Room
# database by reflection. R8 full mode otherwise removes the generated
# constructor and the app crashes before React starts.
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class androidx.work.impl.WorkDatabase_Impl$* { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keepclassmembers class * extends androidx.room.RoomDatabase {
  <init>();
}
-keep class androidx.startup.InitializationProvider { *; }

# Glance maps a widget provider to its GlanceAppWidget subclass by canonical
# class name. R8 full mode merges these small internal classes, so every widget
# ends up rendering the same content. Keep the classes and their names.
-keep class expo.modules.pocketwidgets.*Widget { *; }
-keep class expo.modules.pocketwidgets.*WidgetKt { *; }
-keep class expo.modules.pocketwidgets.*WidgetReceiver { *; }
-keepnames class expo.modules.pocketwidgets.*Widget
-keepnames class expo.modules.pocketwidgets.*WidgetReceiver
