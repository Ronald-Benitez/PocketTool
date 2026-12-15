# AGENTS.md — Diseño

Reglas locales del diseño activo en **BoardLab** (`design/boardlab/`) y su
verificación con la app y **PocketDeploy**. El código de la app es la fuente de
verdad; el diseño y el ledger lo reflejan. Penpot está retirado del flujo activo
y queda solo como archivo histórico.

## Cuándo leer

- Antes de crear o modificar un tablero, componente, tema o interacción.
- Al revisar una propuesta, auditar paridad, actualizar el ledger o cerrar fase.

## Orden de lectura

1. [`../../design/boardlab/review/ledger.json`](../../design/boardlab/review/ledger.json):
   estado de paridad y divergencias de los tableros.
2. [`../../design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md):
   inventario final de tableros, nodos e interacciones.
3. [`../../design/boardlab/components/README.md`](../../design/boardlab/components/README.md):
   kit de componentes y props.
4. Documentación de BoardLab (README y `docs/architecture/work.md`) en
   <https://github.com/Ronald-Benitez/BoardLab>.
5. [`overview.md`](overview.md), [`penpot-workflow.md`](penpot-workflow.md) y
   [`penpot-backup.md`](penpot-backup.md): **solo archivo histórico**.

## Flujo activo

- **Explorar:** `boardlab serve --port 8788` desde este repo; editor en
  `http://127.0.0.1:8788`. CLI/MCP: `boardlab validate`, `boards`, `export`.
- **Propuestas:** antes de editar, `boardlab work start --title ...`; marca foco
  con `boardlab work focus <board> [node]`; revisa con `work status`/`work diff`
  y el panel **En desarrollo** (marcas y modal **Actual vs propuesto**).
- **Diseñar:** edita JSON en `design/boardlab/pages/main/*.board.json` o usa
  editor/API/MCP; valida con `boardlab validate` y `boardlab audit`.
- **Paridad:** captura la app en el teléfono físico con
  `pocketdeploy shot` o `boardlab app-shot`; compara con
  `boardlab parity <boardId> --serial <serial>`; registra divergencias en
  `design/boardlab/review/ledger.json` (estados `fixed`/`accepted`).
- **Presentar/exportar:** botón **Presentar** o
  `boardlab export <boardId> --theme light --out ...`.
- **Cerrar:** actualiza ledger/inventario, `boardlab validate`, `boardlab audit`
  y `npm run docs:audit`; si hay cambios visibles, actualiza la ayuda.

## Reglas

- **Código primero:** si diseño y app discrepan, gana la app; los cambios de
  producto necesitan plan aprobado.
- **Temas:** un tablero existe una vez; claro/oscuro son temas de tokens, nunca
  tableros duplicados.
- **Tokens y componentes:** colores/fuentes/radios desde tokens; reutiliza el kit
  (`design/boardlab/components/`) antes de duplicar estilos.
- **Interacciones:** todo destino debe existir; `navigate`, `open-overlay`,
  `close-overlay`, `back`; sin duplicados ni enlaces muertos.
- **Grupo global:** pill en cabecera; no selectores de grupo dentro de la
  pantalla (salvo selector propio de Bolsas).
- **Sin glass:** superficies sólidas, borde 1 px y tokens semánticos.
- **Datos:** solo campos existentes; datos de ejemplo breves y representativos.
- **Sin Penpot:** no levantes Docker/Penpot/MCP ni edites `.penpot`; el snapshot
  versionado es respaldo histórico.
- **Dispositivo primero:** QA visual, capturas e instalación en teléfono físico
  con PocketDeploy/ADB; el emulador es solo fallback si no hay teléfono.
- **Entorno:** `npm run design:env` comprueba Node/ADB/Java/SDK, tools y
  proyecto; `--build` compila e instala el APK local; `--no-emulator` evita el
  fallback del emulador.

## Verificación

```bash
npm run docs:audit
boardlab validate
boardlab audit
pocketdeploy doctor --serial <serial>
```

## Referencias

- [`../../design/boardlab/components/README.md`](../../design/boardlab/components/README.md)
- [`../../design/boardlab/review/ledger.json`](../../design/boardlab/review/ledger.json)
- [`../../design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md)
- BoardLab: <https://github.com/Ronald-Benitez/BoardLab>
- PocketDeploy: <https://github.com/Ronald-Benitez/pocketdeploy>
- Skill `pockettool-design`, skill `pockettool-builds`.
