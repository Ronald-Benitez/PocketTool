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
- Resolución de `recordTypeId` (`parseQuickRecord` + `history.ts`): palabra
  explícita (`crédito`/`credito`, `débito`/`debit` como token completo o nombre
  exacto del tipo) → perfil `método → record_type` en historial (≥50 %) → tipo
  con token `credit`/`credito` o `debit`/`debito` según `is_credit_card` o
  `paymentTypeName` → tipo de concepto en historial → mayor uso histórico entre
  candidatos del `effect` (excluye `paymentCreditTypeId` y tipos de pago de
  tarjeta). Pago de tarjeta usa `paymentCreditTypeId` para el handoff.
- Autocompletado con hábitos (`history` excluye pagos de tarjeta y ahorros):
  busca filas que contengan todos los tokens del concepto como palabras
  completas (mínimo 3). Sugiere monto si la moda tiene ≥25 % y ≥2 apariciones
  (empate al más reciente), método si tiene ≥50 % único y categoría si tiene
  ≥45 % (empate al más reciente; si <45 % ofrece hasta 2 candidatos). Marca
  `suggestedFields`, muestra `records.capture.historyHint` y confianza
  `medium`. La entrada explícita en texto y en chips siempre tiene prioridad.
- `saveRecord` recibe `own_amount_cents`, `shared_amount_cents`,
  `paid_by_person_id`, `paid_scope` y `saving_id`.
- Si `shared` está apagado, se ocultan participantes y pagador; al editar un
  registro existente se conservan y se muestran en lectura.
- Si `savings` está apagado, se oculta el origen en ahorros para registros
  nuevos; al editar se conserva `saving_id` y se muestra el nombre.
- `quickAdd` no cambia el payload; solo oculta campos opcionales.
- `smartDefaults` no crea ni vincula registros; solo precarga valores.
