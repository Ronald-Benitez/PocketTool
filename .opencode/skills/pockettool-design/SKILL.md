---
name: pockettool-design
description: Mantiene el espejo de diseño en Penpot, audita paridad con la app y prepara propuestas visuales antes de que el builder implemente. Úsala para bloques de diseño, cambios visibles, tokens/componentes, flows o mantenimiento de docs/design.
---

# PocketTool Design

## Modo plan

1. Lee `docs/design/AGENTS.md`, `overview.md` e `board-inventory.md`; busca el
   bloque y las pantallas afectadas.
2. Recorre la app en emulador (claro/oscuro) y lee la pantalla, tabs, modales y
   textos reales.
3. Define tableros nuevos, nombres, estados, datos de ejemplo y si toca tokens o
   componentes del kit.
4. Enumera interacciones/flows y qué enlaces quedarán pendientes.
5. Entrega el plan y espera aprobación; no edites Penpot ni código.

## Modo build

1. Verifica Docker/Penpot/MCP y que el archivo `Pockettool` esté abierto en el
   plugin. Comprueba `adb devices`: si hay un teléfono conectado, úsalo antes
   de levantar el emulador.
2. Ejecuta la API **solo** con `tools.penpot.execute_code({ code })`; si usas
   `penpot` suelto en Code Mode verás `undefined` y no es un plugin caído.
3. Trabaja en `Bright` y `Dark`; usa la página `Propuestas` solo para propuestas.
4. Construye el tablero con tokens, textos reales y el kit de `src/ui`; respeta
   la convención `NN · Sección`, `NNb · Tab`, `NNc · Modal`, `NNd · Estado`.
5. Conecta drawer, tabs, botones, overlays y cierres; deja un flow por página.
6. Exporta PNG y compara con la captura; corrige jerarquía, espaciado, color y
   truncamientos.
7. Actualiza `docs/design/board-inventory.md`, el plan de la fase vigente y la
   ayuda si cambió algo visible.
8. Registra defectos de app en la sección Hallazgos del plan de la fase vigente;
   no los corrijas desde el diseño.
9. Ejecuta `npm run docs:audit` y recorre el flow en visualización.
10. Al cerrar fase o antes de un cambio grande, exporta el `.penpot` a
    `docs/design/penpot/` y valídalo con `unzip -t`; ver `penpot-backup.md`.

## Paridad y builder

- El diseño aprobado es la referencia del builder; el código sigue siendo la
  fuente de verdad y el builder actualiza app, pruebas y ayuda.
- Verifica con `docs/design/parity-checklist.md` antes de autorizar la
  implementación.
- Un cambio visual debe actualizar diseño y app en la misma fase; si no, queda
  como deuda explícita.

## Reglas

- No inventes campos, cuentas ni datos; usa solo columnas existentes.
- No uses glass; superficies sólidas y tokens.
- La pill de grupo global vive en la cabecera; no dupliques selectores.
- `removeInteraction` solo actúa en la página activa; abre la página antes de
  limpiar y verifica aparte.
- Limpia interacciones heredadas al clonar y deja solo los flows de producto.

## Referencias

- `docs/design/AGENTS.md`
- `docs/design/overview.md`
- `docs/design/penpot-workflow.md`
- `docs/design/board-inventory.md`
- `docs/design/parity-checklist.md`
- `docs/design/penpot-backup.md`
- `docs/legacy/fase-25-diseno-penpot-plan.md`
