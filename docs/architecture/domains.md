# Dominios de negocio

**Cuándo leer:** al tocar presupuestos, créditos, ahorros, vehículo, personas,
compartidos, resúmenes o reglas de dinero.
**Resumen:** cada dominio tiene lógica pura en `src/domain`, repositorios en
`src/db/repositories` y UI en `app/` + `src/components`. La UI no calcula dinero.
Lee solo el archivo del dominio que vas a tocar.
**Skills:** `pockettool-domain`, `pockettool-records`, `pockettool-db`.
**Secciones:** Reglas transversales · Archivos por dominio.

## Reglas transversales

Dinero en centavos, fechas en ms, dominio puro y UI sin cálculos: ver
[`../../AGENTS.md`](../../AGENTS.md) y
[`../../src/domain/AGENTS.md`](../../src/domain/AGENTS.md).

- `Records.amount` guarda el monto propio del usuario; `own_amount_cents` lo
  replica y `shared_amount_cents` es el snapshot de la parte compartida. El
  total es `own + shared`; los resúmenes personales usan el monto propio.
- Los gastos pagados con ahorro (`records.saving_id`) se conservan en Registros
  pero no cuentan como gasto del mes en resúmenes, presupuestos ni créditos. El
  monto se descuenta del ahorro mediante `SavingsHistory`.
- Un `Record` creado desde un movimiento de ahorro es un registro normal:
  conserva categoría, método y tipo elegidos, y no lleva `saving_id`.
  `SavingsHistory.record_id` solo indica el vínculo.
- Las reglas de efecto, gasto y balance viven en `src/domain/summaries/` y las
  usan resúmenes y presupuestos.
- Todo flujo que mueva dinero evalúa la integración con `Records` mediante
  `pockettool-records`; el procedimiento vive en la skill.

## Archivos por dominio

| Dominio | Archivo | Qué cubre |
| --- | --- | --- |
| Presupuestos | [`domains/budgets.md`](domains/budgets.md) | Plan vs real, periodo, obligaciones y proyección. |
| Créditos y financiamientos | [`domains/credits.md`](domains/credits.md) | Tarjetas, amortización, pagos y simulaciones. |
| Ahorros | [`domains/savings.md`](domains/savings.md) | Metas, movimientos, aportes e interés. |
| Vehículo | [`domains/vehicle.md`](domains/vehicle.md) | Unidades, combustible, mantenimiento y recordatorios. |
| Personas y compartidos | [`domains/people.md`](domains/people.md) | Repartos, liquidaciones y estado de cuenta. |
| Compromisos | [`domains/fixeds.md`](domains/fixeds.md) | Fijos, fechas pendientes y deduplicación. |
| Periodos y grupos | [`domains/periods.md`](domains/periods.md) | Periodos locales y grupos automáticos. |
| Cierre | [`domains/closing.md`](domains/closing.md) | Snapshots, líneas y cierre inmutable. |
| Gráficos | [`domains/charts.md`](domains/charts.md) | Specs, builders y límites entre dominio y UI. |
| Bolsas | [`domains/bags.md`](domains/bags.md) | Valores copiados, signos, total y captura. |
