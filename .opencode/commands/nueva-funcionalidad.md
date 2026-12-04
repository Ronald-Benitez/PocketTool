---
description: Planifica, diseña en Penpot y construye con paridad de diseño
---

Funcionalidad: $ARGUMENTS

Actúa como orquestador. Trabaja en este orden y no mezcles roles.

## 1. Planner

- Carga las skills que apliquen; empieza por `pockettool-docs`.
- Crea o actualiza `docs/plans/fase-XX-...` con decisión, alcance, datos,
  interacciones, ayuda, pruebas y criterios.
- Actualiza `docs/phases.md` solo al iniciar o cerrar la fase.
- No escribas código. Pide aprobación del plan.

## 2. Designer

- Carga `pockettool-design` y lee `docs/design/`.
- Crea/actualiza el bloque en `Bright` y `Dark`: tableros, tabs, estados,
  overlays, tokens, datos de ejemplo e interacciones.
- Conecta drawer, tabs, “Ver todo”, modales y flows; aplica el hotfix de grupo
  global si la pantalla crea o edita registros.
- Actualiza `docs/design/board-inventory.md` y el plan. No toques la app.
- Pide aprobación del diseño.

## 3. Builder

- Solo con plan y diseño aprobados.
- Implementa la app para que quede igual al diseño; usa `pockettool-ui`,
  `pockettool-db`, `pockettool-domain`, `pockettool-records` y
  `pockettool-help` según corresponda.
- Mantén el plan y la fase; agrega pruebas, ayuda y documentación.
- Si el diseño exige un campo o regla nueva, detente y abre una decisión.

## 4. Verifier

- Ejecuta typecheck, `test:db`, Jest, lint, doctor y `docs:audit`.
- Compila/instala el APK y compara pantallas con Penpot.
- Actualiza `board-inventory`, checklist de paridad, ayuda y plan.
- Al cerrar, archiva el plan y actualiza `docs/phases.md`.

## Reglas

- Usa subagentes `general` para Designer y Builder si están disponibles; si no,
  ejecuta los roles secuencialmente en esta sesión.
- No avances de rol sin aprobación.
- Penpot es espejo; el código es la fuente de verdad.
- Todo cambio visible actualiza la ayuda en el mismo cambio.
