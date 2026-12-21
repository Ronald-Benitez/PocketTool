# Documentación de PocketTool

**Cuándo leer:** al buscar un documento vigente, el mapa de `docs/` o el
contrato de documentación.
**Resumen:** índice de la documentación vigente, notas de versión e histórico,
con reglas para mantenerla.
**Secciones:** Índice (Documentación vigente · Notas de versión · Archivo
histórico · Contexto para agentes) · Mantenimiento.

Este directorio guarda el contexto de largo plazo: estado, decisiones,
arquitectura y enlaces. La documentación se lee **por secciones**, no completa.

**Contrato:** no dupliques reglas entre `AGENTS.md`, skills y `docs/`; una regla
vive en una sola capa. El procedimiento y los límites están en la skill
`pockettool-docs`. `docs/schema.md` es generado y `docs/legacy/` es histórico.

## Índice

### Documentación vigente

- [`phases.md`](phases.md): estado, fase activa y resumen histórico.
- [`database.md`](database.md): esquema, migraciones, backups y acceso a datos.
- [`schema.md`](schema.md): esquema generado; no editar ni leer completo.
- [`architecture/ui.md`](architecture/ui.md): sistema de UI y tema.
- [`architecture/visual-identity.md`](architecture/visual-identity.md):
  contrato visual, superficies, agrupadores, tooltips y checklist.
- [`architecture/dashboard.md`](architecture/dashboard.md): modelo, bloques,
  layout, persistencia y navegación del Home.
- [`architecture/domains.md`](architecture/domains.md): índice de reglas de
  dominio. Detalle en [presupuestos](architecture/domains/budgets.md),
  [créditos](architecture/domains/credits.md), [ahorros](architecture/domains/savings.md),
  [vehículo](architecture/domains/vehicle.md), [personas](architecture/domains/people.md),
  [compromisos](architecture/domains/fixeds.md), [periodos](architecture/domains/periods.md),
  [cierre](architecture/domains/closing.md), [gráficos](architecture/domains/charts.md) y
  [bolsas](architecture/domains/bags.md).
- [`architecture/features.md`](architecture/features.md): experiencia, flags,
  presets, captura rápida y ayuda por módulo.
- [`architecture/widgets.md`](architecture/widgets.md): widgets de Android,
  snapshot, módulo Glance, deep links, refresco y builds.
- [`architecture/reminders.md`](architecture/reminders.md): fuentes, ajustes,
  programación local, permisos, widget y cómo agregar una fuente.
- [`architecture/dependencies.md`](architecture/dependencies.md): índice de
  dependencias y reglas de decisión. Detalle en
  [datos](architecture/dependencies/data.md), [pantallas](architecture/dependencies/screens.md),
  [componentes](architecture/dependencies/components.md), [hooks y stores](architecture/dependencies/hooks-stores.md),
  [dominio](architecture/dependencies/domain.md), [registros](architecture/dependencies/records.md)
  y [ayuda](architecture/dependencies/help.md).
- [`design/AGENTS.md`](design/AGENTS.md): reglas para mantener el espejo de
  Penpot y la paridad con la app.
- [`design/overview.md`](design/overview.md): contrato, páginas, tokens,
  convenciones, hotfixes y estado del diseño.
- [`design/penpot-workflow.md`](design/penpot-workflow.md): procedimiento para
  construir, conectar interacciones y comparar tableros.
- [`design/board-inventory.md`](design/board-inventory.md): inventario de
  tableros por bloque, propuestas y pendientes.
- [`design/parity-checklist.md`](design/parity-checklist.md): criterios de
  aceptación app ↔ Penpot.
- [`design/penpot-backup.md`](design/penpot-backup.md): snapshot `.penpot`,
  restauración, validación y comando `design:env`.
- **Diseño activo:** workspace `design/boardlab/` (BoardLab). Editor:
  <https://github.com/Ronald-Benitez/BoardLab> · documentación:
  [`design/boardlab/components/README.md`](../design/boardlab/components/README.md)
  y [`design/boardlab/review/inventory.md`](../design/boardlab/review/inventory.md).
  Los documentos `design/penpot-*.md` quedan como archivo histórico.
- **Builds activos:** PocketDeploy indexa `dist/apk-local/`, sirve APK por LAN
  con QR/PWA y opera ADB. Repositorio:
  <https://github.com/Ronald-Benitez/pocketdeploy> · contrato para agentes en
  `.devtools/project.json` y `dist/pocketdeploy/AGENTS.md`.
- [`design/playstore/README.md`](design/playstore/README.md): capturas y banner
  de Google Play en inglés y español, con datos inventados y foco en privacidad.
- [`design/tiktok-video.md`](design/tiktok-video.md): estándares 2026, zona
  segura, guion, FableCut, música, export H.264 y verificación en VLC.
- [`plans/fase-24-escaneo-facturas-plan.md`](plans/fase-24-escaneo-facturas-plan.md):
  escaneo de facturas para Compras (en espera).

### Notas de versión

- [`release-notes/`](release-notes/): notas de Google Play en inglés y español.
  - [4.5.0](release-notes/4.5.0-google-play.md)
  - [4.4.0](release-notes/4.4.0-google-play.md)
  - [4.3.0](release-notes/4.3.0-google-play.md)
  - [4.2.0](release-notes/4.2.0-google-play.md)
  - [4.1.0](release-notes/4.1.0-google-play.md)
  - [4.0.9](release-notes/4.0.9-google-play.md)
  - [4.0.8](release-notes/4.0.8-google-play.md)
  - [4.0.7](release-notes/4.0.7-google-play.md)
  - [4.0.6](release-notes/4.0.6-google-play.md)
  - [4.0.5](release-notes/4.0.5-google-play.md)
  - [4.0.4](release-notes/4.0.4-google-play.md)
  - [4.0.3](release-notes/4.0.3-google-play.md)
  - [4.0.0](release-notes/4.0.0-google-play.md)
  - [3.0.0](release-notes/3.0.0-google-play.md)

### Archivo histórico

- [`legacy/README.md`](legacy/README.md): índice de planes archivados por fase,
  con navegación entre fases.
- [`legacy/AGENTS.md`](legacy/AGENTS.md): cómo leer el histórico.
- [`legacy/fase-25-penpot.md`](legacy/fase-25-penpot.md): diseño en Penpot
  desde cero (Fase 25), con su continuación.
- [`legacy/fase-26-estetica.md`](legacy/fase-26-estetica.md): estética limpia y
  correcciones FF-01 a FF-20 (Fase 26), con su continuación.
- [`legacy/fase-27-bolsas.md`](legacy/fase-27-bolsas.md): bolsas de valores y
  cobertura de captura por bloques (Fase 27).
- [`legacy/fase-28-datos-ia.md`](legacy/fase-28-datos-ia.md): Datos e IA, con
  contrato, tableros, ajustes de alcance y verificación (Fase 28).
- [`legacy/fase-29-widgets.md`](legacy/fase-29-widgets.md): widgets de Android
  (Fase 29) y [`legacy/fase-30-recordatorios.md`](legacy/fase-30-recordatorios.md):
  recordatorios (Fase 30).
- [`legacy/fase-31-combustible.md`](legacy/fase-31-combustible.md): combustible,
  comparativa y pago con ahorros (Fase 31).
- [`legacy/fase-32-errores-tarjetas-resumen.md`](legacy/fase-32-errores-tarjetas-resumen.md):
  presupuestos, widgets, tarjetas y resumen visual (Fase 32).
- [`legacy/fase-32-1-evolucion-grupos.md`](legacy/fase-32-1-evolucion-grupos.md):
  Evolución por grupos, mapa de valor, calendario y widgets Android (Fase 32.1
  y 32.2).
- [`legacy/fase-33-navegacion-menu.md`](legacy/fase-33-navegacion-menu.md):
  drawer por secciones, configuración del menú y hubs de catálogos/análisis
  (Fase 33).
- [`legacy/fase-35-revision-notificaciones-evolucion-vehiculo.md`](legacy/fase-35-revision-notificaciones-evolucion-vehiculo.md):
  revisión de recordatorios, evolución y vehículo (Fase 35).

### Contexto para agentes

Consulta [`../AGENTS.md`](../AGENTS.md) para el mapa de contexto, las reglas
globales y los enlaces a skills, comandos y `AGENTS.md` por área.

## Mantenimiento

El cierre de fase sigue `pockettool-phase-close`; el contrato de documentación
está en `pockettool-docs`. Al crear o mover un documento, actualiza este índice.
