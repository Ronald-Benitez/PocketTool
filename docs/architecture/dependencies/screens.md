# Pantallas

**Cuándo leer:** al revisar qué muestra cada pantalla y qué flags la afectan.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

| Pantalla | Muestra / usa | Flags que la afectan |
| --- | --- | --- |
| `app/index.tsx` | Dashboard de Inicio con bloques y FAB | Cada bloque y acción comprueba su flag |
| `(summaries)/index` | Resumen, presupuesto, ahorros, compartidos | `summaries`, `budget`, `savings`, `shared` |
| `(summaries)/EvolutionScreen` | Flujo de caja, acumulado y top de categorías 6/12 meses | `summaries`, `charts` |
| `(summaries)/*Screen` | Vistas analíticas por categoría, pago y tipo | `summaries`; el toggle interno depende de `shared` |
| `(financials)/RecordsScreen` | Registros, filtros, grupos, pendientes | `filters`, `credits`, `fixeds`, `financings`, `shared`, `savings` |
| `(financials)/CategoriesScreen` | Gestión de categorías | Catálogo base |
| `(financials)/PaymentMethodsScreen` | Gestión de métodos | Catálogo base |
| `(financials)/PaymentTypesScreen` | Gestión de tipos de pago | `advancedCatalogs` |
| `(financials)/RecordTypesScreen` | Gestión de tipos de registro | `advancedCatalogs` |
| `(fixeds)/index` | Compromisos y tabs analíticas | `fixeds` |
| `(fixeds)/FinancingsScreen` | Financiamientos | `financings` |
| `(credits)/index` | Tarjetas y pagos | `credits`; `SummaryModeToggle` → `shared` |
| `(savings)/index` | Ahorros, metas y movimientos | `savings`; usa `people` para ahorros compartidos |
| `(budget)/index` | Plan, real, saldos y obligaciones | `budget`, `charts`; “desde fijos” requiere `fixeds`; obligaciones respetan otros módulos; `SummaryModeToggle` → `shared` |
| `(budget)/templates` | Plantillas | `budget` |
| `(vehicle)/*` | Vehículo, combustible, mantenimiento y recordatorios | `vehicle`, `charts` |
| `(shopping)/index` | Listas, artículos y registro de compra | `shopping`; usa grupos y catálogos base |
| `(closing)/index` | Cierre y cobertura | `closing`; lee `credits`, `savings`, `fixeds`, `financings` y `people` |
| `(people)/index` | Personas, saldos y liquidaciones | `people`; lee `savings`, `fixeds` y `financings` |
| `(bags)/index` | Bolsas y valores copiados | Siempre visible; selector de bolsa |
| `(ai)/*` | Exportar, Importar y Agente | `ai`; bloques y tareas filtrados por el resto de flags |
| `(settings)/index` | Experiencia y ajustes por área | `experience`; secciones según flags |
| `(help)/index` | Hub de ayuda y compartir ayuda | Filtra por `src/features/help.ts` |
- **Recordatorios:** lista manuales y automáticos por cercanía; Ajustes →
  Notificaciones controla permiso, maestro, fuentes y hora. Respeta `reminders`.
