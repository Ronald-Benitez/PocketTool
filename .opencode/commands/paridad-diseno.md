---
description: Audita la paridad app ↔ BoardLab y actualiza el ledger
---

Pantalla o bloque: $ARGUMENTS

1. Carga `pockettool-design` y lee `docs/design/AGENTS.md`,
   `design/boardlab/review/ledger.json` e inventario.
2. Localiza los tableros afectados en `design/boardlab/pages/main/` y observa la
   app real en el teléfono físico (claro y oscuro) con PocketDeploy/ADB. Si no
   hay teléfono, el emulador es fallback.
3. Captura la app (`pocketdeploy shot --serial <serial>` o
   `boardlab app-shot --serial <serial>`) y ejecuta
   `boardlab parity <boardId> --serial <serial> --theme light` y `dark`.
4. Revisa estructura, tokens, textos, componentes, estados, truncamientos,
   interacciones y `diff.png`/`report.json`. Ejecuta `boardlab audit <boardId>`.
5. Corrige el tablero en BoardLab si está desactualizado; si el defecto es de la
   app, regístralo en el plan de la fase vigente y no lo corrijas aquí.
   Si hay propuesta, usa `boardlab work start/focus/status/diff` y el panel
   **En desarrollo**/**Actual vs propuesto** para revisar.
6. Recorre interacciones en **Presentar** y anota destinos nulos o enlaces
   muertos (`boardlab validate` debe estar en verde).
7. Actualiza `design/boardlab/review/ledger.json` (divergencias `fixed` o
   `accepted` con motivo/evidencia), el inventario si cambió y el plan.
8. Ejecuta `npm run docs:audit` y reporta diferencias, deuda y siguiente bloque.

No cambies código de la app en este comando. No uses Penpot.
