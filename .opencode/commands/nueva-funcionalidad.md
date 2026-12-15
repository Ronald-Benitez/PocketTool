---
description: Planifica, diseña en BoardLab y construye con PocketDeploy y paridad
---

Funcionalidad: $ARGUMENTS

Orquesta por roles con aprobación entre fases.

## 1. Planner

- Carga `pockettool-docs` y skills aplicables.
- Crea/actualiza `docs/plans/fase-XX-...` (alcance, datos, interacciones,
  ayuda, pruebas, criterios); `docs/phases.md` solo al iniciar/cerrar. Sin código.

## 2. Designer (BoardLab)

- Carga `pockettool-design` y lee `docs/design/AGENTS.md` y `design/boardlab/`.
- Observa la app en teléfono físico (PocketDeploy/ADB), claro y oscuro;
  emulador solo fallback.
- Usa `boardlab work start --title ...` y `boardlab work focus <board> [node]`.
- Edita `design/boardlab/pages` (editor/CLI/API/MCP): un tablero por vista,
  temas light/dark, tokens y kit `design/boardlab/components/`.
- Conecta interacciones (`navigate`, `open-overlay`, `close-overlay`, `back`),
  valida con `boardlab validate`/`audit` y actualiza ledger e inventario. No
  toques la app.

## 3. Builder

- Solo con plan y diseño aprobados.
- Implementa la app igual al diseño con `pockettool-ui`, `pockettool-db`,
  `pockettool-domain`, `pockettool-records` y `pockettool-help`.
- Agrega pruebas, ayuda y docs; si falta un campo/regla, detente.

## 4. Verifier

- Ejecuta typecheck, `test:db`, Jest, lint, doctor y `docs:audit`.
- Publica con PocketDeploy (`npm run apk-local`, `pocketdeploy add`), instala
  en teléfono físico (`pocketdeploy install --latest --serial <serial>`,
  `--dry-run` antes) y captura con `pocketdeploy shot`.
- Compara con BoardLab (`boardlab parity <boardId> --serial <serial>`,
  `boardlab app-shot`) y actualiza ledger/paridad. Si falla la instalación:
  `pocketdeploy doctor` (sin root).
- Archiva plan, actualiza `docs/phases.md` y cierra con `/cerrar-fase`.

## Reglas

- Usa subagentes `general` si existen; si no, secuencial.
- BoardLab refleja; el código de la app es la fuente de verdad.
- Penpot retirado (histórico); emulador solo fallback.
- Todo cambio visible actualiza la ayuda.
