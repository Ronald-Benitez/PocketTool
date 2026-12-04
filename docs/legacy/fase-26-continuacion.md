# Fase 26 — Continuación

**Resumen:** estado mínimo, decisiones, archivos y orden de trabajo con los que se
implementó la estética limpia y las correcciones pendientes sin releer toda la
Fase 25.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-04 · **Fase:** 26
**Leer solo si:** necesitas reconstruir cómo se retomó la Fase 26 o qué se validó
en el emulador antes del cierre.
**Secciones:** Estado · Decisiones · Ya hecho · Orden · Archivos · Comandos ·
Verificación · Límites.

## Estado

- **Fase 26 finalizada el 2026-12-04.** La Fase 25 quedó cerrada y archivada.
- Plan: [`fase-26-estetica-limpia-y-correcciones-plan.md`](fase-26-estetica-limpia-y-correcciones-plan.md).
- Rama de trabajo: `docs/penpot-linux-plan`. `dev` queda para el merge manual.
- El emulador se levantó para validar FF-18 y FF-20; `npm run design:env` lo
  levanta si hace falta.

## Decisiones

- **Eliminar el glass de la app.** El espejo Penpot ya es sólido.
- `SectionCard` deja de usar `glass` por defecto; sustituir usos explícitos en
  Registros, tabla de registros y galería.
- No se agregan campos, cuentas ni flujos de producto.
- La comprobación visual con emulador es **opcional** en el cierre de fase.

## Ya hecho

- Plan de Fase 26 con FF-01 a FF-19 (sección Hallazgos) y los pendientes del
  borrador futuro (sección Pendientes heredados).
- **Hito 1:** glass fuera de `Surface`, `SectionCard`, Registros, tabla y
  galería; contrato visual y prueba de superficie actualizados.
- **Hito 2:** FF-01 (placeholder de `SelectField`), FF-02 (títulos de
  registro), FF-03 (`formatDate`/`useFormatDate` en toda fecha visible),
  FF-04 (unidades normalizadas + migración `0030`) y FF-17 (plurales de
  Compras) resueltos con pruebas.
- **Hito 3:** FF-05 (guardar en el dispositivo y restaurar respaldo previo),
  FF-06 (botón Reiniciar app) y reparación de `SavingsHistory` al importar;
  ayuda `backup` bilingüe y acciones con etiqueta visible (FF-10).
- **Hito 4:** FF-07 (cabecera de financiamientos), FF-08 (columna de fecha),
  FF-09 (scroll con indicador), FF-11 (límites del seed), FF-13 (acciones de
  Personas), FF-15 (sin límite en Créditos) y FF-16 (tipo de movimiento).
- **FF-19:** la tarjeta y el estado de cuenta separan compras de pagos y el
  saldo se reconcilia; la prueba de dos compras con pagadores distintos ya
  existe en `statement.test.ts`.
- **FF-14:** resuelto como aclaración de comportamiento. En Consumo/Total la
  compra a crédito suma; en Caja/Pagado el efecto `=` vale 0 por diseño y la
  tarjeta de Resumen lo explica con un tooltip.
- **Importación de respaldos:** `user_version` se reconcilia con la tabla
  `migrations`, se reconstruyen las FKs que apuntan a `__legacy_*` y se aplican
  las migraciones 0029/0030 aunque el destino ya estuviera en la versión actual.
- **Ahorros:** el saldo inicial queda primero en el historial; un ahorro sin
  participantes no muestra resumen compartido, selector de alcance ni serie
  compartida en el gráfico.
- **FF-20:** `MoneyField` muestra vacío con placeholder `0.00` para cero,
  selecciona el monto completo al enfocar un valor existente y formatea al
  salir. El `Modal` mide el input y el viewport para subirlo sobre el teclado.
- **FF-18:** `mapDatabaseError` lee el `cause` del ORM; `SettlementForm`
  traduce `dbErrors.*`, limita notas a 240 y tiene prueba. Validado en el
  emulador con `extras/backup.sql`: el pago se registra sin error.
- Snapshot `.penpot`, checksum y comando `npm run design:env`.

## Orden

1. **Glass fuera:** `SectionCard`, Registros, tabla y galería; actualizar
   `visual-identity.md`, `ui.md`, `src/ui/AGENTS.md` y prueba de `Surface`.
2. **Personas:** FF-19 (compras vs pagos), FF-13 (acciones) y validar FF-18.
3. **i18n y formatos:** FF-01, FF-02, FF-03, FF-04 y FF-17.
4. **Respaldos:** FF-05, FF-06 y reparación de `SavingsHistory` al importar.
5. **Pulido:** FF-07 a FF-11 y FF-14 a FF-16.
6. **Cierre:** APK, documentación, ayuda y verificación de cierre.

## Archivos clave

- `src/ui/primitives/Surface.tsx`
- `src/ui/data-display/SectionCard.tsx`
- `src/ui/theme/tokens.ts`
- `app/(financials)/RecordsScreen.tsx`
- `src/components/records/records-table.tsx`
- `app/gallery.tsx`
- `src/db/errors.ts`
- `src/components/people/SettlementForm.tsx`
- `src/domain/shared/statement.ts`
- `docs/legacy/fase-26-estetica-limpia-y-correcciones-plan.md`
- `docs/architecture/visual-identity.md`

## Comandos

```bash
npm run typecheck
npm test -- --runInBand
npm run test:db
npm run docs:audit
npm run design:env -- --check
npm run design:env -- --build   # solo si toca APK
```

## Verificación (2026-12-04)

- `npm run typecheck` OK.
- `npm run test:db` ALL TESTS PASSED, incluidas `0030`, la reconciliación de
  versión y la reparación de FKs `__legacy_*`.
- `npm test`: 62 suites y 406 pruebas.
- `npm run lint`: 0 errores.
- `npm run docs:audit`: presupuesto en verde.
- `npx expo export --platform android`: bundle generado.
- APK local `4.0.7` generado en `dist/apk-local/PocketTool-4.0.7.apk`
  (release con firma debug, solo para probar).
- `npm run design:env -- --check`: entorno listo.
- Emulador `Medium_Phone_API_37.0`: backup `extras/backup.sql` importado; el
  pago de Personas se registra, el saldo inicial de Multimoney queda primero y
  el ahorro no compartido no muestra elementos compartidos.
- Emulador: el monto cero se ve vacío con `0.00` de placeholder, el foco
  reemplaza `149.41` al escribir `1` y el input queda visible sobre el teclado.

## Límites

- No tocar reglas de negocio ni presupuestos, créditos o compras salvo el
  hallazgo explícito.
- No reintroducir glass en Penpot.
- No cerrar Fase 26 sin confirmación.
- Si un hallazgo pide un campo nuevo, detenerse y abrir decisión.
