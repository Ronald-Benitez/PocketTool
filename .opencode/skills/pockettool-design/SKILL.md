---
name: pockettool-design
description: Mantiene el diseño activo de PocketTool en BoardLab (design/boardlab), prepara propuestas comparables actual vs propuesto y audita paridad con la app usando PocketDeploy/ADB. Úsala para cambios visibles, tableros, tokens, componentes, interacciones, ledger o inventario.
---

# PocketTool Design

## Modo plan

1. Lee `docs/design/AGENTS.md`, `design/boardlab/review/ledger.json` e
   `design/boardlab/review/inventory.md`; ubica el bloque y las pantallas.
2. Observa la app real en el **teléfono físico** conectado (`pocketdeploy
   devices` / `adb devices`) en claro y oscuro, con datos representativos. Si no
   hay teléfono, usa el emulador solo como fallback.
3. Define tableros nuevos o cambios: ids existentes, estados, datos de ejemplo,
   tokens, componentes del kit e interacciones.
4. Escribe el plan: tableros afectados, cambios de copy/UI, interacciones,
   pruebas de paridad y ayuda visible.
5. Entrega el plan y espera aprobación; no edites tableros ni código todavía.

## Modo build

1. Verifica las herramientas: `boardlab validate` y `boardlab work status`.
   BoardLab se descarga de <https://github.com/Ronald-Benitez/BoardLab>;
   PocketDeploy de <https://github.com/Ronald-Benitez/pocketdeploy>.
2. Abre una propuesta revisable antes de editar:
   `boardlab work start --title "..." --note "..."` y marca el foco con
   `boardlab work focus <boardId> [nodeId]`.
3. Edita el workspace `design/boardlab/` por JSON/CLI/API/MCP o con
   `boardlab serve --port 8788` (editor visual). Un tablero existe una vez:
   claro/oscuro son temas de tokens (`themes/*.json`), no tableros duplicados.
4. Reutiliza tokens y el kit `design/boardlab/components/` (botones, campo,
   card, badge, list.row) con props/overrides; evita estilos duplicados.
5. Conecta interacciones con destinos existentes: `navigate`,
   `open-overlay`, `close-overlay`, `back`; sin duplicados. Actualiza drawer,
   tabs, formularios, modales y cierres cuando aplique.
6. Valida con `boardlab validate` y `boardlab audit <boardId>`; corrige
   ocultos/fuera de tablero/superposiciones reales o justifica el aceptado.
7. Compara con la app: captura en teléfono físico con `pocketdeploy shot
   --serial <serial>` o `boardlab app-shot --serial <serial>` y ejecuta
   `boardlab parity <boardId> --serial <serial> --theme light` (y `dark`).
   Revisa `report.json`/`diff.png` y corrige o documenta.
8. Actualiza `design/boardlab/review/ledger.json` (divergencias `fixed` o
   `accepted` con motivo/evidencia) y `boardlab inventory --out
   design/boardlab/review/inventory.md` si cambió el inventario.
9. El builder implementa el cambio en la app con plan aprobado; el código es la
   fuente de verdad y actualiza pruebas/ayuda en el mismo cambio.
10. Si hay propuesta en curso, revisa `boardlab work status` / `work diff` y el
    panel **En desarrollo** / modal **Actual vs propuesto** antes de cerrar.
    `boardlab work stop` al terminar.
11. Ejecuta `npm run docs:audit` y reporta tableros, auditoría, paridad y
    pendientes.

## Reglas

- No uses Penpot ni Docker/Penpot/MCP; el snapshot histórico no es dependencia.
- No inventes campos, cuentas ni estados; el código y la app mandan.
- Superficies sólidas, sin glass; pill de grupo en cabecera.
- Un cambio visual aprobado se implementa en la app; si no, queda deuda en el
  plan/ledger.

## Referencias

- `docs/design/AGENTS.md`
- `design/boardlab/review/ledger.json`
- `design/boardlab/review/inventory.md`
- `design/boardlab/components/README.md`
- BoardLab: <https://github.com/Ronald-Benitez/BoardLab>
