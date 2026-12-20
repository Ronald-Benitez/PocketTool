# Créditos y financiamientos

**Cuándo leer:** al tocar tarjetas, financiamientos, amortización y pagos.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `app/(credits)/index.tsx`: resumen de tarjetas, crédito en uso, disponible y
  utilización; incluye compras a plazo al 0%. El disponible resta el saldo
  pendiente completo (`cardOutstandingCents`: corte anterior + periodo actual −
  pagos, con piso en cero) y el tile “Grupo actual” suma por tarjeta y en
  general lo cargado por el grupo activo, sin afectar corte ni pago.
- `app/(fixeds)/FinancingsScreen.tsx`: deuda, cuota mensual, tasa media,
  financiamientos, pagos, refinanciamientos y simulaciones.
- `src/domain/credits/amortization.ts`: cuota francesa, tasa cero, calendario,
  utilización de tarjeta y partes compartidas.
- `src/domain/credits/summary.ts`: saldo y calendario vigente con ajustes
  acumulados y `payment_cents` como cuota pactada opcional.
  `extra_principal_cents` reduce plazo (conserva cuota y acorta calendario) y
  `extra_reduce_payment_cents` reduce cuota (conserva plazo y baja la cuota).
- `src/domain/credits/payments.ts`: separa interés, capital programado, un
  abono extra y la diferencia a seguro/otros cargos. Interés y capital se
  cubren primero; el abono es adicional y debe caber en el monto pagado. El
  total del desglose reconcilia con el monto pagado y el abono se rechaza si
  supera el disponible después de la cuota programada. El formulario agrupa el
  abono en una subsección y deja el desglose debajo.
- `src/domain/credits/charts.ts`: disminución del saldo y composición de pagos.
- `src/domain/credits/simulations.ts`: comparación de escenarios; el formulario
  puede guardar simulaciones en AsyncStorage.
- `src/domain/credits/cards.ts`: agrupa compras a plazo al 0% activas por
  tarjeta; su saldo pendiente reduce el crédito disponible.
- `src/stores/CreditsStore.ts`: totales por ciclo y uso de tarjeta. No dupliques
  una compra como gasto de tarjeta y financiamiento.
- Fecha de pagos pendientes de tarjeta (`pendingPaymentDateMode`): `today` usa
  hoy; `payment_date` usa el día de pago dentro del mes del grupo; y
  `next_payment_date` usa la próxima ocurrencia desde hoy, igual que Créditos.
  El helper compartido vive en `src/domain/shared/recurrence.ts`.
- Detalle en `docs/legacy/fase-09-fijos-creditos.md` (histórico).
