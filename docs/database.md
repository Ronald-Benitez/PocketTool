# Base de datos

**Cuándo leer:** al tocar el esquema, migraciones, backups o acceso a datos.
**Resumen:** fuente de verdad del esquema, artefactos generados, reglas de
migración, backup y acceso. El inventario completo vive en `schema.md`.
**Secciones:** Fuente · Convenciones · Artefactos · Lectura del esquema ·
Tablas clave · Relaciones · Migraciones · Backup · Acceso · Verificación.

**Fuente de verdad:** [`../src/db/schema/tables.ts`](../src/db/schema/tables.ts)
**Esquema generado:** [`schema.md`](schema.md)
**Historial de migraciones:** `src/db/migrations/`

## Convenciones

- Nombres lógicos PascalCase (`Records`) y físicos snake_case (`records`).
- Dinero en centavos enteros; fechas en milisegundos Unix.
- Soft delete con `deleted_at`; el ORM filtra borrados por defecto.
- `created_at`/`updated_at` se llenan con triggers de SQLite.
- Los índices se definen en `APP_SCHEMA` y los crea `ensureIndexes`.
- Las reglas de la capa de datos viven en
  [`../src/db/AGENTS.md`](../src/db/AGENTS.md); no las dupliques aquí.

## Artefactos generados

Se regeneran con:

```bash
npm run db:generate
```

Salidas:

- `src/db/schema/generated/schema.sql`
- `src/db/schema/generated/types.ts`
- `src/db/schema/generated/relations.json`
- `src/db/schema/generated/columns.json`
- `docs/schema.md`

No edites esos archivos a mano.

### Lectura eficiente del esquema

`docs/schema.md` es grande y generado. **No lo leas completo.**

1. Abre el índice “Tablas” del inicio: cada fila incluye la línea donde empieza
   la sección de esa tabla.
2. Busca la tabla con `rg -n "^## Records" docs/schema.md` si necesitas
   confirmar la línea.
3. Lee solo el rango de esa sección (columnas, relaciones e índices).
4. Para cambios de código, prefiere `src/db/schema/metadata.ts` o
   `src/db/schema/generated/columns.json` antes que el documento completo.

## Tablas

- `Reminders` (`reminders`): recordatorios manuales (`title`, `notes`,
  `due_at`, `completed_at`) con soft delete; migración `0032`. clave

El inventario completo de tablas, columnas, índices y relaciones está en
[`schema.md`](schema.md). Estas son las tablas con semántica especial:

| Tabla | Nota semántica |
| --- | --- |
| `Groups` | `year`/`month` son el mes ancla (`month` 0-based); `period_start`/`period_end` guardan el periodo local inclusivo y `period_mode` su regla. |
| `Records` | `amount` es el monto propio; `shared_amount_cents` es el snapshot compartido y `saving_id` indica pago con ahorro. `paid_by_person_id`/`paid_scope` distinguen pagador y alcance. |
| `RecordImages` | Imágenes adjuntas a un registro (0–10): solo `file_name`; el archivo vive en `record-images/` y el nombre es único entre filas activas. FK `record_id` con borrado en cascada. |
| `PaidCredits` | Pagos de créditos imputados a un grupo y método. |
| `Financings` | Compras a plazo y préstamos con tasa, plazo y estado inicial. |
| `SharedExpenseParticipants` | Participantes de fijos, financiamientos, ahorros y compras (`owner_type = 'record'`); `share_mode` distingue `percent`/`amount`. |
| `PersonSettlements` | Liquidaciones por persona; `direction` indica quién pagó y `group_id` imputa el movimiento al grupo de caja. |
| `Savings` | Cuentas/metas con meta global opcional, regla de aporte, estado y modo de `Records`. |
| `SavingsHistory` | Saldo inicial, aporte, retiro, interés y ajuste; incluye persona, periodo y registro vinculado. |
| `GroupClosings` | Cierre informativo por grupo con periodo, fecha límite, estado y totales snapshot; un solo final por grupo. |
| `GroupClosingLines` | Líneas de disponible, obligación o resolución; índices únicos evitan repetir la misma tarjeta/cuenta, fijo o financiamiento. |
| `VehicleExpenseLinks` | Vínculo uno a uno con `Records` para combustible y mantenimiento. |
| `ShoppingLists` | Lista global de compras; `status` la vuelve de solo lectura y `record_id` (único) guarda la compra vinculada. |
| `ShoppingListItems` | Artículos con precio, cantidad y unidad opcionales, check persistente y orden; pertenecen a una `ShoppingList`. |
| `Bags` | Bolsas globales de cálculo; solo nombre y auditoría, sin grupo ni periodo. |
| `BagItems` | Valores copiados con monto positivo, `direction` (`add`/`subtract`) y origen congelado (`source_kind`, `source_id`, `source_name`, `source_date`); `source_id` no es FK y el origen puede desaparecer. |
| `ChartPreferences` | Preferencias por gráfico: colapsado, modo, series ocultas, límite, orden y zoom. |
| `Migrations` | Historial de migraciones aplicadas. |

## Relaciones

Las FKs y rutas navegables se generan en
[`src/db/schema/generated/relations.json`](../src/db/schema/generated/relations.json)
y se documentan por tabla en [`schema.md`](schema.md).

## Migraciones

El historial completo (0001–0035) vive en `src/db/migrations/` y en
[`legacy/fase-01-31-migraciones.md`](legacy/fase-01-31-migraciones.md). La migración
`0030` normaliza unidades antiguas de Compras (`u` → `unit`); la `0031` crea
`bags` y `bag_items` para las bolsas de valores copiados; la `0032` crea
`reminders`; la `0033` agrega `icon_kind`/`icon_value`/`icon_color` a
`Categories` y mueve el emoji inicial del nombre a `icon_value`; la `0034`
reemplaza el UNIQUE inline de `categories.category_name` por un índice único
parcial (`WHERE deleted_at IS NULL`) para que las filas con soft delete no
reserven su nombre; la `0035` crea `record_images` para las imágenes adjuntas a
los registros.

Reglas: transacción en la misma conexión al arrancar (una exclusiva en otra
conexión puede dar `database is locked` con WAL), registro tras el commit y
`PRAGMA user_version`
como versión rápida, sin capturar errores y tabla `migrations` creada antes del
runner. El detalle está en [`../src/db/AGENTS.md`](../src/db/AGENTS.md) y en la
skill `pockettool-db`.

## Backup

El export es un dump SQL con cabecera opcional:

```sql
-- POCKETTOOL_BACKUP {"formatVersion":1,"appVersion":"...","schemaVersion":26,"exportedAt":...,"tables":[...],"settings":{"configs":"...","appLanguage":"es"}}
```

- Los dumps SQL antiguos siguen siendo importables.
- Los backups nuevos incluyen las configuraciones de AsyncStorage: tipos de
  registro del resumen, modos de balance, idioma, tema, grupo fijado, experiencia
  y demás preferencias. Los backups antiguos sin `settings` se importan sin
  cambios.
- Al importar se restauran datos y configuraciones; la UI ofrece “Reiniciar app”
  si el idioma o el tema no cambiaron.
- El import valida metadatos/tablas, crea backup previo con las configuraciones
  actuales, usa transacción exclusiva y restaura FKs.
- El backup previo se guarda en el almacenamiento de documentos de la app (no en
  caché) y queda disponible con “Restaurar respaldo previo”.
- El `.zip` incluye `backup.sql`, `category-icons/` y `record-images/` (las
  imágenes de registros activos). Límites de importación: 2000 entradas y 64 MB
  sin comprimir; al exportar se eliminan los archivos de imagen sin fila activa.
- Tras importar se ejecuta la reparación de `SavingsHistory` aunque el dump ya
  declare una versión de esquema reciente.
- Al importar, la versión se reconcilia con la tabla `migrations` del dump y se
  reconstruyen las FKs que apuntan a tablas temporales `__legacy_*`.
- Exportar permite compartir o guardar el `.sql` en una carpeta elegida por el
  usuario.

## Datos e IA

- El puente con IA usa JSON `pockettool-ai` v1, no SQL, y no cambia el esquema.
- Exporta bloques con ORM, sin IDs ni timestamps internos; dinero decimal y
  fechas ISO.
- Importa de forma aditiva y transaccional, con previsualización; nunca borra,
  solo fusiona líneas de presupuesto y rechaza cierres finales.
- Antes de importar escribe un backup SQL completo y guarda
  `lastImportBackupUri` para “Restaurar respaldo previo”.
- El contrato y las reglas viven en `docs/legacy/fase-28-datos-ia.md`; el
  detalle de tablas y migraciones no cambia.

## Acceso a datos

- `src/orm/`: ORM tipado, joins, soft delete, transacciones y errores tipados.
- `src/db/repositories/`: repositorios por agregado.
- `src/db/index.ts`: barrel público (`useRecords`, `useGroups`, etc.).
- La UI y los stores no usan SQL ni `useORM` directo.
- Reglas y errores: [`../src/db/AGENTS.md`](../src/db/AGENTS.md).

## Verificación

Usa `/verificar` o los comandos de [`../AGENTS.md`](../AGENTS.md) → Verificación.
`test:db` cubre migraciones, seed, ORM, triggers, backups, validación, créditos,
planes de consulta y ausencia de handlers legacy.
