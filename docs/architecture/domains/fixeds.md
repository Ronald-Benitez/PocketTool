# Compromisos (fijos)

**Cuándo leer:** al tocar gastos fijos, fechas pendientes y deduplicación.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `src/stores/FixedsResumesStore.ts`: resumen de compromisos; suma gastos fijos
  y cuotas mensuales de financiamientos activos por tipo, pago, método y
  categoría.
- `src/domain/records/fixedPending.ts`: fecha propuesta y deduplicación de fijos
  pendientes. `pendingFixedDateMode` permite `group_month` (día del fijo en el
  mes del grupo, con `group.month` cero-based) o `next_occurrence` (próxima
  ocurrencia desde hoy). `pendingFixedDedupeMode` permite `group` (registro en
  el grupo seleccionado) o `period` (registro del mismo fijo con fecha en el mes
  propuesto, aunque esté en otro grupo).
- `src/hooks/usePendingFixeds.ts`: fuente única para Registros e Inicio; aplica
  las dos configuraciones anteriores y calcula monto propio/compartido.
- Inicio muestra un fijo cuando la fecha resuelta es hoy.
- `src/components/groups/group-selector.tsx`: una sola selección de grupo; las
  cargas asíncronas no deben pisar una selección del usuario.
- Detalle en `docs/legacy/fase-10-siguiente-version.md` (histórico).
