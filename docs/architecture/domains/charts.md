# Gráficos

**Cuándo leer:** al tocar specs, builders y separación entre dominio y UI.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `src/domain/charts/`: `ChartSpec`, `ChartKind`, `ChartTone`, escalas, ticks y
  validación pura.
- Los builders de presupuestos, créditos, vehículo y ahorros devuelven specs con
  centavos, timestamps y tonos semánticos; no formatean moneda/fechas ni
  devuelven colores.
- `src/ui/charts/` resuelve tema, leyenda, tooltip, tabla de datos y renderers
  SVG. `ChartCard` añade colapso persistente y `ChartSection` acciones de grupo.
- Las preferencias de gráficos viven en `chart_preferences` (SQLite).
