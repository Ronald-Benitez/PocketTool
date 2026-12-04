---
description: Audita la paridad app ↔ Penpot y actualiza el inventario
---

Pantalla o bloque: $ARGUMENTS

1. Carga `pockettool-design` y lee `docs/design/`.
2. Localiza los tableros en `board-inventory.md` y captura la app en claro y
   oscuro.
3. Exporta los tableros y compara estructura, tokens, textos, componentes,
   estados, truncamientos e interacciones.
4. Corrige Penpot si el diseño está desactualizado; si el defecto es de la app,
   regístralo en la sección Hallazgos del plan de la fase vigente y no lo
   corrijas aquí.
5. Recorre los flows en modo visualización y anota enlaces muertos o flows
   extra.
6. Actualiza `docs/design/board-inventory.md` y
   `docs/design/parity-checklist.md`.
7. Ejecuta `npm run docs:audit` y reporta diferencias, deuda y siguiente bloque.

No cambies código de la app en este comando.
