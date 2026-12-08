# Documentación de PocketTool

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
- [`design/playstore/README.md`](design/playstore/README.md): capturas y banner
  de Google Play en inglés y español, con datos inventados y foco en privacidad.
- [`design/tiktok-video.md`](design/tiktok-video.md): estándares 2026, zona
  segura, guion, FableCut, música, export H.264 y verificación en VLC.
- [`plans/fase-24-escaneo-facturas-plan.md`](plans/fase-24-escaneo-facturas-plan.md):
  escaneo de facturas para Compras (en espera).

### Notas de versión

- [`release-notes/`](release-notes/): notas de Google Play en inglés y español.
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

- [`legacy/README.md`](legacy/README.md): índice de planes archivados.
- [`legacy/AGENTS.md`](legacy/AGENTS.md): cómo leer el histórico.
- [`legacy/fase-25-diseno-penpot-plan.md`](legacy/fase-25-diseno-penpot-plan.md):
  diseño en Penpot por bloques (Fase 25), finalizado y archivado.
- [`legacy/fase-25-continuacion.md`](legacy/fase-25-continuacion.md): estado,
  entorno y pasos para retomar la Fase 25, archivado.
- [`legacy/fixes-grupo-global-plan.md`](legacy/fixes-grupo-global-plan.md):
  fixes de grupo global, registros, Compras y orden del ahorro inicial
  (Fase 25.1), implementados y archivados.
- [`legacy/fase-26-estetica-limpia-y-correcciones-plan.md`](legacy/fase-26-estetica-limpia-y-correcciones-plan.md):
  eliminación del glass, estética limpia y correcciones FF-01 a FF-20 (Fase 26),
  implementadas, verificadas y archivadas.
- [`legacy/fase-26-continuacion.md`](legacy/fase-26-continuacion.md): estado y
  verificaciones con los que se retomó y cerró la Fase 26, archivado.
- [`legacy/fase-27-bolsas-mano-alzada-plan.md`](legacy/fase-27-bolsas-mano-alzada-plan.md):
  bolsas, captura universal y selector de contexto (Fase 27), finalizado y
  archivado.
- [`legacy/fase-27-cobertura-captura.md`](legacy/fase-27-cobertura-captura.md):
  cobertura de captura por bloques, archivada con la Fase 27.
- [`legacy/fase-28-datos-ia-plan.md`](legacy/fase-28-datos-ia-plan.md): Datos e
  IA, export/import por bloques, agente y ayuda compartible (Fase 28),
  finalizado y archivado.
- [`legacy/fase-28-contrato-ia.md`](legacy/fase-28-contrato-ia.md): contrato
  `pockettool-ai`, reglas y pruebas, archivado con la Fase 28.
- [`legacy/fase-28-diseno-ia.md`](legacy/fase-28-diseno-ia.md): tableros e
  interacciones de Datos e IA, archivado con la Fase 28.
- [`legacy/fase-28-ajustes-alcance.md`](legacy/fase-28-ajustes-alcance.md):
  filtros, relaciones del contexto y ayuda completa, archivado con la Fase 28.
- [`legacy/fase-28-verificacion.md`](legacy/fase-28-verificacion.md): QA, APK,
  hotfixes y pendientes de la Fase 28, archivado.

- [`legacy/fase-30-recordatorios-plan.md`](legacy/fase-30-recordatorios-plan.md):
  recordatorios manuales y automáticos, notificaciones locales, widget de
  próximos avisos y correcciones de QA (Fase 30), finalizado y archivado.
- [`legacy/fase-29-widgets-android-plan.md`](legacy/fase-29-widgets-android-plan.md):
  widgets de Android, módulo Glance, snapshot, deep links, ajustes y cierre
  (Fase 29), finalizado y archivado.
- [`legacy/fase-31-vehiculo-combustible-comparativa-plan.md`](legacy/fase-31-vehiculo-combustible-comparativa-plan.md):
  combustible con precisión configurable, filtros por grupo, comparativa y
  simulación de segmentos, y pago con ahorros (Fase 31), finalizado y archivado.

### Contexto para agentes

Consulta [`../AGENTS.md`](../AGENTS.md) para el mapa de contexto, las reglas
globales y los enlaces a skills, comandos y `AGENTS.md` por área.

## Mantenimiento

El cierre de fase sigue `pockettool-phase-close`; el contrato de documentación
está en `pockettool-docs`. Al crear o mover un documento, actualiza este índice.
