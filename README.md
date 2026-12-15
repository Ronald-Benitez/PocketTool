# PocketTool

PocketTool es una app móvil de finanzas personales para **Android e iOS**.
Gestiona grupos, registros, presupuestos, compromisos, créditos, ahorros,
personas, compras y vehículo con **SQLite local**: no requiere cuenta ni nube.

## Estado del proyecto

- **Fase 34 — Estabilidad de arranque:** finalizada el 2026-12-09.
- **Fase activa:** no hay.
- **Fase 24 — Escaneo de facturas para Compras:** en espera.
- Estado, historial y planes archivados: [`docs/phases.md`](docs/phases.md) y
  [`docs/legacy/`](docs/legacy/).

Web no es un objetivo de soporte. La app se mantiene para Android e iOS.

## Qué hace

- **Grupos y periodos:** agrupa los movimientos por periodo y comparte esa
  configuración con presupuestos y cierres.
- **Registros:** ingresos, gastos, transferencias y pagos con categoría, método,
  tipo, grupo y fecha.
- **Compromisos:** gastos fijos, pagos pendientes y financiamientos.
- **Presupuestos:** plan por categorías y fijos, comparación con lo real, saldo
  esperado, obligaciones y plantillas.
- **Créditos y financiamientos:** tarjetas, límites, cortes, pagos, compras a
  plazo al 0 %, amortización, abonos y simulaciones.
- **Ahorros:** cuentas y metas, aportes, retiros, interés, proyección y gráficos.
- **Personas y compartidos:** reparto de compras y fijos, estado de cuenta,
  liquidaciones y doble balance consumo/caja.
- **Compras:** listas globales, artículos, cierre inmutable y registro de la
  compra.
- **Vehículo:** combustible, mantenimiento, piezas, recordatorios y consumo.
- **Resúmenes y gráficos:** vistas por categoría, método, tipo y periodo con
  gráficos SVG nativos.
- **Cierre de periodo:** cálculo informativo con líneas, obligaciones y resultado.
- **Experiencia y ayuda:** niveles de experiencia, flags por módulo, temas y
  centro de ayuda bilingüe.

## Tecnologías

- **Expo SDK 58**, **React Native 0.88**, React 19 y **TypeScript**.
- **expo-router** con rutas por archivo y secciones del drawer como grupos.
- **SQLite local** con esquema declarativo, migraciones versionadas, ORM propio y
  repositorios por agregado.
- **UI propia** en `src/ui`: tokens, tema claro/oscuro, formularios, overlays,
  feedback, tablas y gráficos.
- **i18n tipada** en inglés y español co-localizada en `src/lang/messages/`.
- Verificación con TypeScript, Jest, `test:db` sobre `node:sqlite`, ESLint y
  `docs:audit`.

## Diseño en BoardLab

El diseño activo vive en **`design/boardlab/`** como workspace JSON versionado
en este repo: 151 tableros, temas `light`/`dark`, 1382 interacciones, kit de
componentes (`design/boardlab/components/`), ledger de paridad e inventario
(`design/boardlab/review/`). BoardLab es la herramienta principal para validar
lo que se agrega o modifica a la app; la app y su código son la fuente de verdad.

- **Explorar y editar:** `boardlab serve --port 8788` (desde este repo) y abrir
  `http://127.0.0.1:8788`.
- **Validar:** `boardlab validate` y `boardlab audit`.
- **Revisar propuestas de un agente:** `boardlab work start`, `work focus`,
  `work status`/`work diff` y panel **En desarrollo** del editor.
- **Exportar/presentar:** botón **Presentar** o `boardlab export <boardId> --out`.
- **MCP para agentes:** `boardlab mcp` o `boardlab-mcp`.
- **Kit de componentes:** [`design/boardlab/components/README.md`](design/boardlab/components/README.md).
- **Inventario final:** [`design/boardlab/review/inventory.md`](design/boardlab/review/inventory.md).
- **Ledger de paridad:** [`design/boardlab/review/ledger.json`](design/boardlab/review/ledger.json).
- **Herramienta y documentación completa:** [`../boardlab/README.md`](../boardlab/README.md).

### Descargar e instalar BoardLab

El editor se descarga del repositorio:

```bash
git clone https://github.com/Ronald-Benitez/BoardLab.git ~/BoardLab
cd ~/BoardLab
npm install
npm link                 # deja boardlab y boardlab-mcp en PATH
# o sin npm link:
npm run dist
node dist/boardlab/bin/boardlab.js --version
```

Después, desde este repo (`PocketTool`):

```bash
boardlab serve --port 8788     # abrir http://127.0.0.1:8788
```

Repositorio: <https://github.com/Ronald-Benitez/BoardLab> ·
Documentación completa: <https://github.com/Ronald-Benitez/BoardLab/blob/main/README.md>.

### Penpot (archivo histórico)

Penpot está retirado del flujo activo. El snapshot versionado
`docs/design/penpot/pockettool.penpot` se conserva como respaldo de la
migración; los documentos de `docs/design/penpot-*.md` y los scripts
`npm run design:env` quedan como referencia histórica.

## Builds y dispositivos con PocketDeploy

Los builds locales y la instalación por USB/LAN se gestionan con **PocketDeploy**,
conectado a este repo mediante `.devtools/project.json`. Indexa los APK de
`dist/apk-local/`, los publica por LAN con QR/PWA y opera el teléfono por ADB.

- **Registrar un build:** `pocketdeploy add dist/apk-local/<apk> --notes "..."`
- **Listar/depurar:** `pocketdeploy list`, `pocketdeploy prune`
- **Gateway LAN, QR y PWA móvil:** `pocketdeploy serve --port 8787`
- **Dispositivos:** `pocketdeploy devices`
- **Instalar/lanzar:** `pocketdeploy install --latest --serial <serial>`,
  `pocketdeploy launch --serial <serial>`
- **Captura y logs:** `pocketdeploy shot --serial <serial>`,
  `pocketdeploy logs --serial <serial> --lines 200`
- **Diagnóstico MIUI/ADB:** `pocketdeploy doctor --serial <serial>`
- **MCP para agentes:** `pocketdeploy mcp` o `pocketdeploy-mcp`

### Descargar e instalar PocketDeploy

```bash
git clone https://github.com/Ronald-Benitez/pocketdeploy.git ~/pocketdeploy
cd ~/pocketdeploy
npm install
npm link                 # deja pocketdeploy y pocketdeploy-mcp en PATH
# o sin npm link:
npm run dist
node dist/pocketdeploy/bin/pocketdeploy.js --version
```

Repositorio: <https://github.com/Ronald-Benitez/pocketdeploy> ·
Documentación completa: <https://github.com/Ronald-Benitez/pocketdeploy/blob/main/README.md>.

## Documentación

- Índice y contrato documental: [`docs/README.md`](docs/README.md)
- Estado e histórico de fases: [`docs/phases.md`](docs/phases.md)
- Arquitectura de UI: [`docs/architecture/ui.md`](docs/architecture/ui.md)
- Dominios: [`docs/architecture/domains.md`](docs/architecture/domains.md)
- Dependencias y flags: [`docs/architecture/dependencies.md`](docs/architecture/dependencies.md)
- Base de datos: [`docs/database.md`](docs/database.md)
- Esquema generado: [`docs/schema.md`](docs/schema.md) (no leer completo)
- Instrucciones para agentes: [`AGENTS.md`](AGENTS.md)
- Planes históricos: [`docs/legacy/`](docs/legacy/)

## Ejecutar localmente

1. Instalar dependencias:

```bash
npm install
```

2. Iniciar la app con Expo:

```bash
npx expo start
```

Desde la salida puedes abrir el emulador Android, el simulador iOS o una build de
desarrollo. Para preparar todo el entorno (Penpot, MCP, emulador y APK):

```bash
npm run design:env
```

## Verificación

Antes de entregar o cerrar una fase:

```bash
npm run typecheck
npm run test:db
npm test
npm run lint
npm run docs:audit
npm run doctor        # cierres y cambios de Expo
```

`npm run ci` ejecuta typecheck, `test:db`, Jest y `docs:audit`.
`npm run db:generate` es obligatorio después de editar
`src/db/schema/tables.ts`; regenera `src/db/schema/generated/` y
`docs/schema.md`.

## Compilar APK

```bash
npm run apk        # APK en EAS (perfil preview)
npm run apk-local  # APK compilado en local con el Android SDK / Android Studio
```

`apk-local` genera o sincroniza `android/` con `expo prebuild`, compila con el
Gradle wrapper y deja el APK en `dist/apk-local/`. Requiere JDK 17+ y Android
SDK; si usas Android Studio, el script detecta su JBR y el SDK por defecto.

Opciones: `--clean` (regenera `android/`), `--debug`, `--no-prebuild`,
`--ignore-long-paths`, `--version-code <n>` y `--abi arm64-v8a` (varias ABIs
separadas por comas).

En Windows, la arquitectura nueva de React Native necesita los *long paths*
activados: CMake/Ninja fallan por el límite de 260 caracteres
(`ninja: error: mkdir(...)`). Por eso el script se detiene al inicio si
`LongPathsEnabled` está desactivado; usa `--ignore-long-paths` para intentarlo
igualmente. Solución: habilita `LongPathsEnabled` (PowerShell como
administrador), reinicia e instala CMake 3.31.6 o superior desde Android Studio;
el script detecta el CMake moderno y lo usa automáticamente. Ver
[la guía de Expo](https://docs.expo.dev/troubleshooting/windows-long-paths).
