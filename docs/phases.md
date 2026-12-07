# Plan de fases

**Cuándo leer:** al consultar el estado vigente, la fase activa o el resumen
histórico de PocketTool.
**Resumen:** estado de las fases, fase activa y enlaces al detalle histórico y a
la arquitectura. Las reglas no viven aquí.
**Secciones:** Estado · Fase activa · Histórico · Decisiones.

**Última actualización:** 2026-12-06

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

## Fase activa

No hay fase activa.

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
- **Fase 27:** bolsas de valores copiados, captura universal con nombre y
  descripción contextual, selector Grupo | Bolsa y cobertura de los bloques A–L
  del drawer.


## Resultado Fase 27

- Tablas `Bags`/`BagItems`, migración `0031` y repositorio transaccional.
- Captura por pulsación larga en cualquier monto con `$`; valores copiados sin
  dependencia del origen.
- Selector de contexto, lista/detalle de bolsas, formularios y ayuda bilingüe.
- Verificación: `typecheck`, 420 tests, `test:db`, lint sin errores, `doctor`
  20/20 y `docs:audit` verde; APK local probado en el emulador.
- Detalle: [`legacy/fase-27-bolsas-mano-alzada-plan.md`](legacy/fase-27-bolsas-mano-alzada-plan.md)
  y [`legacy/fase-27-cobertura-captura.md`](legacy/fase-27-cobertura-captura.md).

## Resultado Fase 28

- Sección 16 “Datos e IA” con Exportar, Importar y Agente; flag `ai` y ayuda
  compartible completa o por bloques.
- Contrato `pockettool-ai` v1, export de 13 bloques, import aditivo con backup,
  prompts con estructura por bloque y agente.
- QA en emulador, simulación de IA externa y hotfixes de Presupuestos y Ahorros;
  APK probado por el usuario.
- Verificación: `typecheck`, 515 tests, `test:db`, lint 0 errores, `doctor`
  20/20, `docs:audit` verde y `expo export`.
- Commit: `e8bfb29` (`feat(ai): datos e IA, prompts y cierre de fase 28`).
- Detalle: [`legacy/fase-28-datos-ia-plan.md`](legacy/fase-28-datos-ia-plan.md),
  [`legacy/fase-28-contrato-ia.md`](legacy/fase-28-contrato-ia.md),
  [`legacy/fase-28-diseno-ia.md`](legacy/fase-28-diseno-ia.md) y
  [`legacy/fase-28-verificacion.md`](legacy/fase-28-verificacion.md).

## Resultado Fase 29

- `pocket-widgets` con Glance: Resumen 4×2, Compras 2×1 y Gasolina 2×2;
  snapshot, estados, escala de texto, refresco y deep links `/widgets`,
  `/shopping`, `/fuel` y `/quick-record`.
- Ajustes de resumen, compra y texto; respaldo Penpot rev318 con 130 tableros,
  1247 interacciones y 4 páginas.
- Verificación: `typecheck`, 524 tests, `test:db`, lint 0, `doctor` 20/20,
  `docs:audit`, `expo export`; APK vc65 instalada.
- Commits: `c48caa0`, `0d0c455`, `7c83120`, `74b2514`, `6b4e578`. Detalle:
  [`legacy/fase-29-widgets-android-plan.md`](legacy/fase-29-widgets-android-plan.md).

## Decisiones

Reglas en [`../AGENTS.md`](../AGENTS.md) y en los `AGENTS.md` de área; dominio en
[`architecture/domains.md`](architecture/domains.md). Este documento solo mantiene
estado e historial.
