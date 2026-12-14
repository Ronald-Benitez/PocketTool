# AGENTS.md

Contexto e instrucciones para agentes que trabajen en PocketTool.

## Objetivo

PocketTool es una app Expo/React Native de finanzas personales con SQLite local.
Gestiona grupos, registros, presupuestos, compromisos, métodos de pago, créditos,
ahorros, personas y vehículo.

## Estado

El estado vigente, la fase activa y el histórico viven en
[`docs/phases.md`](docs/phases.md). No repitas el estado de las fases aquí.

## Mapa de contexto

| Necesitas | Lee | Skill / comando |
| --- | --- | --- |
| Nueva funcionalidad o cambio grande | `docs/README.md` | `/nueva-funcionalidad` |
| Diseño, Penpot, paridad o inventario | `docs/design/AGENTS.md`, `docs/design/overview.md` | `pockettool-design` |
| UI, tema, formularios, modales, filtros | `src/ui/AGENTS.md`, `docs/architecture/ui.md` | `pockettool-ui` |
| Esquema, migraciones, ORM, repositorios | `src/db/AGENTS.md`, `docs/database.md` | `pockettool-db` |
| Dominio, dinero, presupuestos, créditos | `src/domain/AGENTS.md`, `docs/architecture/domains.md` | `pockettool-domain` |
| Navegación y pantallas | `app/AGENTS.md` | `pockettool-ui` |
| Traducciones y centro de ayuda | `src/lang/AGENTS.md` | `pockettool-help` |
| Registros y operaciones con dinero | `src/db/AGENTS.md` | `pockettool-records` |
| Notas de Play y novedades in-app | `src/release-notes/AGENTS.md` | `pockettool-release` |
| Experiencia, flags y dependencias | `docs/architecture/features.md`, `docs/architecture/dependencies.md` | `pockettool-ui` |
| Entorno, emulador, build y APK | `docs/design/penpot-backup.md` | `npm run design:env` |
| Builds con PocketDeploy y diseño con BoardLab | `.devtools/project.json` | `dist/AGENTS.md` de cada tool |
| Verificación y cierre | `docs/README.md` | `/verificar`, `/cerrar-fase` |
| Auditar documentación | `docs/README.md` | `/docs-audit` |
| Histórico de fases | `docs/legacy/AGENTS.md` | — |

## Herramientas conectadas

- `.devtools/project.json` conecta PocketTool con PocketDeploy (builds) y
  BoardLab (diseño). Es el único archivo de herramientas versionado.
- El estado local de ambas herramientas vive en `.devtools/local/` (ignorado
  por Git). El diseño de BoardLab vive en `design/boardlab/`.
- Un agente puede trabajar desde esta carpeta usando los CLI `pocketdeploy` y
  `boardlab` con `--json`, sin entrar a los repos de las herramientas.

## Reglas globales

- **Dinero:** integer cents en SQLite. La UI convierte con `src/utils`; nunca
  guardes dólares en columnas monetarias.
- **Fechas:** Unix milliseconds para `date`, `change_date`, `applied_at` y
  `deleted_at`.
- **Borrado:** soft delete con `deleted_at`; ORM y repositorios excluyen filas
  borradas por defecto.
- **Datos:** UI y stores usan repositorios; nunca SQL directo ni `useORM` en UI.
- **Registros:** toda operación que mueva dinero evalúa crear, vincular u omitir
  con `pockettool-records`; el repositorio escribe en la misma transacción,
  valida monto/fecha y evita vínculos duplicados.
- **Errores:** envuelve con `mapDatabaseError` y lanza `DatabaseMappedError` con
  código explícito. La UI traduce `dbErrors.<code>` y muestra el detalle real en
  `__DEV__`; nunca muestres “la acción no se pudo completar”.
- **Cambios visibles:** actualiza la ayuda bilingüe y el diseño
  (`board-inventory.md`/paridad) en el mismo cambio.
- **Plataformas:** Android e iOS. Web no es objetivo de soporte; no agregues
  ramas, polyfills ni fallbacks para web.
- **Parches:** `patches/` contiene el workaround de Expo Router para
  `SafeAreaProvider`; `postinstall` aplica `patch-package`. No borres `patches/`
  ni instales con scripts desactivados sin aplicarlo.
- **Lectura:** lee por secciones. No leas `docs/legacy/*` completos ni
  `docs/schema.md` completo; usa resúmenes, índices y rangos.
- **Reglas de área:** `src/db/AGENTS.md`, `src/ui/AGENTS.md`,
  `src/domain/AGENTS.md`, `app/AGENTS.md`, `src/lang/AGENTS.md`,
  `src/release-notes/AGENTS.md`, `docs/design/AGENTS.md` y
  `docs/legacy/AGENTS.md`.

## Verificación

Antes de cerrar o entregar: `npm run typecheck`, `npm run test:db`, `npm test`,
`npm run lint` y `npm run docs:audit`; `npm run doctor` en cierres y cambios de
Expo. `npm run db:generate` es obligatorio tras editar
`src/db/schema/tables.ts`. Detalle: `/verificar` y skill
`pockettool-phase-close`.

El índice completo de documentación vive en [`docs/README.md`](docs/README.md).
