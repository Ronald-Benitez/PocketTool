# Fase 29 — Widgets de Android con módulo nativo

**Relacionado:** [Anterior: Fase 28](fase-28-datos-ia.md) · [Siguiente: Fase 30](fase-30-recordatorios.md) · [Índice](README.md) · [Estado](../phases.md) · [Widgets](../architecture/widgets.md)

**Cuándo leer:** al planificar, diseñar, implementar o verificar los widgets de
pantalla de inicio de Android.
**Resumen:** módulo Expo local en Kotlin con Jetpack Glance para tres widgets
(Resumen, Compras y Gasolina). La app calcula un snapshot y lo envía al módulo;
el widget lo pinta en claro/oscuro y sus acciones abren deep links a flujos
precargados. El widget nunca escribe en SQLite.
**Secciones:** Decisión · Por qué nativo · Alcance · Catálogo · Flujos · Datos ·
Interacciones · Ajustes y privacidad · Navegación · Ayuda e i18n · Diseño ·
Arquitectura · Pruebas · Criterios · Verificación · Riesgos · Fuera de alcance ·
Decisiones a aprobar.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-06
**Leer solo si:** necesitas el detalle de los widgets Android, su módulo Glance,
snapshot, deep links, ajustes y verificación.
**Fase:** 29 · **Plataforma:** Android (iOS sin widgets en esta fase)
**Depende de:** Fase 28 cerrada · **Riesgo principal:** Glance/Compose con
AGP 9.2.1, Gradle 9.4.1 y Kotlin 2.2

## Decisión

1. Crear un **módulo Expo local** `modules/pocket-widgets` con Kotlin y
   **Jetpack Glance** (`androidx.glance:glance-appwidget`).
2. La app calcula un **snapshot versionado** (textos ya formateados, estado,
   tema y links) y lo envía por JSON al módulo. El módulo lo guarda en
   `SharedPreferences` y refresca los widgets con Glance.
3. El widget **no abre SQLite ni AsyncStorage** y no ejecuta lógica de dinero.
   Toda acción es un `actionStartActivity` a un deep link de la app.
4. Tres widgets: **Resumen**, **Compras** y **Gasolina**, con claro/oscuro,
   estados vacíos y etiquetas localizadas en recursos Android
   (`values`/`values-es`).
5. Solo Android. El módulo declara `platforms: ["android"]`; iOS no lo enlaza y
   no hay target de widget.

### Por qué nativo

- **Control total y futuro:** no depende de `expo-widgets`, de su API `openURL`
  (aún sin publicar) ni de un paquete de un mantenedor.
- **Sin runtime JS en el widget:** Glance pinta RemoteViews nativos; no hay
  headless task, `index.js` propio ni límite de 30 s.
- **Datos seguros:** el widget solo lee el snapshot que la app publica; no abre
  la base WAL ni puede saltarse validaciones de `saveRecord`.
- **Etiquetas bilingües del launcher** con recursos Android, algo que las
  librerías JS no resuelven.
- **Costo:** más Kotlin y un spike de build; se asume a cambio de estabilidad.

## Alcance

### Incluido

- Tres familias de widget con estados claro/oscuro, vacío, sin grupo, sin
  vehículo, sin compras, módulo apagado, datos viejos y error.
- Snapshot de saldos, ingresos/gastos por balance, límites de presupuesto,
  última compra y estadísticas de combustible.
- Acciones: Inicio, Resumen, Nuevo registro, Compras, Nueva compra y Registrar
  gasolina.
- Alta nueva desde el Resumen; el usuario revisa y guarda con el flujo existente.
- Formulario de combustible abierto con fecha de hoy y el vehículo activo.
- Ajustes → Widgets: estado, “Actualizar ahora”, privacidad de montos, filtro de
  compras y ayuda.
- Actualización al abrir/volver a la app y tras guardar/borrar registros y
  combustible, cambiar grupo, flags, idioma, moneda o tema.
- Ayuda bilingüe, pruebas, documentación y verificación de APK release.

### Excluido

- Widgets en iOS.
- Escritura directa en SQLite desde el widget o desde un proceso nativo.
- Entrada de montos dentro del widget (Android no expone `EditText` en widgets).
- Guardado de un toque sin confirmación.
- Widgets configurables por instancia.
- Actualización periódica o en segundo plano; el snapshot se publica cuando la
  app corre y el widget muestra su fecha.
- Notificaciones, Live Activities y accesos directos del launcher.

## Catálogo

| Widget | Tamaño base | Contenido | Acciones | Flags |
| --- | --- | --- | --- | --- |
| `SummaryWidget` | 4×2, redimensionable | Grupo, balance principal y secundario con sus ingresos/gastos, límites de presupuesto de consumo/caja, actualizado y acceso Nuevo registro | Tocar: Resumen · “Nuevo”: alta | `summaries` |
| `ShoppingWidget` | 2×1, redimensionable | Última compra: nombre, estado, total, artículos y fecha | Nueva compra · Tocar: Compras | `shopping` |
| `GasWidget` | 2×2, redimensionable | Consumo, distancia, volumen, total y precio medio del periodo del grupo | Registrar gasolina · Tocar: Gasolina | `vehicle` |

Reglas:

- Sin grupo: “Crea o elige un grupo” + acción a Grupos.
- `hideAmounts`: montos `••••`; las etiquetas se mantienen.
- Módulo apagado: “Actívalo en Ajustes” + acción a la sección; no se oculta del
  catálogo del launcher.
- Snapshot de más de 24 h: banda “Abre PocketTool para actualizar” y últimos
  datos visibles; nunca se inventan cifras.
- Sin vehículo: “Agrega tu vehículo” + acción a Vehículo.
- Sin compras: “Aún no hay compras” + acción a nueva compra.

## Flujos

1. **Agregar widget:** mantener pulsado el inicio → Widgets → PocketTool →
   elegir familia. Nombre y descripción salen de recursos Android.
2. **Ver resumen:** tocar abre Inicio; “Ver todo” abre Resumen.
3. **Nuevo registro:** “Nuevo registro” abre el alta sin preselección. Guardar usa
   `saveRecord` (crear, vincular u omitir) y refresca los widgets al terminar.
4. **Compras:** el widget muestra la última compra según el filtro; “Nueva
   compra” abre la sección de compras con el formulario de lista.
5. **Gasolina:** abre el formulario de combustible con fecha de hoy y el
   vehículo activo; sin vehículo, muestra el estado vacío.
6. **Privacidad:** Ajustes → Widgets oculta montos y republica el snapshot.
7. **Datos viejos:** el widget muestra fecha/hora; si al renderizar supera 24 h,
   aparece la banda de aviso.

## Datos

No hay cambios de esquema ni migración. Los widgets son una vista derivada.

### Snapshot

Contrato en `src/widgets/types.ts`, construido por una función pura. La app lo
envía al módulo como JSON; el módulo lo guarda en `SharedPreferences`
(`pocket_widgets_v1`) y lo usa para pintar. La app conserva una copia en
AsyncStorage (`widget:snapshot:v1`) para Ajustes y para republicar al arrancar.

Contrato: `version`, `generatedAt`, `locale`, `hideAmounts`, `theme`
(light/dark) y `widgets` (summary, shopping, gas). Cada payload incluye `state`
(`ready`, `no_group`, `module_off`, `no_shopping`, `no_vehicle`, `error`),
textos ya formateados y `links` (home, summary, newRecord, shopping, new,
fuel). El módulo no calcula dinero.

- Refresco: `WidgetSync` dentro de `SQLiteProvider` al arrancar/volver a primer
  plano y ante `notifyDataChanged` (cada transacción o escritura de tabla).
  Recarga registros, compras, combustible, vehículo y fijos, y republica.
  Cambios de grupo, flags, idioma, moneda o tema también disparan el snapshot.
- El snapshot es caché derivada: se excluye del export/import de backup; la
  preferencia `widgetsHideAmounts` sí se respalda.
- Sin actualización periódica (`updatePeriodMillis=0`). En reinicio del
  dispositivo, `onUpdate` lee el último snapshot de `SharedPreferences`.
- Snapshot ausente, versión desconocida o JSON inválido → estado “Abre
  PocketTool para empezar”.
- No se guardan datos de personas ni IDs innecesarios; solo lo visible y los IDs
  para precargar la captura.

## Interacciones

- Toque en zona principal y botones → `clickable(actionStartActivity(intent))`
  con `ACTION_VIEW` y el URI del snapshot. Sin lógica de dinero en Glance.
- `ShoppingWidget` muestra estado abierto/cerrado, nombre, total, artículos y
  fecha; el chip Nueva compra abre el formulario de lista.
- `environment` de tema: `uiMode` claro/oscuro elige la paleta del snapshot.
- Redimensionado: `LocalSize` adapta el layout; 4×2 reparte dos balances y sus
  límites, 2×1 compacta la última compra.
- Accesibilidad: contraste AA, textos escalables, botones con etiqueta y área
  táctil mínima de 48 dp.
- Sin animaciones; Glance usa su layout de carga mientras renderiza.

## Ajustes y privacidad

Ajustes → Widgets (solo Android):

- Qué son y cómo agregarlos.
- Estado: “Widgets actualizados el 06/12 a las 14:32” y “Actualizar ahora”.
- **Widget de resumen**: selector de cifra principal y secundaria entre consumo,
  caja, total, compartido, pagado, gastos del mes e ingresos.
- **Widget de compras**: selector entre última compra general, última sin cerrar
  y última cerrada.
- **Tamaño de texto**: Automático, Normal o Grande; solo afecta a los widgets.
- Interruptor “Mostrar montos en widgets” (por defecto activado).
- Enlace a la ayuda “Widgets de Android”.
- Aviso: se refrescan al abrir la app.

`widgetsHideAmounts` se guarda en AsyncStorage y se aplica al snapshot.
`widgetsSummaryPrimary`, `widgetsSummarySecondary`, `widgetsShoppingFilter` y
`widgetsTextScale` guardan las selecciones. No se añaden permisos nuevos.

## Navegación

- Esquema: agregar `pockettool` y conservar `myapp`
  (`scheme: ["pockettool", "myapp"]`).
- Rutas nuevas:
  - `app/quick-record.tsx`: alta nueva; mantiene `?type`, `?repeat` y
    `?source` como parámetros opcionales.
  - `app/(shopping)/index.tsx?new=1`: abre el formulario de nueva lista.
  - `app/shopping.tsx`: ruta hoja `/shopping` para deep links.
  - `app/(settings)/widgets.tsx`: ajustes de widgets en `/widgets`.
- Rutas existentes:
  - `app/(vehicle)/fuel.tsx?new=1` abre el formulario; sin vehículo, vacío.
  - Rutas: `/`, `/shopping` y `/fuel`.
- La captura reutiliza `AddItem` con valores iniciales opcionales; si `quickAdd`
  está apagado, usa el formulario completo.
- Los links se construyen en JS y viajan en el snapshot; el módulo nativo no
  hardcodea rutas.
- En iOS las rutas existen pero no se enlazan desde widgets.

## Ayuda e i18n

- Nuevo tema `widgets` (categoría `start`, relacionado con `dashboard`,
  `records`, `shopping`, `vehicleFuel`, `experience`): qué son, cómo agregarlos,
  acciones, privacidad, actualización y solo Android.
- Claves bilingües en `src/lang/messages/widgets.ts`; el tema de ayuda en
  `help.ts`.
- Etiquetas del catálogo en recursos nativos: `res/values/strings.xml` (en) y
  `res/values-es/strings.xml` (es). Android elige según el idioma del sistema.
- Todo cambio visible actualiza la ayuda en el mismo cambio.

## Diseño (Penpot)

Construido en `Bright` y `Dark` el 2026-12-06. Bloque **17 · Widgets**,
tableros `27`–`27g`:

- `27 · Widgets`: portada con los tres widgets, instrucciones y acceso a
  Ajustes.
- `27b · Resumen` 360×180: Casa, balance principal configurable ($1,250.00 de
  consumo) con ingresos/gastos, balance secundario (Gastos del mes) con
  ingresos/gastos, límites de presupuesto de consumo/caja y Nuevo registro.
- `27c · Compras` 180×90: Súper La Despensa, cerrada, $24.90, 4 artículos,
  fecha y Nueva compra.
- `27e · Gasolina` 180×180: Corolla, consumo medio, distancia, galones, total
  del grupo, precio medio y acción.
- `27f · Estados` 760×420: sin grupo, sin compras, montos ocultos y datos
  viejos.
- `27g · Ajustes · Widgets` 411×904: estado, “Actualizar ahora”, selectores de
  resumen, compra y tamaño de texto, privacidad, pasos, solo Android y ayuda.
- `24 · Ajustes` gana la fila `Widgets` (64 px) en ambas páginas.

Interacciones: portada → widgets/Ajustes; Resumen → Inicio, “Ver todo” →
Resumen y Nuevo registro → `12d`; Compras → `(shopping)` y Nueva compra;
Gasolina → `21b`/`21e`; Ajustes → `24`, `12c` (grupo) y `23` (ayuda); estados →
`12c`, `27g` e Inicio.
Tokens: paletas Bright/Dark, Roboto/Material Symbols, radios 10–20 y escala
existente. Sin campos nuevos; datos de ejemplo con grupo Casa y Diciembre 2026.
No se dibujaron capturas nuevas: las acciones reutilizan `12d` y `21e`.

Pendiente de aprobación: revisar jerarquía, textos y conexiones; después el
Builder implementa y exporta previews PNG para el catálogo nativo.

## Hallazgos

- No se detectaron defectos nuevos de la app; los widgets son greenfield.
- R8 release borró el constructor de `androidx.work.impl.WorkDatabase_Impl` y
  la app crasheaba al arrancar. Se corrigió con `consumerProguardFiles` en el
  módulo (`proguard-rules.pro`).
- R8 fusionó/renombró `SummaryWidget`, `ShoppingWidget` y `GasWidget`; Glance
  usa el nombre canónico para asociar proveedor y widgets, así que todos
  terminaban mostrando el mismo contenido. Se añadieron reglas `-keep` y
  `-keepnames` para widgets y receivers; el mapping ya conserva las tres
  clases.
- El Builder confirmó que `12d · Nuevo registro` acepta el alta sin
  preselección y que `21e · Carga de combustible` abre con `?new=1`; sin
  vehículo muestra vacío.
- 4×1 descartado: los dos balances y límites no caben con tipografía legible;
  queda 4×2 compacto.
- El gate de `useFonts` esperaba `SpaceMono` (sin uso) y bloqueaba el splash en
  el teléfono. Se retiró el gate y el splash se oculta al montar; pendiente
  verificar la APK final.
- Pendiente: exportar previews PNG para el catálogo del launcher; hoy usa el
  icono de la app.

## Implementación

- [x] Módulo `modules/pocket-widgets` con Glance, receivers, manifest y recursos.
- [x] Snapshot v1, paleta, estados, privacidad y copia en AsyncStorage.
- [x] `WidgetSync` dentro de `SQLiteProvider`/`FeatureProvider` y refresco tras
  guardar registros, compras o combustible.
- [x] Deep links `pockettool`, `quick-record`, `(shopping)?new=1` y
  `fuel?new=1`.
- [x] Ajustes → Widgets con selectores de resumen, compra y tamaño de texto.
- [x] Ayuda `widgets` bilingüe y mensajes.
- [x] Reglas R8 para WorkManager/Room.
- [x] `typecheck`, 524 tests, `test:db` y lint 0 errores.
- [ ] QA del Resumen, Compras y Gasolina en teléfono.
- [ ] Cierre de fase, archivo del plan y verificación final.

## Arquitectura

### Módulo nativo (`modules/pocket-widgets/`)

- `expo-module.config.json` Android y `build.gradle` con
  `expo-module-gradle-plugin`, Compose y `glance-appwidget:1.2.0` +
  `work-runtime-ktx:2.10.5`.
- `PocketWidgetsModule.kt` (`updateWidgets`, `refreshWidgets`, `getStatus`),
  `WidgetStore.kt` (`SharedPreferences`), `WidgetTheme.kt`/`WidgetUi.kt`
  (paleta, chips, estados y barra) y `WidgetLinks.kt` (`actionStartActivity`).
- `SummaryWidget.kt`, `ShoppingWidget.kt`, `GasWidget.kt` con sus receivers;
  manifest, `res/xml/*_info.xml`, `values`/`values-es` y `proguard-rules.pro`
  para WorkManager/Room.

### App

- `src/widgets/types.ts`: contrato y helpers de links.
- `src/domain/widgets/snapshot.ts`: constructor puro y pruebas.
- `src/widgets/snapshotStore.ts`: cache AsyncStorage y versión.
- `src/widgets/native.ts`: wrapper de `requireNativeModule('PocketWidgets')` con
  guardas de plataforma y Expo Go; si falta, no rompe.
- `src/widgets/sync.tsx`: `WidgetSync` + `refreshWidgets()` con debounce.
- `app.json`: esquema `pockettool`; sin plugin de widgets (autolinking del módulo
  local).
- `android/` es generado: el módulo y sus resources viven en `modules/` y se
  reproducen con `expo prebuild`.

### Build

- `npx expo prebuild --clean --platform android` tras crear el módulo.
- Compose/Glance: replicar el patrón de `@expo/ui` (`buildscript` con
  `org.jetbrains.kotlin.plugin.compose` y `kotlinVersion` del root).
- R8/ProGuard: validar el APK release; Glance/Compose traen reglas de consumo,
  pero se comprueba el bundle y los receivers.
- Sin cambios en `package.json.main` ni entry point.

## Pruebas

- Dominio: snapshot con grupo, sin grupo, flags apagados, montos ocultos,
  compras abiertas/cerradas, vehículo, antigüedad y versión desconocida.
- Links: constructor/parser de URIs y parámetros (`new`, `type`, `repeat`).
- Kotlin (JUnit): parseo de snapshot, versión inválida, estados, paleta,
  selección de link y resumen de textos. Tarea del módulo
  (`:pocket-widgets:testDebugUnitTest`, ajustar al nombre real).
- Navegación: `quick-record` abre el alta; compras abre nueva lista; gasolina
  abre el formulario; sin vehículo muestra vacío.
- Backup: snapshot no se exporta/importa; privacidad y filtros sí.
- Manual en emulador y teléfono:
  - Agregar los tres widgets, redimensionar, claro/oscuro, reiniciar launcher.
  - Crear un registro desde el Resumen y comprobar refresco.
  - Crear una compra, cerrarla y verificar el filtro del widget Compras.
  - Guardar gasolina y volver al widget.
  - Ocultar montos, cambiar idioma/moneda y verificar formato.
  - Forzar datos viejos, sin grupo, sin vehículo y sin compras.
  - App cerrada, force-stop, reinicio del dispositivo y release con R8.
  - Deep link en frío y en caliente; launcher alternativo.

## Criterios de aceptación

- Los tres widgets aparecen en el catálogo, se agregan y redimensionan sin
  crashear.
- Resumen muestra los dos balances con ingresos/gastos y los límites de
  presupuesto; Compras y Gasolina respetan sus flags.
- Nuevo registro, Nueva compra y Registrar gasolina abren la app en el flujo
  correcto; el guardado usa el flujo existente.
- Compras muestra la última compra general, abierta o cerrada según la
  preferencia.
- El widget se actualiza al volver a la app y tras guardar; muestra fecha/hora y
  aviso a las 24 h al renderizar.
- Los montos se ocultan al instante con la preferencia; no hay montos en texto
  cuando está activa.
- El widget no escribe en SQLite; no se añaden permisos.
- iOS no muestra ajustes de widgets ni se rompe.
- Ayuda bilingüe, diseño en Penpot y documentación actualizados en el mismo
  cambio.

## Verificación

Ejecutado el 2026-12-06:

- `typecheck` ✅, 84 suites/524 tests ✅, `test:db` ✅, lint 0 errores, doctor
  20/20 y `docs:audit` ✅.
- APK arm64 final vc65 instalada aceptando el aviso de MIUI; el teléfono
  refresca widgets con snapshot real.
- Refresco automático ✅ con `notifyDataChanged` y recarga de registros,
  compras, combustible, vehículo y fijos.
- Resumen y Gasolina renderizados; Compras con una lista real; Ajustes, privacidad,
  “Actualizar ahora”, filtros y deep links `/widgets`, `/shopping`, `/fuel` y
  `/quick-record` ✅.
- Resumen con dos balances, ingresos/gastos y límites ✅.
- Gasolina con periodo del grupo, consumo, distancia, volumen, total y precio
  medio ✅.
- R8: WorkManager/Room y clases Glance conservadas; mapping válido.

Pendiente: guardado real, force-stop, reinicio, modo oscuro y launcher
alternativo.

## Riesgos

- **Glance/Compose con AGP 9.2.1, Gradle 9.4.1 y Kotlin 2.2.** Spike previo
  obligatorio: módulo mínimo, `GlanceAppWidget`, receiver y un `Button` con
  deep link. Si falla, plan B dentro del módulo: `RemoteViews` + XML (sin
  Compose); el contrato y el diseño se mantienen.
- **Manifest merge y receivers.** `android:exported`, metadata y canales del
  launcher; probar instalación limpia y actualización. Si el merge falla, un
  config plugin local inyecta los receivers.
- **R8/release.** Compose/Glance pueden requerir `keep`; validar release, no solo
  debug.
- **SharedPreferences y versiones.** Snapshot viejo tras actualizar la app; el
  módulo ignora versiones desconocidas y muestra “Abre PocketTool”.
- **Datos viejos.** No se refresca con la app cerrada; se comunica con fecha/hora
  y banda de 24 h. No se promete tiempo real.
- **Diferencias de launcher.** Tamaños y recortes varían; layouts tolerantes y
  prueba en al menos dos launchers/emuladores.
- **Privacidad.** Montos visibles en la pantalla de inicio; interruptor claro y
  ayuda. No se muestran personas ni detalles sensibles.
- **iOS.** El módulo es Android-only; verificar que autolinking no lo incluya y
  que la app compile sin él.

## Fuera de alcance / futuro

- Widgets iOS (WidgetKit) y Live Activities.
- `expo-widgets` o `react-native-android-widget`; no se usan.
- Entrada de monto o guardado de un toque dentro del widget.
- Widget de Ahorros, Personas o Cierre.
- Actualización en segundo plano leyendo SQLite.
- Configuración por instancia y tamaños bloqueados por el usuario.

## Decisiones a aprobar

1. **Arquitectura:** módulo Expo local con Kotlin + Glance y snapshot JSON
   (elegido).
2. **Alcance:** tres widgets (Resumen, Compras, Gasolina) con Nuevo registro
   dentro del Resumen.
3. **Acciones:** abrir formularios precargados con confirmación (recomendado)
   frente a guardado directo.
4. **Privacidad:** montos visibles por defecto con interruptor para ocultarlos
   (recomendado) frente a ocultos por defecto.


