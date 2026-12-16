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

| Necesitas | Lee | Herramienta / skill / comando |
| --- | --- | --- |
| Nueva funcionalidad o cambio grande | `docs/README.md` | `/nueva-funcionalidad` |
| Diseño, propuestas, paridad o inventario | `docs/design/AGENTS.md`, `design/boardlab/` | BoardLab · `pockettool-design` · `/paridad-diseno` |
| Builds, APK, dispositivo, LAN y QA | `.devtools/project.json`, `dist/pocketdeploy/AGENTS.md` | PocketDeploy · `pockettool-builds` · `/publicar-apk` |
| UI, tema, formularios, modales, filtros | `src/ui/AGENTS.md`, `docs/architecture/ui.md` | `pockettool-ui` |
| Esquema, migraciones, ORM, repositorios | `src/db/AGENTS.md`, `docs/database.md` | `pockettool-db` |
| Dominio, dinero, presupuestos, créditos | `src/domain/AGENTS.md`, `docs/architecture/domains.md` | `pockettool-domain` |
| Navegación y pantallas | `app/AGENTS.md` | `pockettool-ui` |
| Traducciones y centro de ayuda | `src/lang/AGENTS.md` | `pockettool-help` |
| Registros y operaciones con dinero | `src/db/AGENTS.md` | `pockettool-records` |
| Notas de Play y novedades in-app | `src/release-notes/AGENTS.md` | `pockettool-release` |
| Experiencia, flags y dependencias | `docs/architecture/features.md`, `docs/architecture/dependencies.md` | `pockettool-ui` |
| Entorno local, build y fallback | `scripts/design-env.sh` | `/entorno-diseno` · `npm run design:env` |
| Verificación y cierre | `docs/README.md` | `/verificar`, `/cerrar-fase` |
| Auditar documentación | `docs/README.md` | `/docs-audit` |
| Histórico de fases | `docs/legacy/AGENTS.md` | — |

## Herramientas conectadas

- `.devtools/project.json` conecta PocketTool con **PocketDeploy** (builds,
  LAN/QR/PWA y ADB: <https://github.com/Ronald-Benitez/pocketdeploy>) y
  **BoardLab** (diseño, propuestas, paridad y presentación:
  <https://github.com/Ronald-Benitez/BoardLab>). Es el único archivo de
  herramientas versionado.
- El diseño activo vive en `design/boardlab/` (workspace JSON, temas,
  componentes, interacciones, ledger e inventario). El estado local de ambas
  herramientas vive en `.devtools/local/` (ignorado por Git).
- Usa `boardlab` y `pocketdeploy` con `--json` desde esta carpeta; ambos tienen
  MCP opcional (`boardlab mcp`, `pocketdeploy mcp`).
- **Dispositivo primero:** para QA visual, capturas o instalación usa el
  teléfono físico conectado (`adb devices` / `pocketdeploy devices`). El
  emulador es solo fallback si no hay dispositivo físico y no es requisito.
- **Penpot está retirado del flujo activo:** su snapshot y documentos
  `docs/design/penpot-*` son archivo histórico; no requieras Docker/Penpot/MCP.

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
- **Cambios visibles:** actualiza la ayuda bilingüe y el diseño en BoardLab
  (`design/boardlab/`, ledger/inventario, `boardlab validate`) en el mismo
  cambio. Si el código y el diseño discrepan, gana el código.
- **Propuestas de diseño:** usa `boardlab work start/focus/status/diff`; el
  editor resalta cambios y compara actual vs propuesto. No inventes campos ni
  estados: el código de la app manda.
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
Expo. Si tocas diseño: `boardlab validate` y `boardlab audit`; si tocas builds o
dispositivo: `pocketdeploy doctor --serial <serial>`. `npm run db:generate` es
obligatorio tras editar `src/db/schema/tables.ts`. Detalle: `/verificar` y skill
`pockettool-phase-close`.

El índice completo de documentación vive en [`docs/README.md`](docs/README.md).
