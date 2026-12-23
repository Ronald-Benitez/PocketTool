# Cierre de periodo

**Cuándo leer:** al tocar cierres, líneas, snapshots y reglas de inmutabilidad.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `src/domain/closing/`: cálculo de totales, validaciones, periodo configurable
  y sugerencias.
- `GroupClosings` y `GroupClosingLines`: snapshot informativo por grupo. No
  crea ni modifica `Records`, `PaidCredits`, `SavingsHistory` ni saldos.
- Secciones: `available`, `obligation` y `resolution`. Los ahorros no se
  incluyen automáticamente; se pueden agregar como líneas manuales si el
  usuario decide usarlos.
- El periodo de un cierre nuevo se calcula con la configuración vigente de
  grupos y cierres (`groupPeriodMode` y `groupStartDay`) para el mes ancla del
  grupo; un cierre guardado conserva su snapshot. `closingGraceDays` y
  `closingAllowPeriodOverride` siguen siendo propios del cierre; cada cierre
  guarda `period_start`, `period_end` y `editable_until`.
- Al autocompletar o vincular tarjetas, el monto esperado puede usar el corte
  anterior menos los pagos (`statement`, por defecto) o el total cargado por el
  grupo activo a cada tarjeta (`group_total`).
- Lo normal es crear el cierre cuando el periodo termina, pero la app no bloquea
  crearlo antes; solo muestra una sugerencia.
- Un cierre vencido es inmutable. Los cambios globales no reactivan cierres
  existentes.
- Varios borradores y un único final por grupo, reforzado con índice único.
- Las líneas manuales pueden vincular tarjetas, cuentas, fijos o financiamientos
  registrados; la misma fuente no se puede repetir en el cierre.
- La combinación tarjeta de crédito + ahorro se bloquea en registros nuevos y
  se advierte en registros históricos.
