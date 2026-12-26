# Widgets de Android

**Cuándo leer:** al tocar el módulo `pocket-widgets`, el snapshot, los deep links
de captura rápida o los ajustes de widgets.
**Resumen:** widgets nativos Android con Jetpack Glance. La app publica un
snapshot y el widget pinta resúmenes; las acciones abren flujos precargados. El
widget no abre SQLite ni escribe dinero.
**Secciones:** Contrato · Datos · Módulo nativo · Refresco · Navegación ·
Ajustes · Builds · Pruebas · Límites.

## Contrato

- Solo Android. `modules/pocket-widgets` declara `platforms: ["android"]`; iOS no
  lo enlaza.
- Seis widgets: Resumen (4×2), Compras (2×1), Gasolina (2×2),
  Recordatorios (4×2), Mapa de valor (4×2) y Calendario (4×3).
- El Resumen incluye el acceso **Nuevo registro**; no hay widget de registro
  rápido ni de presupuesto.
- La app calcula textos y montos; el widget no calcula dinero ni conoce el
  esquema SQLite.
- Toda acción es un deep link a la app; el usuario confirma y guarda con
  `saveRecord` o el repositorio de combustible.
- No hay guardado silencioso ni entrada de texto dentro del widget.

## Datos

- `src/widgets/types.ts`: contrato versionado `WidgetSnapshot` (v1).
- `src/domain/widgets/snapshot.ts`: constructor puro; recibe grupo, saldo, mes,
  pendiente, compras, vehículo, combustible, escala de texto y paleta.
- `src/widgets/snapshotStore.ts`: copia en AsyncStorage
  (`widget:snapshot:v1`) para Ajustes y para republicar.
- `src/widgets/native.ts`: puente a `PocketWidgets` con guardas de plataforma y
  Expo Go.
- El snapshot se excluye del export/import de backup; `widgetsHideAmounts` sí se
  respalda.
- El snapshot incluye `textScale` (`auto`, `normal`, `large`); el módulo lo usa
  para compensar el `fontScale` del sistema y fijar un piso legible.

Payload por widget: `state`, textos ya formateados, `updated`, `links` y, según
el tipo, resumen principal/secundario con sus ingresos y gastos, límites de
presupuesto de consumo/caja, última compra (nombre, estado, total, artículos y
fecha), consumo/distancia/volumen/precio, próximos recordatorios, filas del mapa
de valor por tipo de registro o días del calendario con intensidad y color.
El mapa de valor y el calendario escalan sus filas y celdas para llenar el
tamaño disponible del widget, incluso si se amplía en el launcher.
Estados: `ready`, `no_group`, `module_off`, `no_shopping`, `no_vehicle`,
`empty`, `error`.

## Módulo nativo

`modules/pocket-widgets/android`:

- `PocketWidgetsModule.kt`: API Expo `updateWidgets(json)`, `refreshWidgets()`,
  `getStatus()`.
- `WidgetStore.kt`: `SharedPreferences` versionado.
- `WidgetTheme.kt`, `WidgetUi.kt`: paleta, tipografía, chips, estados y barra.
  `WidgetUi` compensa `fontScale` para que el texto no baje del tamaño normal y
  aplica el modo Automático/Normal/Grande del snapshot.
- `SummaryWidget.kt`, `ShoppingWidget.kt`, `GasWidget.kt`:
  `GlanceAppWidget` + receiver.
- `android/src/main/AndroidManifest.xml`: receivers y metadata.
- `res/xml/*_info.xml`: tamaños, `updatePeriodMillis="0"` y layout de carga.
- `res/values/strings.xml` y `values-es/strings.xml`: etiquetas del catálogo.
- `proguard-rules.pro`: mantiene `WorkDatabase_Impl`, Room y las clases
  `*Widget`/`*WidgetReceiver` para que R8 no las fusione; Glance usa el nombre
  canónico del widget para asociar cada proveedor.

Dependencias: `androidx.glance:glance-appwidget:1.2.0` y el shim
`androidx.work:work-runtime-ktx:2.10.5`. El módulo aplica el plugin Compose de
Kotlin y usa `expo-module-gradle-plugin`.

## Refresco

- `WidgetSync` vive dentro de `SQLiteProvider` y `FeatureProvider`.
- Cada transacción y cada escritura de `useTableRepository` emite
  `notifyDataChanged` (`src/db/dataEvents.ts`). `WidgetSync` recarga registros,
  compras, combustible, vehículo y fijos, y republica el snapshot. Crear o
  renombrar una lista de compras también emite el aviso; las compras usan
  transacción.
- También publica al arrancar, al volver a primer plano y cuando cambia grupo,
  idioma, tema o privacidad.
- Después de guardar un registro o combustible se llama `refreshWidgets()` como
  refuerzo inmediato.
- `Android` no tiene actualización periódica; `updatePeriodMillis=0`. El widget
  muestra la hora del snapshot y, si supera 24 h, pide abrir la app.
- Reinicio del dispositivo: el receiver vuelve a pintar el último snapshot.

## Navegación

- `pockettool:///EvolutionScreen` abre Evolución desde el mapa de valor y el
  calendario.

- Esquema `pockettool` (se conserva `myapp`).
- `/quick-record`: alta nueva sin preselección en el formulario base (`AddItem`);
  sigue aceptando `type` y `repeat`. Con `?capture=1` abre `QuickCaptureSheet`
  (Captura rápida). El cierre (`close`) es idempotente (`useRef`) porque tanto
  `AddItem` como `QuickCaptureSheet` llaman `onSaved` y luego `onClose` al
  guardar, evitando retroceder dos pantallas.
- `/shopping?new=1`: abre la lista de compras con el formulario de nueva lista.
- `/fuel?new=1`: formulario de combustible.
- `/widgets`: ajustes.
- `/shopping`, `/fuel`, `/`: secciones y Home. Resumen abre Home porque el grupo
  de tabs no expone una ruta de deep link.
- `AddItem` acepta `initialValues`; si `quickAdd` está apagado usa el formulario
  completo.

## Ajustes

- Ajustes → Widgets (solo Android): estado, “Actualizar ahora”, privacidad,
  compra del widget Compras, tamaño de texto, pasos, solo Android y ayuda.
- El widget Resumen tiene dos cifras configurables: principal y secundaria.
  Opciones: consumo, caja, total, compartido, pagado, gastos del mes e ingresos.
  Por defecto: consumo + gastos del mes. Cada una muestra sus ingresos y gastos,
  y el widget añade el presupuesto disponible de consumo y caja.
- El botón `Nuevo` del widget Resumen es configurable (`summaryQuickAdd`,
  clave AsyncStorage `widgetsSummaryQuickAdd`): `'form'` (por defecto) usa
  `WIDGET_LINKS.newRecord` (`/quick-record`, formulario base) y `'capture'` usa
  `WIDGET_LINKS.newRecordCapture` (`/quick-record?capture=1`, Captura rápida).
  `buildWidgetSnapshot` escribe `links.newRecord` según esa preferencia sin
  cambios en Kotlin, y `WidgetSync` republica el snapshot al cambiarla.
- El widget Compras permite elegir la última compra general, la última sin
  cerrar o la última cerrada. Es 2×1 y muestra nombre, estado, total, artículos y
  fecha, y abre una nueva compra.
- `widgetsHideAmounts` (AsyncStorage) enmascara montos como `••••` y republica el
  snapshot; `widgetsSummaryPrimary`, `widgetsSummarySecondary`,
  `widgetsSummaryQuickAdd`, `widgetsShoppingFilter` y `widgetsTextScale`
  guardan las preferencias.
- Texto: **Automático** respeta el tamaño del sistema pero nunca baja del normal;
  **Normal** y **Grande** fijan la escala del widget. El ajuste solo afecta a los
  widgets, no a la app ni al resto del sistema.
- Ayuda: tema `widgets` en `src/help` y `src/lang/messages/help.ts`.

## Builds

- `android/` es generado. El módulo, manifest, recursos y Gradle viven en
  `modules/pocket-widgets` y se reproducen con `expo prebuild`.
- Cambios JS/TS de snapshot, deep links o ajustes: Metro, sin rebuild nativo.
- Cambios de Kotlin, manifest, recursos, dependencias o `app.json`: prebuild +
  build.
- Release: validar R8; las reglas del módulo cubren WorkManager/Room.


## Idioma y recarga

- El snapshot incluye un bloque `text` con todas las etiquetas en el idioma de
  la app. El módulo Glance lo lee antes que `strings.xml`, así que un teléfono
  en español puede mostrar PocketTool en inglés. `strings.xml` queda solo como
  respaldo si falta el snapshot.
- El snapshot se guarda antes de avisar al widget nativo; así el widget nunca
  lee el payload anterior. `Ajustes → Widgets → Actualizar ahora` espera a la
  publicación antes de refrescar.
- Cada widget muestra un chip de recarga (`↻`) con área táctil real: 36 dp en
  Resumen, Gasolina y Recordatorios; 28 dp en Compras. Abre
  `pockettool:///widgets?refresh=1`; la app republica el snapshot al recibirlo,
  incluso en arranque en frío. El chip tiene contenido accesible traducido y no
  comparte el toque del frame.
- La actualización nativa (`updateAllWidgetsNow`) refresca los seis widgets
  (`Summary`, `Shopping`, `Gas`, `Reminders`, `Heatmap` y `Calendar`), incluido
  Recordatorios, y aísla errores por widget en `logcat`. Mapa de valor y
  Calendario escalan sus filas/celdas con el tamaño del widget.

## Pruebas

- Jest: `src/domain/widgets/__tests__/snapshot.test.ts` (estados, montos,
  privacidad, compras, filtros y límites).
- Kotlin: parser/estado del snapshot (JUnit del módulo).
- Manual: agregar/redimensionar, claro/oscuro, acciones, force-stop, reinicio,
  release con R8 y launcher alternativo.

## Límites

- Sin widgets iOS.
- Sin entrada de monto ni guardado de un toque.
- Sin refresco en segundo plano; no hay tiempo real.
- Las previews del catálogo usan el icono de la app hasta exportar PNG propios.
- La paleta del widget sigue el modo claro/oscuro del sistema (tokens de tema de
  la app); no hay tema independiente. El snapshot guarda la paleta activa y el
  widget se repinta al refrescarse (al abrir o volver a la app, al guardar datos,
  al redimensionarlo o al tocar recarga); un cambio de `uiMode` del sistema sin
  esos eventos se refleja en el siguiente refresco.
