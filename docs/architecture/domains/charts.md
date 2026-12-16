# Gráficos

**Cuándo leer:** al tocar specs, builders y separación entre dominio y UI.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `src/domain/charts/`: `ChartSpec`, `ChartKind`, `ChartTone`, escalas, ticks y
  validación pura.
- Los builders de presupuestos, créditos, vehículo, ahorros y resúmenes
  devuelven specs con centavos, timestamps y tonos semánticos; no formatean
  moneda/fechas ni devuelven colores.
- `src/domain/summaries/charts.ts` agrega flujo mensual, flujo acumulado y top 5
  de categorías en una ventana de 6 o 12 meses; reutiliza las reglas de efectivo
  de `src/domain/summaries/` y excluye registros ligados a ahorros.
- `src/domain/summaries/groupEvolution.ts` calcula evolución por grupo con los
  selectores de Resumen y `configs.recordTypes`; alimenta balance por grupo,
  flujo, acumulado, top de categorías y matriz del mapa de calor. Las
  transferencias (efecto `=`) se informan aparte sin tocar el balance, y los
  retornos (`+`) se netean contra gastos (`-`) en los agregados de gasto para no
  duplicar totales; el flujo agrega una serie neta. El top de categorías usa 5
  por defecto y acepta un límite mayor (el resto se agrupa en Otros); las
  transferencias se agrupan por categoría con su gráfico y detalle, y el top de
  categorías conserva los registros de cada barra para abrir el detalle.
- Los selectores de Evolución (rango, grupos, modo de gráfico, dimensión del
  mapa de calor y modo del calendario) se recuerdan en AsyncStorage
  (`summaries_evolution_selectors`), separados de `chart_preferences`. Las
  series visibles del flujo de caja se guardan en `chart_preferences`
  (`hiddenSeries`), con todas visibles por defecto.
- `src/ui/charts/` resuelve tema, leyenda, tooltip, tabla de datos y renderers
  SVG. `ChartCard` añade colapso persistente y `ChartSection` acciones de grupo.
- Las preferencias de gráficos viven en `chart_preferences` (SQLite).
