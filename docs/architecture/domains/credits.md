# Créditos y financiamientos

**Cuándo leer:** al tocar tarjetas, financiamientos, amortización y pagos.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `app/(credits)/index.tsx`: resumen de tarjetas, crédito en uso, disponible y
  utilización; incluye compras a plazo al 0%.
- `app/(fixeds)/FinancingsScreen.tsx`: deuda, cuota mensual, tasa media,
  financiamientos, pagos, refinanciamientos y simulaciones.
- `src/domain/credits/amortization.ts`: cuota francesa, tasa cero, calendario,
  utilización de tarjeta y partes compartidas.
- `src/domain/credits/summary.ts`: saldo y calendario vigente con ajustes
  acumulados y `payment_cents` como cuota pactada opcional.
- `src/domain/credits/payments.ts`: separa interés, capital y diferencia a
  seguro/otros cargos; esa diferencia nunca aumenta capital ni interés.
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
