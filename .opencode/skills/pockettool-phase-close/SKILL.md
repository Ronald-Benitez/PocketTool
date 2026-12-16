---
name: pockettool-phase-close
description: Cierra la fase activa de PocketTool. Detecta la fase en docs/phases.md, verifica pruebas y QA, actualiza estado, archiva el plan en docs/legacy y ejecuta la verificación completa. Úsala desde /cerrar-fase.
---

# PocketTool Phase Close

## Detectar la fase activa

1. Lee `docs/phases.md` y busca `^## Fase activa`.
2. Si dice `No hay fase activa`, detente y pide al usuario que indique o cree
   una; no inventes una fase.
3. Si hay una, usa su número, nombre, fecha de inicio y plan.

## Antes de cerrar

1. Revisa el plan y sus criterios de aceptación.
2. Confirma que la implementación está completa y sin pendientes críticos.
3. Revisa que la ayuda (`pockettool-help`) esté actualizada si hubo cambios
   visibles.
4. Si faltan pruebas o QA, lista los pendientes y **no** marques la fase como
   finalizada.

## Verificación

Ejecuta y registra el resultado:

```bash
npm run typecheck
npm run test:db
npm test
npm run lint
npm run doctor
npm run docs:audit
```

Ejecuta `npx expo export --platform android` cuando la fase toque código de
producto o Expo. No bloquees por web. Si la fase toca diseño, ejecuta también
`boardlab validate` y `boardlab audit`; si toca builds/dispositivo,
`pocketdeploy doctor --serial <serial>` si hay teléfono conectado.

## Comprobación visual

Usa primero el **teléfono físico** conectado con PocketDeploy/ADB
(`pocketdeploy devices`, `npm run apk-local`, `pocketdeploy add`,
`pocketdeploy install --latest --serial <serial>`, `pocketdeploy shot`). El
emulador es **solo fallback** si no hay teléfono disponible; no bloquees el
cierre por no usarlo.

- Si la fase toca UI: captura las pantallas afectadas en claro y oscuro desde
  el teléfono y compáralas con BoardLab (`boardlab parity <boardId> --serial
  <serial>` o `boardlab app-shot`).
- Revisa navegación, textos, truncamientos, estados vacíos y errores visibles.
- Guarda capturas fuera del repositorio y anota qué se revisó.
- Si no hay ningún dispositivo, apóyate en typecheck, pruebas y revisión de
  código; deja constancia de que la comprobación visual se omitió.
- Un defecto visual se registra en el plan/ledger o se corrige antes de cerrar.

## Actualizar documentación

1. `docs/phases.md`: mueve la fase de “Fase activa” a la tabla de estado, marca
   `✅ Finalizada` con fecha, deja 3–5 bullets de resultado/enlaces, agrega
   commits y verificaciones, y deja “Fase activa” en `No hay fase activa`.
2. `docs/README.md`: actualiza estado e índice si hay documentos nuevos.
3. `AGENTS.md`: actualiza solo una regla si cambió el flujo.
4. Archiva el plan en `docs/legacy/fase-NN-<tema>.md` (dos dígitos) con
   `**Resumen:**`, `**Estado:**`, `**Fecha:**`, `**Leer solo si:**`,
   `## Secciones` con líneas y detalle de implementación.
5. `docs/legacy/README.md`: agrega la línea al índice.
6. Actualiza `docs/architecture/` o `docs/database.md` si cambió la arquitectura
   o el esquema; si cambió el diseño, ledger/inventario de BoardLab.
7. Elimina duplicados del plan anterior.

## Cierre

- Pide confirmación antes de marcar la fase como finalizada.
- Reporta: fase cerrada, verificaciones, documentos tocados, commits y
  pendientes.
- No cierres con errores de typecheck, tests, `test:db`, lint, doctor o
  presupuesto documental.

## Referencias

- `docs/phases.md`
- `docs/README.md`
- `docs/legacy/README.md`
- skill `pockettool-docs`
