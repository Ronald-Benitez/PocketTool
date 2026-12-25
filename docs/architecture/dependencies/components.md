# Componentes y toggles

**Cuándo leer:** al revisar qué componente depende de cada flag.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

| Componente | Depende de | Qué ocultar si el flag está apagado |
| --- | --- | --- |
| `SummaryModeToggle` | `shared` | Todo el selector de modo. |
| `BalanceModeToggle` | `savings` | Todo el selector “Consumo / Caja”. |
| `FinanceTableBlock` | `summaries` + `shared` | La tabla sigue; el toggle interno desaparece. |
| `records-table` | `filters`, `credits`, `fixeds`, `financings` | Filtros, orden, pills y pendientes. |
| `add-record` | `shared`, `savings`, `quickAdd`, `smartDefaults` | Participantes/pagador, origen en ahorros y precarga. |
| `QuickCaptureSheet` | `voiceInput` | El botón de micrófono; el texto, la revisión y Guardar siguen disponibles. |
| `CaptureChip` | — | Sin flag: chip editable de la hoja de revisión. |
| `AddFixed` | `fixeds`, `shared` | Participantes compartidos al crear; al editar se conservan. |
| `FinancingForm` | `financings`, `shared` | Participantes compartidos al crear; al editar se conservan. |
| `AddSaving` | `savings`, `people` | Participantes al crear; al editar se conservan. |
| `FinancingPaymentForm` | `financings`, `shared` | El desglose compartido existente se mantiene. |
| `BudgetSummaryBlock` | `budget` | El bloque completo. |
| `Chart` / `ChartCard` | `charts` | Las tarjetas de gráfico, no el módulo. |
| `ExperienceSettings` | Todos | Nada: es el panel de control. |
| `ExperienceOnboardingGate` | Todos + `useWhatsNew` | Se pospone si hay novedades pendientes. |
| `SettlementForm` | `people` / `shared` | El flujo de liquidación. |
| `DashboardScreen` / `DashboardBlock` | Flags de cada bloque | Bloques ocultos o sin destino |
| `DashboardObligationsBlock` | `fixeds`, `financings`, `credits`, `vehicle` | Filas de módulos apagados; bloque si ninguno está activo |
| `Dashboard*Block` | Su feature | El bloque completo |
| `QuickActionsFab` | `quickAdd`, `fixeds`, `savings`, `voiceInput` | Acciones no disponibles; “Agregar registro” y “Captura rápida” siempre; el micrófono depende de `voiceInput` |
