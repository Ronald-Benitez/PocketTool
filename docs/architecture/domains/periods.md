# Periodos y grupos

**Cuándo leer:** al tocar periodos locales, grupos automáticos y modos de corte.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `src/domain/periods/`: motor compartido por grupos y cierres.
  `resolvePeriod` genera periodos locales inclusivos y contiguos; el fin de un
  periodo `start_day` es el día anterior al siguiente inicio, con clamp en meses
  cortos.
- Modos: `calendar_month`, `start_day`, `cutoff_day` y `custom_range`. Los
  grupos recurrentes usan los tres primeros; `custom_range` queda como override
  manual de un cierre.
- `src/domain/groups/`: `groupPeriodFromRow` resuelve el periodo guardado o cae
  al mes calendario de `year`/`month`; `planCurrentGroup` decide si falta el
  grupo del periodo actual.
- `month` es 0-based. El mes ancla es el mes de inicio, salvo `cutoff_day`, que
  se etiqueta por el mes donde termina.
- `ensureCurrentGroup` crea solo el periodo que contiene hoy, no duplica y
  respeta grupos borrados. No crea periodos futuros.
- Los grupos existentes conservan su periodo; cambiar la configuración solo
  afecta a los grupos nuevos. Los cierres nuevos resuelven su periodo con la
  configuración vigente para el mes ancla del grupo y los cierres guardados
  conservan su rango.
