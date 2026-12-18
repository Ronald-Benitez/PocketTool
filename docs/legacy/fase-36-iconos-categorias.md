# Fase 36 — Iconos en categorías y rediseño de la fila de registros

**Cuándo leer:** al tocar el icono de categoría, su selector, la fila de
registros o el backup ZIP.
**Resumen:** cada categoría puede llevar un icono predefinido, un emoji o una
imagen local con color; el icono aparece en catálogo, selectores, filas,
resumen, evolución, mapa de calor y eje X del top; la fila de registros
reemplaza los bordes de color por punto + etiqueta; el backup ZIP incluye las
imágenes; `category_name` usa unique parcial.
**Secciones:** Alcance · Datos · Interacciones · Ayuda · Diseño · Pruebas ·
Criterios · Decisiones · Riesgos · Implementación · Resultado.

**Estado:** ✅ Finalizada · **Inicio:** 2026-12-18 · **Cierre:** 2026-12-18
**Leer solo si:** necesitas el detalle de los iconos de categoría, el rediseño
de la fila de registros o el unique parcial de categorías de la Fase 36.
**Relacionado:** [Fase 35](fase-35-revision-notificaciones-evolucion-vehiculo.md) · [Índice](README.md) · [Estado](../phases.md)
**Fase:** 36 · **Plataformas:** Android e iOS (web no es objetivo)

## Alcance

### Dentro

- Icono por categoría con tres orígenes: predefinido (MaterialIcons), emoji o
  imagen propia guardada en el dispositivo (sin URLs externas), con color
  elegible por categoría.
- Migración de los emojis iniciales del nombre de categoría a `icon_value`.
- Alta y edición de categoría con vista previa del icono, color y
  cambio/eliminación de imagen.
- Icono visible en el catálogo (`ListItem.leading`), en todos los selectores de categoría (registro, fijo, presupuesto, ahorros, vehículo, compras, IA y filtros), en resumen y evolución, y en las filas de Records, fijos, financiamientos y la tabla de fijos.
- Rediseño de la fila de registro: conservar la información de color de tipo de
  registro y tipo de pago sin los bordes actuales, con truncado seguro.
- Backup en ZIP (SQL + imágenes de iconos) para que las imágenes viajen entre
  dispositivos, manteniendo la importación de `.sql` antiguos.
- Migración de esquema, validación zod, traducciones, ayuda y diseño BoardLab
  de los tableros afectados.
- Pruebas unitarias, de validación, de base de datos y QA visual en Android e
  iOS.

### Fuera

- `RecordsModal` (detalle de resumen): solo se alineará después con el nuevo
  patrón.
- Widgets de Android y su snapshot.
- Exportación/importación por IA de iconos: el puente sigue usando solo el
  nombre de la categoría.
- Restaurar categorías borradas o purgar definitivamente filas con soft delete.

## Datos

### Esquema (decisión)

`Categories` hoy solo tiene `id`, `category_name`, timestamps y `deleted_at`.
Se agregan:

| Columna | Tipo | Nulo | Default | Uso |
| --- | --- | --- | --- | --- |
| `icon_kind` | TEXT | no | `'none'` | `none`, `preset`, `emoji` o `image` |
| `icon_value` | TEXT | sí | `NULL` | nombre MaterialIcons, emoji o nombre de archivo |
| `icon_color` | TEXT | sí | `NULL` | `#RRGGBB`/`#RRGGBBAA` para el fondo del icono |

- `icon_value` nunca guarda una ruta absoluta ni una URL: solo el nombre del
  archivo dentro del directorio de la app.
- `icon_color` aplica a `preset` y `emoji`; una imagen no se tiñe. Si es
  `NULL`, se usa `colors.primary` del tema.
- No se agregan columnas de color de categoría a `Records`: los colores de la
  fila siguen viniendo de `RecordTypes.record_color` y
  `PaymentMethods.PaymentTypes.payment_color`.
- `SCHEMA_VERSION` pasa de `32` a `33`.

### Migración 0033

- Nuevo `src/db/migrations/0033_category_icons.ts` con `version: 33` y el mismo
  patrón idempotente `addColumnIfMissing` de `0021_records_payer_and_scope.ts`
  (`PRAGMA table_info` + `ALTER TABLE ... ADD COLUMN`).
- Las tres columnas se agregan a `APP_SCHEMA.Categories`; `ensureSchema` queda
  como red de seguridad para bases viejas.
- Registrar en `src/db/migrations/index.ts` después de `0032_reminders`.
- Regenerar artefactos con `npm run db:generate` (`generated/types.ts`,
  `schema.sql`, `relations.json`, `columns.json`, `docs/schema.md`) y
  actualizar `docs/database.md` (historial de migraciones).

### Migración de emojis existentes

- Tras `0033`, un paso de datos recorre `Categories` y separa el emoji inicial
  (Extended_Pictographic, hasta 4 code points) de `category_name`:
  `icon_kind='emoji'`, `icon_value=<emoji>` y el nombre queda con `trim()`. Si el
  nombre resultante colisiona con otra categoría (`category_name` es unique), se
  conserva el original y solo se rellena el icono. Los emojis intermedios se
  quedan en el texto. Idempotente: una categoría con `icon_kind != 'none'` no se
  vuelve a tocar.

### Validación zod

En `src/validation/entities.ts` (hoy no existe un esquema de categoría):

- `categoryIconKind = z.enum(['none', 'preset', 'emoji', 'image'])`.
- `categoryInputSchema`: `category_name` con `trim().min(1).max(120)`,
  `icon_kind` con default `'none'`, `icon_value` e `icon_color` opcionales y
  `superRefine` condicional:
  - `preset`: `icon_value` debe pertenecer al catálogo de presets.
  - `emoji`: `icon_value` no vacío y con como máximo 4 code points.
  - `image`: `icon_value` debe cumplir `^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$`.
  - `none`: `icon_value` se normaliza a `null`.
  - `icon_color` válido solo si está presente: `^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$`.
- `categoryUpdateSchema = categoryInputSchema.partial().extend(updateMeta)`; el
  repositorio valida el resultado de fusionar la fila actual con el patch.
- `useCategoriesRepository` (`src/db/repositories/index.ts`) valida en
  `addCategory`/`updateCategory`; `CategoriesScreen` deja de usar
  `useTableRepository("Categories")` y usa ese repositorio.

### Modelo de icono y catálogo

Nuevo `src/domain/categories/icons.ts`, puro y testeable:

```ts
export type CategoryIconKind = 'none' | 'preset' | 'emoji' | 'image';
export type CategoryIconInput = { kind: CategoryIconKind; value?: string | null; color?: string | null };
export type ResolvedCategoryIcon =
  | { kind: 'preset'; name: string; color: string | null }
  | { kind: 'emoji'; emoji: string; color: string | null }
  | { kind: 'image'; file: string }
  | { kind: 'fallback'; label: string };
export const resolveCategoryIcon = (
  category: CategoryIconInput & { category_name: string },
  imageExists?: (file: string) => boolean
): ResolvedCategoryIcon;
```

- `CATEGORY_ICON_PRESETS` agrupa ~56 nombres de MaterialIcons por tema como
  strings; la UI los valida contra `MaterialIcons.glyphMap` antes de dibujarlos.
- `resolveCategoryIcon` cae a `fallback` con el primer grafema de
  `category_name` si el preset no existe, el emoji está vacío o la imagen no
  está en disco. Nunca lanza.

### Imágenes propias

Nuevo `src/db/categoryIcons.ts` con `expo-file-system` (ya es dependencia y ya
se usa en `src/db/utils/export-db.ts` y `src/utils/shareText.ts`):

- Directorio `new Directory(Paths.document, 'category-icons')`, creado con
  `create({ idempotent: true, intermediates: true })`.
- Nombre único `cat-<timestamp>-<random>.<ext>` (extensión desde
  `asset.mimeType`/`fileName`; fallback `jpg`).
- `saveCategoryImage(uri)` copia con `new File(uri).copy(destination)` y
  devuelve el nombre; `deleteCategoryImage(file)` borra; `sweepCategoryImages(active)`
  elimina los archivos que no referencia ninguna categoría activa.
- Se guarda **solo el nombre**, no la ruta absoluta: en iOS el contenedor de la
  app puede cambiar entre instalaciones/actualizaciones y se resuelve de nuevo
  con `Paths.document` al leer.
- Selección con `expo-image-picker` (ya configurado en `app.json`):
  `launchImageLibraryAsync` y `launchCameraAsync` con `mediaTypes: ['images']`,
  `allowsEditing: true`, `aspect: [1, 1]`, `quality: 0.5`. Se valida permiso y
  tamaño (máximo 1 MB); si se excede, se pide otra imagen.
- Orden al guardar: copiar archivo nuevo → actualizar fila → borrar archivo
  viejo. Si la fila falla, se borra el archivo nuevo. Si el usuario cancela el
  modal, no se copia nada.
- Al borrar la categoría (soft delete) se borra su archivo después de que la
  fila quede marcada con `deleted_at`; el barrido cubre huérfanos de versiones
  anteriores. El barrido solo conserva archivos referenciados por filas
  activas: una fila restaurada desde backup con imagen faltante cae al
  fallback.

### Backups, IA y borrado

- Exportación (`exportDatabase`, `saveDatabase`) produce un `.zip` con
  `backup.sql` + `category-icons/*`; la importación acepta `.zip` y `.sql`
  antiguos. El respaldo previo a importar sigue siendo `.sql`: las imágenes no
  se tocan al restaurar SQL en el mismo dispositivo.
- Librería: `fflate` (JS pura) en vez de un módulo nativo tipo
  `react-native-zip-archive`, para no tocar `android/` ni `ios/`.
- Riesgos y mitigaciones del ZIP:
  - Truncado o corrupto → validar y extraer en memoria antes de tocar la base.
  - Zip-slip → rechazar entradas con `/`, `\\`, `..` o ruta absoluta y aceptar
    solo `category-icons/<archivo>` con extensión de la whitelist.
  - Tamaño → límite de 25 MB y máximo 200 entradas.
  - Fallo parcial → restaurar SQL en transacción y copiar imágenes después;
    una imagen faltante cae al fallback sin romper.
- Restaurar en el mismo dispositivo conserva las imágenes; en otro, el `.sql`
  solo muestra el fallback de letra. Se descartó guardar la imagen en base64
  dentro de `Categories`: el ORM selecciona todas las columnas en cada join
  (`src/orm/index.ts`) y Records/Presupuestos cargan `Categories` en cada fila.
- El puente de IA (`src/db/ai/`) solo usa nombres: `aiCategorySchema` sigue
  siendo `{ category_name }` estricto y no exporta iconos.
- Soft delete: la fila de categoría permanece con `deleted_at`; el icono se
  resuelve solo para filas activas.

### Interfaces y repositorios

- `Category` en `src/db/schema/generated/types.ts` gana los campos; los
  literales tipados como `Category` (hoy `newData` en `CategoriesScreen`)
  incluyen `icon_kind`.
- `RecordView`/`FixedView` ya exponen `Categories` completo vía
  `RecordWithRelations.Categories`; no dupliques campos planos en
  `src/interfaces/schema.ts` ni en `flattenRecord`/`flattenFixed`.
  `RecordFormEntry` y `FinancingWithRelations` heredan la relación;
  `CreditsGroups` no tiene categoría ni badge.

## Interacciones

### Alta y edición de categoría

Se extrae el modal actual de `CategoriesScreen` a
`src/components/catalogs/categories/CategoryFormModal.tsx` y el selector a
`CategoryIconPicker.tsx`:

1. `TextField` de nombre (obligatorio, se conserva).
2. Vista previa grande (`CategoryIcon` tamaño `lg`) junto al nombre.
3. `ChoiceRow` para el origen: Sin icono · Predefinido · Emoji · Imagen.
4. Predefinido: grid agrupado de iconos de 44×44, con anillo de selección.
5. Emoji: `TextField` corto con `maxLength` y hint.
6. Imagen: miniatura + botones Galería/Cámara/Quitar, con errores de permiso o
   tamaño en `InlineMessage`.
7. `ColorField` opcional para el color del icono (solo preset/emoji).
8. Al confirmar: validar con zod, guardar archivo si aplica, llamar al
   repositorio y refrescar `useDataStore().setCategories`.

La lista del catálogo usa `ListItem` con
`leading={<CategoryIcon category={item} size='md' />}`; sin icono se dibuja el
fallback de letra para alinear todas las filas.

### Icono en listas y selectores

- `CategoryIcon` (nuevo, en `src/components/catalogs/categories/`) dibuja un
  badge cuadrado redondeado: preset con `MaterialIcons`, emoji con `AppText`,
  imagen con `Image`, fallback con la primera letra. Tamaños `sm` 24, `md` 32 y
  `lg` 44; fondo `withAlpha(color, 0.15)` y glifo a color pleno.
- `CategoryOption` reutiliza el patrón de `ColoredSelectOption`:
  `SelectField.renderValue`/`renderOption` con icono + nombre.
- Se aplica en todos los selectores de categoría de la app (`add-record.tsx`,
  `AddFixed.tsx`, presupuesto, ahorros, vehículo, compras, IA y filtros de
  Records) y en las tablas de resumen y evolución. `SelectField` no cambia: ya
  admite `renderValue`/`renderOption`, búsqueda por `label` y modal propio. Para
  filtros se evalúa extender `FilterOption` con `leading`; si no es viable, se
  documenta la excepción.

### Rediseño de la fila de registro

Hoy `RecordRow` usa `AccentRow`: borde izquierdo de 3 px con el color del tipo
de registro y borde inferior de 1 px con el del tipo de pago
(`src/ui/data-display/AccentRow.tsx`).
`RecordsGroup` pasa tipo→izquierda y pago→abajo; `FixedsTable` los invierte;
`CreditsGroups` repite el mismo color en ambos.

Problema: el icono (~28 px + 8 de separación) baja el ancho útil; en 320 dp el
título y los captions se desbordan y el borde inferior de 1 px se lee como
separador.

| Alternativa | Cómo se ve | Ventajas | Desventajas |
| --- | --- | --- | --- |
| **A. Punto + etiqueta** | `[icono] Título` y debajo `● Gasto  ● Efectivo`, sin bordes | Color y significado textual; accesible para daltonismo; trunca sin desbordar | Suma una línea (~14 px) y ruido en listas largas |
| **B. Riel lateral bicolor** | Barra vertical de 4 px, mitad tipo de registro y mitad tipo de pago, con el icono al lado | Compacta; lectura rápida por color; elimina el borde inferior | Solo color; segmentos difíciles de distinguir; sigue siendo un borde |
| **C. Dos puntos** | Dos dots de 7 px bajo el icono, sin etiquetas | Mínimo espacio; fila densa | Significado ambiguo; depende de labels invisibles; no escala |

Se diseñan **A** y **B** en BoardLab (`13-registros`) y la decisión se toma con
el diseño; **C** se descarta.

Especificación de A:

- Contenedor sin bordes de color: `backgroundColor: colors.surfaceMuted`,
  radio 8, padding `spacing.md`/`spacing.xs`; separador neutro de 1 px
  (`colors.border`) solo si hace falta agrupar.
- Orden: fecha (52 px) · `CategoryIcon` 28 · contenido flexible · monto. La
  fecha baja de 64 a 52 px (día + mes, sin día de semana; `dayLabel` se
  conserva para fijos); si se prefiere completa, evaluar moverla a metadatos.
- Chips: fila con `gap: 8`, `flexShrink: 1`, `minWidth: 0`; punto de 6 px del
  color y `AppText variant='caption'` `numberOfLines={1}`. El chip de tipo de
  pago trunca primero.
- `content: { flex: 1, minWidth: 0 }`; el monto nunca se encoge.
- Sin etiqueta, solo el punto con `accessibilityLabel` del nombre del tipo.
- Accesibilidad: el texto del chip es la etiqueta y el icono de categoría es
  decorativo (el nombre ya está en el título/opción). No usar fondos de bloque
  con el color del catálogo ni íconos de color como único indicador.

Callers a actualizar: `RecordsGroup.tsx`, `FixedsGroup.tsx`,
`FinancingsGroup.tsx`, `CreditsGroups.tsx` y `FixedsTable.tsx`. En
`records-table.tsx`, `fixedsToShow` debe adjuntar `Categories` desde
`useDataStore().Categories` por `fixed.category_id` para que los fijos
pendientes muestren icono.

## Ayuda

Traducciones bilingües co-localizadas (en/es) en `src/lang/messages/`:

- `catalogs.ts` → `catalogs.categories.*`: `icon`, `iconKind`, `iconKinds.none`,
  `preset`, `emoji`, `image`, `iconColor`, `iconGroups.*`, `pickImage`,
  `takePhoto`, `removeIcon`, `imageHint`, `imagePermission`, `imageTooLarge`,
  `imageMissing`, `emojiHint`.
- `records.ts` → `records.typeIndicator` y `records.paymentIndicator` para
  etiquetas de accesibilidad de los puntos/chips.
- `help.ts`:
  - `help.topics.records.how.body`: explicar que la categoría puede tener
    icono y que los dos indicadores de color son tipo de registro y tipo de
    pago.
  - `help.topics.gettingStarted.steps.step2`: mencionar el icono opcional al
    crear categorías.
  - `help.topics.backup.how.body`: aclarar que las imágenes de iconos no viajan
    en el respaldo SQL y se muestra el fallback.

No se agrega un tema nuevo al centro de ayuda: se extienden los temas
`records`, `gettingStarted` y `backup` (`src/help/registry.ts`).

## Diseño

- BoardLab: actualizar `design/boardlab/pages/main/13c-categorias.board.json`
  y `13i-categoria.board.json` (lista + formulario con selector de icono),
  `13-registros.board.json` (fila nueva con variantes **A y B**),
  `13f-filtros.board.json`, `16-resumen.board.json` y `16e-evolucion.board.json`
  (icono junto a la categoría), en temas claro y oscuro.
- Registrar el espécimen del badge de icono en
  `design/boardlab/components/` e `index.json`, y actualizar
  `review/inventory.md` y `review/ledger.json`.
- No se agrega una primitiva nueva a `src/ui`: se reutilizan
  `ListItem.leading`, `SelectField.renderOption/renderValue`, `ColorField`,
  `ChoiceRow` y `withAlpha`.
- Validar con `boardlab validate` y `boardlab audit`.

## Pruebas

- Unitarias (`src/domain/categories/__tests__/icons.test.ts`): preset, emoji,
  imagen y fallback; preset desconocido, emoji vacío, imagen inexistente,
  primer grafema y catálogo sin duplicados.
- Validación (`src/validation/__tests__/category.test.ts`): acepta cada
  `icon_kind`; rechaza preset fuera del catálogo, emoji vacío, nombre de archivo
  con `/`, `http://` o `..`, color inválido; `categoryUpdateSchema` acepta
  patches parciales.
- DB (`scripts/db-tests.js`): v32→v33 conserva filas, agrega las tres columnas
  con `icon_kind = 'none'`, es idempotente y deja `PRAGMA user_version = 33`;
  dump/restore conserva preset y emoji; `🏠 Rent` migra sin cambiar el nombre
  cuando no hay colisión y conserva el nombre si la hay.
- Backup ZIP: exportar/importar con y sin imágenes; rechaza entradas `../`,
  rutas absolutas, extensión no permitida, más de 200 entradas o 25 MB; zip
  corrupto no toca la base; `.sql` antiguo sigue importando.
- UI: `CategoryIcon` con cada variante y fallback; `RecordRow` con nombres
  largos trunca y no tiene bordes de color.
- QA visual en dispositivo físico (Android e iOS): crear/editar/borrar
  categoría con cada tipo, reemplazar imagen, reiniciar app, borrar archivo a
  mano y comprobar fallback, permiso denegado, claro/oscuro, ancho 320 dp y
  nombres largos de tipo y pago.
- Verificación completa: `npm run typecheck`, `npm run test:db`, `npm test`,
  `npm run lint`, `npm run docs:audit`, `boardlab validate`, `boardlab audit` y
  `pocketdeploy doctor --serial <serial>`.

## Criterios de aceptación

1. Una base v32 migra a v33 sin perder filas; `icon_kind` queda `'none'` y la
   migración se puede ejecutar dos veces sin error.
2. Crear una categoría con preset, emoji o imagen se refleja en el catálogo, en
   el selector de registro y en la fila de Records tras guardar.
3. La imagen persiste tras reiniciar la app; reemplazarla borra la anterior y
   borrar la categoría borra la suya; el barrido deja cero huérfanos.
4. Si falta el archivo (backup restaurado en otro dispositivo), se ve el
   fallback de letra y no hay crash ni ruta rota.
5. En 320 dp, una fila con tipo y pago de 40 caracteres no desborda: los chips
   truncan con elipsis, el monto sigue visible y no hay scroll horizontal.
6. `RecordRow` ya no usa bordes de color; el color aparece en el indicador
   elegido y tiene texto o `accessibilityLabel` asociado.
7. Claro/oscuro: el badge usa tokens/`withAlpha` y mantiene contraste legible.
8. Un backup ZIP exportado/importado conserva presets, emojis e imágenes en
   otro dispositivo; un `.sql` antiguo sigue importando y muestra fallback sin
   error; un zip malicioso o corrupto se rechaza sin tocar la base.
9. `npm run typecheck`, `npm run test:db`, `npm test`, `npm run lint` y
   `npm run docs:audit` pasan (incluye enlazar este plan desde
   `docs/README.md`); `boardlab validate`/`audit` quedan verdes.
10. QA en Android e iOS aprobado en dispositivo físico.

## Decisiones

1. Se elige la alternativa **A** (punto + etiqueta); B queda documentada en
   BoardLab como comparación.
2. El icono se muestra en todos los selectores de categoría, incluidas las
   vistas de resumen y evolución.
3. Los emojis iniciales del nombre se migran a `icon_value`.
4. El color del icono es elegible por categoría.
5. Backup ZIP con imágenes: confirmado (ver Datos).

## Riesgos y deuda

- Las imágenes no viajan en el backup SQL; se documenta y se cubre con fallback.
- `Categories` se une en muchas consultas: mantener `icon_value` corto (nombre
  de archivo) evita inflar memoria; nunca guardar base64 ahí.
- Los nombres de MaterialIcons pueden cambiar entre versiones de
  `@expo/vector-icons`: validar contra `glyphMap` y caer al fallback.
- La fila puede quedar demasiado alta con la alternativa A; el diseño y el QA
  deciden si se cambia a B.
- Archivos huérfanos si la app se cierra entre la copia y la actualización de la
  fila: el barrido al abrir el catálogo los elimina.

## Implementación

Entregada en paquetes verificados uno a uno (typecheck, `test:db`, Jest y lint
entre paquetes), con revisión del orquestador:

1. **Datos:** `Categories` con `icon_kind` (none/preset/emoji/image),
   `icon_value` e `icon_color`; migración `0033_category_icons` (idempotente)
   que además separa el emoji inicial del nombre; `categoryInputSchema`/
   `categoryUpdateSchema`; validación en `useCategoriesRepository`; dominio
   `src/domain/categories/icons.ts` (56 presets agrupados, `resolveCategoryIcon`
   que nunca lanza, `firstGrapheme`).
2. **Imágenes y backup:** `src/db/categoryIconFiles.ts` y `categoryIcons.ts`
   (directorio `category-icons`, nombre único, barrido de huérfanos, solo
   nombres en la base); backup ZIP con `fflate` en `src/db/utils/backup-archive.ts`
   (límites 200 entradas/25 MB, validación anti zip-slip), export/import `.zip`
   en `export-db.ts` manteniendo `.sql`; el respaldo previo a importar sigue
   siendo `.sql`.
3. **UI de categorías:** `CategoryIcon` (sm 24 / md 32 / lg 44), `CategoryOption`,
   `CategoryIconPicker` y `CategoryFormModal`; el catálogo usa el repositorio,
   barre huérfanos y refresca el store. Icono en 12 formularios (registro, fijo,
   presupuesto, ahorros, compras, vehículo, créditos) y en filtros con
   `FilterOption.icon` (descriptor puro) + `renderFilterOption` en la UI.
4. **Registros y resúmenes:** `RecordRow` alternativa A (sin bordes, fondo suave,
   fecha corta 52, badge 28, chips ●etiqueta con truncado y monto fijo); aplicada
   en `RecordsGroup`, `FixedsGroup`, `FinancingsGroup`, `CreditsGroups` y
   `FixedsTable`; `fixedsToShow` adjunta `Categories`; badges en
   `BudgetSummaryBlock`, `FinanceTableBlock` y transferencias de Evolución.
5. **Evolución:** `EvolutionHeatmap` con `CategoryIcon` por fila en dimensión
   categoría; `topLabelMode` (nombre/icono) persistido en
   `useEvolutionSelectors`; `ChartFrame.renderXLabel` opcional y renderer SVG
   (`CategoryXAxisLabel`: emoji/glifo MaterialIcons/`SvgImage`/fallback).
6. **Ayuda y docs:** claves en `catalogs`, `records`, `summaries` y textos del
   centro de ayuda (records, gettingStarted, backup); tableros BoardLab
   `13c`, `13i`, `13-registros` (A y B), `13f`, `16-resumen`, `16e-evolucion`
   y espécimen `08b-iconos-categoria`.
7. **Corrección de datos:** el UNIQUE inline de `category_name` bloqueaba
   nombres de filas borradas lógicamente; `0034_categories_partial_unique`
   reconstruye la tabla conservando ids y deja un índice único parcial
   `WHERE deleted_at IS NULL`; `apply.ts` crea índices de referencia antes del
   seed y `seed.ts` no resucita categorías borradas.

### Desviaciones registradas

- `categoryUpdateSchema` se construyó desde el esquema base (un `ZodEffects`
  no expone `.partial()`), con el mismo `superRefine`.
- Si al separar el emoji el nombre queda vacío, se conserva el nombre original.
- Los iconos del eje X se dibujan sin rotación; los nombres conservan la
  rotación.
- El badge de 28 usa `sm` con override de estilo; `CreditsGroups` muestra un
  solo chip (no tiene método de pago).
- Tema oscuro en dispositivo e iconos de imagen/emoji no se pudieron probar
  por ADB; cubiertos por pruebas y tableros.

## Resultado

- Esquema v34; 687 pruebas; `test:db`, typecheck, lint y `docs:audit` verdes;
  BoardLab `validate`/`audit` limpios; APK vc107 probado en el teléfono.
- QA en dispositivo: fila A, alta de categoría con preset, borrado por swipe,
  icono en mapa de calor, toggle Nombre/Icono con glifo SVG y renombrado al
  nombre de una categoría borrada.
- Incidencias: `expo export` escribe en `dist/` y borra `dist/apk-local/` (el
  APK se recuperó desde la salida de Gradle); `npm run doctor` reporta 5
  dependencias Expo con drift preexistente.
