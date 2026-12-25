# Dominio

**Cuándo leer:** al revisar dependencias de los módulos puros de dominio.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

| Dominio | Depende de | Nota |
| --- | --- | --- |
| `src/domain/summaries/monthly.ts` | `Records.saving_id` | `isMonthlyCashRecord` excluye gastos pagados con ahorro. |
| `src/domain/summaries/cash.ts` | Pagador, `paid_scope`, liquidaciones | Base de “Caja” y de los modos compartidos. |
| `src/domain/summaries/aggregate.ts` | `Records`, `PaidCredits` | Efecto, gasto y balance. |
| `src/domain/records/fixedPending.ts` | `Fixed`, `Records`, configs | Fechas y deduplicación de fijos. |
| `src/domain/credits/*` | `Financings`, pagos, ajustes | No depende de flags. |
| `src/domain/savings/*` | `Savings`, movimientos | No depende de flags. |
| `src/domain/vehicle/*` | `Vehicle*` | No depende de flags. |
| `src/domain/closing/*` | Cierre y fuentes | No depende de flags. |
| `src/domain/shared/*` | Personas, repartos y liquidaciones | No depende de flags. |
| `src/domain/budgets/*` | Plan, real y proyección | No depende de flags. |
| `src/domain/charts/*` | Specs y builders | No depende de flags. |
| `src/domain/filters/*` | Campos y matcher | No depende de flags. |
| `src/domain/records/capture/*` | Texto libre y catálogos reales (`RecordTypes`, `Categories`, `PaymentMethods`) | Parser determinista local; sin flags ni SQLite. |
