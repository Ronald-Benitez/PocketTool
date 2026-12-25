# Registros

**Cuándo leer:** al revisar campos y toggles del flujo de registros.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

- `AddItem` combina `shared`, `savings`, `quickAdd` y `smartDefaults`.
- `QuickCaptureSheet` crea un solo registro por frase con `saveRecord`
  (`own_amount_cents = amount`, `shared_amount_cents = 0`, `paid_scope = full`,
  sin `participants`, `paidCredit` ni `savingId`). Los casos de pago de tarjeta,
  compartido o ahorro se derivan a `AddItem` con `initialValues`.
- `AddItem` y `QuickCaptureSheet` comparten `getMissingRecordFields`
  (`src/domain/records/capture/validate.ts`) para tipo, grupo, categoría,
  método, “a pagar”, monto y fecha; nunca dupliques esa validación en la UI.
- `saveRecord` recibe `own_amount_cents`, `shared_amount_cents`,
  `paid_by_person_id`, `paid_scope` y `saving_id`.
- Si `shared` está apagado, se ocultan participantes y pagador; al editar un
  registro existente se conservan y se muestran en lectura.
- Si `savings` está apagado, se oculta el origen en ahorros para registros
  nuevos; al editar se conserva `saving_id` y se muestra el nombre.
- `quickAdd` no cambia el payload; solo oculta campos opcionales.
- `smartDefaults` no crea ni vincula registros; solo precarga valores.
