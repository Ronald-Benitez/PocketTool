# Fase 37 — Imágenes adjuntas a registros

**Cuándo leer:** al tocar las imágenes de registros, su visor, su optimización, el backup o el detalle de mantenimiento.
**Resumen:** cada registro puede llevar 0–10 imágenes locales (factura, recibo, comprobante) desde el formulario principal y desde combustible, mantenimiento, compra, ahorro y financiamiento, con recorte al agregar, confirmación al quitar guardadas, visor con zoom/paneo, un ajuste de calidad y backup ZIP; incluye el detalle de solo lectura de mantenimiento con partes, registro e imágenes.
**Secciones:** Estado · Objetivo · Alcance · Decisiones · Datos · Interacciones ·
Ayuda e i18n · Pruebas · Criterios · Verificación · Riesgos.

**Estado:** ✅ Finalizada · **Inicio:** 2026-12-20 · **Cierre:** 2026-12-20
**Leer solo si:** necesitas el detalle de las imágenes adjuntas a registros, su almacenamiento/optimización, el backup de imágenes o el detalle de mantenimiento.
**Relacionado:** [Fase 36](fase-36-iconos-categorias.md) · [Índice](README.md) · [Estado](../phases.md)
**Fase:** 37 · **Plataformas:** Android e iOS (web no es objetivo)

## Objetivo

Que un registro financiero pueda respaldarse con imágenes (factura, recibo,
comprobante, talonario, foto del odómetro) para que el historial sea más
fidedigno, sin que el backup se vuelva inmanejable.

## Alcance

**Incluye:**

- Adjuntar 0..10 imágenes por registro desde el formulario principal `AddItem`
  (alta y edición) y desde los flujos secundarios que crean o enlazan registros:
  combustible, mantenimiento, compra de lista, movimiento de ahorro y pago de
  financiamiento.
- Tomar foto o elegir desde la galería, con selección múltiple.
- Ver en grande y quitar una imagen.
- Ajuste en Ajustes → Registros con presets de optimización.
- Inclusión de las imágenes en el backup ZIP y su restauración.
- Ayuda bilingüe, diseño en BoardLab y pruebas.

**No incluye:**

- OCR ni lectura del contenido de las imágenes (la Fase 24 sigue en espera).
- Adjuntos para entidades distintas del registro (listas, créditos, personas).
- Sincronización en la nube; las imágenes son locales como la base.
- Importación IA: crea registros sin imágenes (campo opcional).
- Restaurar imágenes desde el “backup previo” `.sql` (igual que los iconos:
  ese archivo no las contiene).

## Decisiones

1. **Pertenecen al registro**, no al flujo: cualquier imagen capturada desde un
   formulario de módulo se liga al `Record` que ese flujo crea o enlaza.
2. **Archivo en disco + nombre en la base**, copiando el patrón probado de
   `categoryIcons` (la ruta del contenedor cambia entre instalaciones).
3. **Se guardan 0..10 por registro**; el máximo se valida en la UI y en el
   repositorio.
4. **El registro se guarda primero y luego sus imágenes.** Si fallar la imagen,
   el registro queda guardado y el formulario muestra el error real con las
   imágenes en espera para reintentar (nunca se pierde el registro).
5. **Optimizar por defecto** (`balanced`), con presets; el ajuste viaja en el
   backup porque vive en `configs`.

## Datos

### Esquema

Nueva tabla en `src/db/schema/tables.ts` (única fuente de verdad) y
`SCHEMA_VERSION` 34 → 35:

| Lógico | Físico | Campos |
| --- | --- | --- |
| `RecordImages` | `record_images` | `id`, `record_id` (FK → `Records.id`, requerido), `file_name`, `created_at`, `updated_at`, `deleted_at` |

- Índice único parcial sobre `file_name` donde `deleted_at IS NULL`, siguiendo
  el patrón de categorías.
- Migración nueva `src/db/migrations/0035_record_images.ts` (transacción, sin
  SQL directo fuera de la capa de datos) y `npm run db:generate` para
  regenerar `src/db/schema/generated/` y `docs/schema.md`.
- Validación zod en `src/validation/entities.ts`: `record_id` entero positivo y
  `file_name` con la whitelist `^[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$`.
- Al borrar un registro, los caminos de borrado marcan `deleted_at` en sus
  imágenes; además la exportación solo toma imágenes de registros activos, así
  que un olvido nunca filtra adjuntos borrados al backup.

### Archivos en disco

- Directorio privado `Paths.document/record-images/` (sin permisos extra).
- Nombres `rec-<timestamp>-<random>.<ext>`; la ruta absoluta se resuelve en cada
  acceso, nunca se guarda.
- Módulos nuevos, espejo de los de categorías:
  - `src/db/recordImageFiles.ts` (puro): whitelist, generación y validación de
    nombres, presets de optimización → opciones de manipulación.
  - `src/db/recordImages.ts`: `saveRecordImage`, `importRecordImage`,
    `readRecordImage`, `deleteRecordImage`, `sweepRecordImages`.
- Optimización con `expo-image-manipulator` (dependencia nueva, instalar con
  `npx expo install`). Presets:

| Preset | Lado máximo | Calidad JPEG |
| --- | ---: | ---: |
| `original` | — | — |
| `balanced` (default) | 1920 px | 0.65 |
| `compact` | 1280 px | 0.5 |

- Formatos fuera de la whitelist (por ejemplo HEIC de iOS) se convierten a JPEG
  incluso en `original`. Tamaño máximo por imagen procesada: 2 MB; si excede se
  rechaza con mensaje claro.

### Repositorio

Nuevo `src/db/repositories/recordImages.ts` con `listByRecord`,
`addMany(recordId, fileNames)`, `softDelete(id)` y `softDeleteByRecord(recordId)`,
todo transaccional y validado. Los formularios lo usan a través de un hook
compartido; nunca hay SQL en UI.

### Backup

- Generalizar `src/db/utils/backup-archive.ts`: prefijo nuevo
  `record-images/`, arreglos separados para iconos y fotos de registro, misma
  validación anti zip-slip y whitelist por prefijo. Compatibilidad: un ZIP
  viejo sin `record-images/` se sigue leyendo.
- Subir los límites del archivo (hoy 200 entradas / 25 MB) a **2000 entradas /
  64 MB**: con varias imágenes por registro el límite actual se alcanza rápido;
  la optimización mantiene los backups reales muy por debajo.
- `src/db/utils/export-db.ts`: `collectRecordImages` (solo registros activos) al
  exportar, `restoreRecordImages` después de restaurar el SQL (un fallo por
  imagen avisa y continúa, igual que los iconos) y `sweepRecordImages` de
  archivos huérfanos al exportar y después de restaurar.
- `docs/database.md`: esquema, backup y restauración actualizados.

## Interacciones

### Componente compartido

`RecordImagesField` en `src/components/records/`: título “Imágenes”, hint del
máximo, grilla de miniaturas con quitar (×), botón “Agregar imagen” que abre una
hoja con “Tomar foto” y “Elegir de la galería”, estado vacío compacto y errores
visibles. La selección permite **recortar** la imagen antes de aceptarla (una a
la vez, repetible hasta el máximo, porque el recorte del sistema es exclusivo
con la selección múltiple). Toca una miniatura → visor a pantalla completa.
Quitar un borrador es inmediato; quitar una imagen ya guardada (al editar) abre
un diálogo de confirmación para evitar toques accidentales.
Permisos de cámara/galería con mensajes traducidos; en `quickAdd` la sección se
oculta (igual que otros campos opcionales).

### Visor de imagen

- Pantalla completa con contador, cerrar y quitar; el quitar pide confirmación.
- **Zoom con pellizco de 1× a 4×** y doble toque para alternar 1×/2×.
- Con la imagen ampliada, **arrastre vertical y horizontal** acotado a los
  bordes de la imagen; los controles quedan fijos y no se desplazan.
- Zoom y desplazamiento se reinician al cambiar de imagen o cerrar el visor.
- Gestos con `react-native-gesture-handler` y `react-native-reanimated` (ya son
  dependencias del proyecto): no se agregan módulos nativos por esto.

### Formulario principal (`AddItem`)

- Alta: las imágenes elegidas se adjuntan al `id` que ya devuelve `saveRecord`.
- Edición: carga las existentes, permite agregar y quitar; quitar hace soft
  delete de la fila y borra el archivo.

### Formularios secundarios

`FuelEntryForm`, `MaintenanceForm`, `ShoppingPurchaseForm`,
`SavingMovementForm` y `FinancingPaymentForm` incluyen el mismo componente.
Cada función de guardado de módulo devuelve el `record_id` creado o enlazado
(hoy no todas lo hacen: se ajusta la firma en `vehicle.ts`, `shoppingLists.ts`,
`savings.ts` y `financings.ts`) y el formulario adjunta las imágenes justo
después, con el mismo manejo de errores. En modo “vincular” las imágenes se
agregan al registro existente enlazado.

Al editar una entrada de módulo (combustible, mantenimiento, compra,
financiamiento) el campo carga las imágenes del registro vinculado; antes se
iniciaba vacío. `SavingMovementForm` no tiene edición, así que siempre crea.

### Detalle de mantenimiento

Tocar una entrada de mantenimiento abre un modo de **solo lectura**
(`MaintenanceDetail`) con: costo, tipo de servicio, fecha, odómetro,
proveedor, notas, las piezas con cantidad/unidad/costo y su total, el
registro vinculado (nombre, monto, fecha) y las imágenes adjuntas a ese
registro con visor (zoom, paneo y doble toque). Un botón “Editar” abre el
formulario existente. En el formulario, las piezas ahora muestran notas,
cantidad × unidad, costo y el total de partes.

### Ajuste de optimización

`recordImageQuality: 'original' | 'balanced' | 'compact'` en `Configs`
(`src/hooks/useConfigs.ts`, AsyncStorage `configs`, incluido en el backup
automáticamente), default `balanced`. UI con `SelectField` en Ajustes →
Registros (`app/(settings)/index.tsx`) y hint sobre el peso del backup.

## Ayuda e i18n

- `src/lang/messages/settings.ts`: nombre, opciones y hint del ajuste.
- Mensajes del dominio de registros (`src/lang/messages/records.ts` y
  `common.ts`): título, agregar, cámara, galería, quitar, visor, máximo,
  demasiado grande, error al guardar.
- `src/lang/messages/help.ts`: actualizar los temas de registros y backup;
  registrar un tema si el contenido nuevo no encaja en los existentes
  (`src/help/registry.ts`).
- `app.json`: ampliar los textos de permiso de cámara/fotos para cubrir adjuntar
  imágenes a registros además del escaneo de facturas.

## Pruebas

- **DB (`npm run test:db`):** migración 0035 aplica y es idempotente; FK,
  único parcial y soft delete; repositorio `addMany/list/softDeleteByRecord`.
- **Jest:** helpers de nombres y whitelist; presets de optimización (puro);
  type guard del ajuste; `backup-archive` con iconos + imágenes de registro,
  round-trip, límites y rechazo de entradas no permitidas; paridad i18n ya
  existente.
- **Manual en teléfono físico (claro y oscuro):** alta con 0/1/varias imágenes
  desde `AddItem` y desde cada flujo secundario; cámara y galería; permisos
  denegados; quitar y visor; zoom con pellizco, doble toque y paneo en ambos
  ejes con reinicio al cambiar de imagen; ajuste `original` vs `compact`
  comparando tamaños; exportar backup y restaurarlo en el mismo equipo
  verificando las imágenes; backup antiguo sin imágenes sigue importando.

## Criterios de aceptación

- [ ] Un registro puede guardarse con 0, 1 o varias imágenes desde el
  formulario principal y desde los cinco flujos secundarios.
- [ ] Las imágenes se ven al editar el registro y se pueden agregar o quitar.
- [ ] El visor permite pellizco (1×–4×), doble toque y desplazamiento vertical
  y horizontal de la imagen ampliada, reiniciándose al cambiar de imagen.
- [ ] El ajuste de calidad cambia el tamaño de las imágenes guardadas y está
  documentado en Ajustes.
- [ ] El backup ZIP incluye las imágenes activas, un backup viejo se importa sin
  cambios y la restauración devuelve las imágenes a su registro.
- [ ] Un fallo al guardar una imagen no pierde el registro y muestra el error
  real.
- [ ] Ayuda bilingüe, diseño en BoardLab y documentación actualizados.

## Verificación

`npm run typecheck`, `npm run test:db`, `npm test`, `npm run lint`,
`npm run doctor`, `npm run docs:audit`, `boardlab validate`, `boardlab audit`,
APK con PocketDeploy e instalación en el teléfono físico.

## Riesgos

- **Seis caminos de escritura:** el cambio de firma de los repositorios de
  módulos puede romper otros usos; cubrir con tests y typecheck.
- **Peso y memoria del backup:** leer el ZIP completo en memoria con 64 MB en
  teléfonos viejos; revisar en QA real y bajar el límite si hace falta.
- **Consistencia archivo/fila:** copia antes de insertar, borrado compensatorio
  si falla la fila y barrido de huérfanos.
- **Permisos:** usuarios que niegan cámara/galería; mensajes y fallback claro.
