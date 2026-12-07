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
| Fase 30 — Recordatorios y notificaciones locales | ✅ Finalizada | 2026-12-07 |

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

- Bolsas, captura universal y selector de contexto con ayuda bilingüe;
  verificado y probado en emulador. Detalle:
  [`legacy/fase-27-bolsas-mano-alzada-plan.md`](legacy/fase-27-bolsas-mano-alzada-plan.md).

## Resultado Fase 28

- Sección 16 “Datos e IA” con Exportar, Importar y Agente; flag `ai`, contrato
  `pockettool-ai` v1, export de 13 bloques e import aditivo con backup.
- QA en emulador, simulación de IA externa y hotfixes; APK probado por el usuario.
- Verificación: `typecheck`, 515 tests, `test:db`, lint 0 errores, `doctor`
  20/20, `docs:audit` verde y `expo export`.
- Detalle: [`legacy/fase-28-datos-ia-plan.md`](legacy/fase-28-datos-ia-plan.md).

## Resultado Fase 29

- `pocket-widgets`: Resumen 4×2, Compras 2×1 y Gasolina 2×2;
  snapshot, estados, escala de texto, refresco y deep links.
- Ajustes de resumen, compra y texto; respaldo Penpot con 130 tableros.
- Verificación: `typecheck`, 524 tests, `test:db`, lint 0, `doctor` 20/20,
  `docs:audit`, `expo export`; APK vc65 instalada.
- Detalle: [`legacy/fase-29-widgets-android-plan.md`](legacy/fase-29-widgets-android-plan.md).

## Resultado Fase 30

- Recordatorios manuales y automáticos (compromisos, financiamientos y vehículo)
  con notificaciones locales, permiso, maestro, fuentes y privacidad de montos.
- Tabla `Reminders` (migración `0032`, `SCHEMA_VERSION 32`) y flag `reminders`;
  ajustes y agenda en AsyncStorage.
- Widget Android “Recordatorios” 4×2 localizado, con estados y recarga
  `refresh=1`. Bloque Penpot 18 (`28`–`28p`, `27h`/`27i`).
- QA en emulador y teléfono; corregidos bloqueo de base, bucle de renders,
  validación al guardar y textos de widgets.
- Verificación: `typecheck`, 556 tests, `test:db`, lint 0, `doctor` 20/20,
  `docs:audit`; APK vc79 validado en teléfono.
- Commits: `d3909db`, `06cd896`, `539fade`, `8866d40`, `0be8ba9`, `b8f5fe4`.
  Detalle: [`legacy/fase-30-recordatorios-plan.md`](legacy/fase-30-recordatorios-plan.md).

## Decisiones

Reglas en [`../AGENTS.md`](../AGENTS.md) y en los `AGENTS.md` de área; dominio en
[`architecture/domains.md`](architecture/domains.md). Este documento solo mantiene
estado e historial.
