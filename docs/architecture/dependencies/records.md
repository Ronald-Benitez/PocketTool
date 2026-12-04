# Registros

**Cuándo leer:** al revisar campos y toggles del flujo de registros.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

- `AddItem` combina `shared`, `savings`, `quickAdd` y `smartDefaults`.
- `saveRecord` recibe `own_amount_cents`, `shared_amount_cents`,
  `paid_by_person_id`, `paid_scope` y `saving_id`.
- Si `shared` está apagado, se ocultan participantes y pagador; al editar un
  registro existente se conservan y se muestran en lectura.
- Si `savings` está apagado, se oculta el origen en ahorros para registros
  nuevos; al editar se conserva `saving_id` y se muestra el nombre.
- `quickAdd` no cambia el payload; solo oculta campos opcionales.
- `smartDefaults` no crea ni vincula registros; solo precarga valores.
