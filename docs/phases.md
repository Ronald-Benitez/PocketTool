# Plan de fases

**Cuándo leer:** al consultar el estado vigente o la fase activa de PocketTool.
**Resumen:** estado de las fases, fase activa y enlaces al detalle histórico.
**Secciones:** Estado · Fase activa · Histórico · Decisiones.

**Última actualización:** 2026-12-20

## Estado

| Fase | Estado | Fecha |
| --- | --- | --- |
| Fase 0 — Correcciones críticas | ✅ Finalizada | 2026-10-28 |
| Fase 1 — Fuente única de verdad del esquema | ✅ Finalizada | 2026-10-28 |
| Fase 2 — Repositorios y ORM robusto | ✅ Finalizada | 2026-10-28 |
| Fase 3 — Calidad, pruebas y operación | ✅ Finalizada | 2026-10-28 |
| Fase 4 — Sistema de UI reutilizable | ✅ Finalizada | 2026-10-29 |
| Fase 5 — Traducciones tipadas | ✅ Finalizada | 2026-10-29 |
| Fase 6 — Centro de ayuda | ✅ Finalizada | 2026-10-29 |
| Fase 7 — Presupuestos | ✅ Finalizada | 2026-10-29 |
| Fase 8 — Vehículo | ✅ Finalizada | 2026-10-31 |
| Fase 9 — Gastos fijos y Créditos | ✅ Finalizada | 2026-11-03 |
| Fase 10 — Errores y ajustes de siguiente versión | ✅ Finalizada | 2026-11-03 |
| Fase 11 — Ahorros compartidos y metas | ✅ Finalizada | 2026-11-04 |
| Fase 12 — Compras compartidas, saldo por persona y doble balance | ✅ Finalizada | 2026-11-11 |
| Fase 13 — Pendientes de Fase 12 y ajustes de Registros/Vehículo | ✅ Finalizada | 2026-11-17 |
| Fase 14 — “Qué hay de nuevo” acumulado | ✅ Finalizada | 2026-11-17 |
| Fase 15 — Fechas de pagos pendientes de tarjeta y fijos | ✅ Finalizada | 2026-11-18 |
| Fase 16 — Cierre informativo de periodo | ✅ Finalizada | 2026-11-18 |
| Fase 17 — Grupos automáticos y periodos unificados | ✅ Finalizada | 2026-11-19 |
| Fase 18 — Motor de gráficos nativo | ✅ Finalizada | 2026-11-19 |
| Fase 19 — Experiencia configurable y simplificación | ✅ Finalizada | 2026-11-20 |
| Fase 20 — Presupuestos con saldo esperado | ✅ Finalizada | 2026-11-21 |
| Fase 21 — Identidad visual y dashboard de Inicio | ✅ Finalizada | 2026-11-21 |
| Fase 22 — Coherencia visual restante | ✅ Finalizada | 2026-11-22 |
| Fase 23 — Lista de compras | ✅ Finalizada | 2026-11-22 |
| Fase 24 — Escaneo de facturas para lista de compras | ⏸️ En espera | — |
| Fase 25 — Diseño en Penpot desde cero | ✅ Finalizada | 2026-12-03 |
| Fase 25.1 — Fixes de grupo global y registros | ✅ Finalizada | 2026-12-02 |
| Fase 26 — Estética limpia y correcciones | ✅ Finalizada | 2026-12-04 |
| Fase 27 — Bolsas de valores a mano alzada | ✅ Finalizada | 2026-12-04 |
| Fase 28 — Datos e IA: export/import y agente | ✅ Finalizada | 2026-12-05 |
| Fase 29 — Widgets de Android con módulo nativo | ✅ Finalizada | 2026-12-06 |
| Fase 30 — Recordatorios y notificaciones locales | ✅ Finalizada | 2026-12-07 |
| Fase 31 — Vehículo: combustible, filtros, comparativa y ahorros | ✅ Finalizada | 2026-12-07 |
| Fase 32 — Errores, tarjetas y resumen visual | ✅ Finalizada | 2026-12-08 |
| Fase 32.1 — Evolución por grupos, mapa de valor y calendario | ✅ Finalizada | 2026-12-08 |
| Fase 32.2 — Widgets de mapa de valor y calendario | ✅ Finalizada | 2026-12-08 |
| Fase 33 — Navegación y menú | ✅ Finalizada | 2026-12-09 |
| Fase 34 — Estabilidad de arranque | ✅ Finalizada | 2026-12-09 |
| Fase 35 — Revisión de notificaciones, evolución y vehículo | ✅ Finalizada | 2026-12-15 |
| Fase 36 — Iconos de categoría y rediseño de registros | ✅ Finalizada | 2026-12-18 |
| Fase 37 — Imágenes adjuntas a registros | ✅ Finalizada | 2026-12-20 |

## Fase activa

No hay fase activa.

## Resultado Fase 37

- Imágenes por registro en `record_images`/`record-images/`, con
  recorte al agregar, confirmación al quitar guardadas y visor con zoom, doble
  toque y paneo.
- Adjuntos en `AddItem` y en combustible, mantenimiento, compra, ahorro y
  financiamiento, con las imágenes del registro al editar.
- Ajuste **Calidad de imágenes**, backup ZIP con imágenes y esquema v35
  (`0035`); detalle de mantenimiento de solo lectura y partes del
  mantenimiento en el prompt de IA.
- Verificación: typecheck, `test:db`, 696 tests, lint, `docs:audit` y BoardLab;
  QA manual validado; paridad omitida (dispositivo ocupado).
- Detalle: [`legacy/fase-37-imagenes-registros.md`](legacy/fase-37-imagenes-registros.md).

Commits de la fase: ffbb8f7 · abcc00a · 9ded272 · a62c799 · efb4bab · 30ad6f6 · 4795e33 · 4dfa04d.

## Resumen histórico

Arquitectura vigente: [`architecture/ui.md`](architecture/ui.md),
[`architecture/domains.md`](architecture/domains.md),
[`architecture/features.md`](architecture/features.md) y
[`database.md`](database.md). El detalle por fase vive en
[`legacy/README.md`](legacy/README.md).

- **Fases 0–6:** base técnica, migraciones, ORM, repositorios, UI, traducciones y
  centro de ayuda.
- **Fases 7–13:** presupuestos, vehículo, créditos, personas, ahorros, compras
  compartidas y ajustes de registros.
- **Fases 14–23:** novedades, fechas pendientes, cierres, grupos, gráficos,
  experiencia configurable, dashboard, coherencia visual y lista de compras.
- **Fase 24:** escaneo de facturas para Compras, en espera.
- **Fases 25–26:** espejo de Penpot, estética sólida sin glass y correcciones
  FF-01 a FF-20.
- **Fase 27:** bolsas de valores copiados, captura universal y selector
  Grupo | Bolsa.
- **Fases 28–31:** datos e IA, widgets de Android, recordatorios locales y
  gasolina/comparativa con ahorros.
- **Fases 32–32.2:** presupuestos y tarjetas, Evolución por grupos, mapa de
  valor, calendario y widgets Android.
- **Fase 34:** estabilidad de arranque: `SafeAreaProvider`, splash, SQLite y
  features; parche reproducible de Expo Router.
- **Fase 33:** navegación y menú: drawer por secciones, configuración del menú y
  hubs de catálogos/análisis.

El detalle de cada fase vive en [`legacy/README.md`](legacy/README.md).

## Decisiones

Reglas en [`../AGENTS.md`](../AGENTS.md) y en los `AGENTS.md` de área; dominio en
[`architecture/domains.md`](architecture/domains.md). Este documento solo mantiene
estado e historial.
