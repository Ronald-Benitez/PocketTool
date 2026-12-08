# Fase 26 — Estética limpia y correcciones

**Relacionado:** [Anterior: Fase 25.1](fase-25-1-grupo-global.md) · [Siguiente: Fase 27](fase-27-bolsas.md) · [Índice](README.md) · [Estado](../phases.md) · [Paridad](../design/parity-checklist.md)

**Resumen:** fase de cierre entre el diseño y la app: eliminó el glass, adoptó superficies sólidas y resolvió los hallazgos FF-01 a FF-20 de uso, i18n, fechas, respaldos y errores de base de datos detectados en la Fase 25, más los pendientes heredados. La parte 2 registra cómo se retomó la fase y qué se validó en el emulador.
**Estado:** ✅ Finalizada · **Inicio:** 2026-12-03 · **Fecha:** 2026-12-04.
**Leer solo si:** necesitas el detalle de la limpieza visual, los hallazgos FF-01 a FF-20, las decisiones de implementación o la verificación en emulador.
**Secciones:** Parte 1 — Plan (Estado · Decisión · Alcance · Correcciones · Hallazgos · Pendientes heredados · Orden · Datos · Diseño · Pruebas · Criterios · Riesgos · No objetivos · Resultado) · Parte 2 — Continuación (Estado · Decisiones · Ya hecho · Orden · Archivos clave · Comandos · Verificación · Límites).

## Parte 1 — Plan

### Estado

La Fase 25 se cerró el 2026-12-03 con el espejo de Penpot en superficies
sólidas, pero la app todavía conserva `Surface variant='glass'` y varios
defectos de uso. Esta fase convierte esa paridad visual en código y cierra los
hallazgos pendientes.

El hallazgo **FF-18** ya quedó corregido como preparación: `mapDatabaseError` lee
el `cause` del ORM y `SettlementForm` muestra el código real.

### Decisión

- **Eliminar el glass de la app.** No se mantiene como variante opcional: el
  sistema visual usa superficies sólidas, borde de 1 px y tokens semánticos.
- **Estética limpia:** un hero como máximo, 2–5 secciones, dos niveles de
  superficie y sin sombras duras ni translucidos.
- **Sin cambios de producto:** se corrigen textos, formatos, errores y layout;
  no se agregan campos, cuentas ni flujos nuevos.
- **Penpot sigue siendo espejo:** el diseño ya es sólido; si un tablero discrepa,
  se actualiza el tablero, no se reintroduce glass.

### Alcance

1. **Sistema visual limpio (FF-12).**
   - `SectionCard` deja de usar `glass` por defecto.
   - Sustituir `variant='glass'` en Registros, tabla de registros y galería.
   - Retirar `glass` de `Surface`, `shadows.glass` y `GLASS_ALPHA`, o dejarlo
     como alias deprecado sin uso; la decisión final se toma al implementar.
   - Actualizar `visual-identity.md`, `architecture/ui.md`, `src/ui/AGENTS.md`,
     pruebas de `Surface` y cualquier captura de paridad.
2. **Personas (FF-13, FF-18, FF-19).**
   - Mantener el mapeo de errores de base de datos y el límite de notas.
   - Reorganizar “Movimientos / Registrar pago / Editar / Eliminar” para que no
     se desborden en 411 dp.
   - Separar compras y pagos en la tarjeta y mostrar la reconciliación del saldo.
   - Verificar dos compras con pagadores distintos: $100 del usuario al 50 % y
     $50 de la otra persona al 50 % deben dejar $25 a favor, no $0.
   - Reproducir el caso con un pago de $50: si existe un “Pago”, el saldo $0 es
     correcto; la UI debe hacerlo evidente.
3. **i18n y formatos (FF-01, FF-02, FF-03, FF-04, FF-17).**
   - Placeholder traducido en `SelectField`.
   - Títulos de crear/editar registro sin “item” hardcodeado.
   - Fechas con el idioma de la app, no el locale del dispositivo.
   - Unidades inválidas normalizadas.
   - Plurales de artículos y marcados.
4. **Respaldos (FF-05, FF-06).**
   - Guardar el `.sql` en el dispositivo, no solo compartir.
   - Botón para reiniciar la app tras importar.
   - Reparar el orden del ahorro inicial al importar un respaldo antiguo.
5. **Pulido de pantallas (FF-07 a FF-11, FF-14 a FF-16).**
   - Título de financiamientos, fechas de Registros, chip de crédito.
   - Etiquetas visibles en Respaldo, límites del seed, resumen de crédito,
     “sin límite” en Créditos y `kind` desconocido en Ahorros.
6. **Pendientes heredados del borrador futuro** (ver
   [Pendientes heredados](#pendientes-heredados)).
   - Botón manual de refresco solo si el foco no cubre un flujo real.
   - Revisar `GroupSelector` al borrar el último grupo.
   - Reparación de `SavingsHistory` al restaurar respaldos previos.
7. **Campos de dinero y foco en modales (FF-20).**
   - Mostrar vacío con placeholder `0.00` cuando el monto es cero.
   - Seleccionar todo al enfocar un monto existente para reemplazarlo.
   - Formatear a dos decimales al salir; si queda vacío, mantener el placeholder.
   - Reajustar el scroll del `Modal` cuando `keyboardDidShow` para que el input
     no quede detrás del teclado.

### Correcciones

| ID | Prioridad | Resultado esperado |
| --- | --- | --- |
| FF-12 | P1 | Cero glass en la app; superficies sólidas y paridad con Penpot. |
| FF-18 | P1 | Error de pago con código traducido, nunca “No se pudo completar”. |
| FF-19 | P1 | Compras y pagos separados; saldo reconciliado con dos pagadores. |
| FF-01 | P1 | Selectores sin “Select an option” en español. |
| FF-02 | P1 | Modales con títulos traducidos, sin “Crear item”. |
| FF-03 | P1 | Fechas formateadas con el idioma de la app. |
| FF-04 | P1 | Unidades inválidas no muestran claves crudas. |
| FF-17 | P3 | Plurales correctos en listas de compras. |
| FF-13 | P3 | Acciones de Personas alineadas en una o dos filas. |
| FF-05/06 | P2 | Respaldo guardable y reinicio tras importar. |
| FF-07/08/09/10/11 | P2/P3 | Ajustes de títulos, fechas, chips, etiquetas y seed. |
| FF-14/15/16 | P2 | Resumen de crédito, límite cero y `kind` desconocido. |
| FF-20 | P2 | Montos sin ceros obligatorios y modales que mantienen el input visible con el teclado. |

### Hallazgos

Se detectaron al recorrer la app en el emulador (`Medium_Phone_API_37.0`,
español, claro y oscuro) durante el rediseño por bloques de la Fase 25: Inicio,
Registros, Compromisos, Personas, Ahorros, Compras, Presupuestos, Vehículo,
Cierre, Créditos y Ajustes. Los datos de ejemplo se cargaron con un respaldo SQL
generado desde el esquema real.

| ID | Área | Hallazgo | Corrección propuesta | Prioridad |
| --- | --- | --- | --- | --- |
| FF-01 | i18n | Los selectores muestran “Select an option” en español (Categoría de registro, Unidad de compra, etc.). | Placeholder por defecto traducido en `SelectField`, con clave en `common` y prueba de idioma. | P1 |
| FF-02 | i18n | Los modales de registro usan “Crear item” y “Editar item”, títulos híbridos y hardcodeados. | Claves `records.createTitle` / `records.editTitle` y uso de `t()`. | P1 |
| FF-03 | i18n/fechas | “Últimos movimientos” muestra `11/29/2026` con la app en español porque usa el locale del dispositivo. | Formatear fechas con el idioma de la app (`useLanguage` + `Intl`), no con el locale del sistema. | P1 |
| FF-04 | Compras | Una unidad inválida o importada (`u`) muestra la clave cruda `shopping.item.units.u`. | Normalizar unidades al leer/importar y caer al valor crudo si no hay traducción. Agregar migración de datos. | P1 |
| FF-05 | Respaldo | Exportar solo abre el menú de compartir (Drive, Gmail, Quick Share); no permite guardar el `.sql` en el dispositivo. El respaldo previo a importar queda en caché. | Acción “Guardar en el dispositivo” con `StorageAccessFramework`/picker y acción “Restaurar respaldo previo”. | P2 |
| FF-06 | Respaldo | Tras importar, el aviso pide reiniciar la app pero no ofrece hacerlo. | Botón “Reiniciar ahora” o recarga automática de stores y navegación. | P2 |
| FF-07 | Financiamientos | El título se parte como “Financiamiento / s” porque compite con el icono de información y el enlace. | Mover el enlace debajo del título o usar título 18 y enlace 14 con ancho flexible. | P2 |
| FF-08 | Registros | La columna de fecha se trunca (“Domin…”, “Novie…”) y deja de ser legible. | Ancho mínimo para día/mes o formato corto numérico localizado. | P2 |
| FF-09 | Registros | El chip “Lista de pagos a crédito pendientes” se corta en el borde de la pantalla. | Confirmar si el scroll horizontal es intencional; si sí, añadir pista visual; si no, acortar la etiqueta. | P3 |
| FF-10 | Ajustes | Importar y exportar son dos iconos sin etiqueta visible en “Respaldo”. | Añadir texto “Exportar”/“Importar” o un `IconButton` con label visible. | P3 |
| FF-11 | Datos semilla | Visa y MasterCard no tienen límite; Créditos muestra “Crédito disponible $0” y utilización 0 % aunque haya consumo. | Añadir límites de ejemplo al seed de métodos de crédito. | P3 |
| FF-12 | UI | La app conserva `Surface variant='glass'` en dashboards y secciones; la Fase 25 define superficies sólidas. | Migrar la app al sistema sólido del rediseño. | P2 |
| FF-13 | Personas | Las acciones de la tarjeta (“Movimientos”, “Registrar pago”, “Editar”, “Eliminar”) se desalinean: “Eliminar” cae a otra fila en 411 dp. | Reorganizar en dos filas equilibradas o usar un menú de acciones. | P3 |
| FF-14 | Resumen | “Credit expenses” aparece en $0 aunque existe una compra a crédito de $450; el resto de tipos sí suma. | Confirmar si el efecto `=` debe excluirse del resumen o si falta incluir el saldo pendiente de crédito. | P2 |
| FF-15 | Créditos | Con límite 0 y consumo de $1450, “Crédito disponible” y “Utilización” muestran $0 y 0 %. | Mostrar “Sin límite” o “N/A” cuando no hay límite, y evitar la división por cero. | P2 |
| FF-16 | Ahorros | Un `kind` de movimiento desconocido (`contribution`) muestra la clave cruda `savings.movement.kinds.c…`. | Validar el `kind` al leer/importar y mostrar un fallback legible. | P2 |
| FF-17 | Compras | Con un solo artículo, la lista muestra “1 artículos” y “0 de 1 marcados”; el plural es fijo. | Pluralizar `shopping.list.itemsOne`/`itemsOther` y `checkedOne`/`checkedOther` por cantidad y agregar pruebas de idioma. | P3 |
| FF-18 | Personas | Al registrar un pago aparece “No se pudo completar la acción”, incluso cuando el error real es de base de datos o de validación. | `mapDatabaseError` lee el `cause` del ORM y `SettlementForm` traduce `dbErrors.*`; notas limitadas a 240 y cubierto con prueba. Corregido al preparar la Fase 26. | P1 |
| FF-19 | Personas | Con dos compras de pagadores distintos, la tarjeta suma compras y pagos bajo “Pagado por…” y el saldo puede parecer incorrecto; hace falta distinguir ambos conceptos y reconciliar el detalle. | Separar compras y pagos en la tarjeta, mostrar el cálculo del saldo y verificar el caso $100 del usuario + $50 de la otra persona con y sin pagos. | P1 |
| FF-20 | UI/inputs | Los campos de dinero muestran `0.00` y el foco no selecciona; escribir antes del primer cero produce `10.00`. En modales el input queda detrás del teclado hasta que el usuario escribe. | Cero como vacío con placeholder `0.00`, seleccionar todo al enfocar un monto existente, formatear al salir y reajustar el scroll al aparecer el teclado. | P2 |

Prioridad: **P1** textos incorrectos o claves sin traducir visibles; **P2**
fricción de uso, pérdida de legibilidad o tareas incompletas; **P3** pulido
visual o datos de ejemplo. Todo hallazgo nuevo detectado al recorrer la app se
registra aquí con ID correlativo y evidencia antes de cerrar el bloque.

### Pendientes heredados

Del borrador de pendientes futuros, absorbido al iniciar la Fase 26:

- **Refresco manual de Resúmenes:** evaluar un botón solo si el refresco por foco
  no cubre un flujo real; hoy está implementado en Inicio, Registros, Resúmenes y
  Personas.
- **`GroupSelector` al borrar el último grupo:** revisar el comportamiento si
  aparece otro flujo que no pase por la limpieza actual.
- **Ahorros con respaldos anteriores:** si se importa un respaldo creado antes de
  las migraciones de movimientos, el `initial` puede quedar después de los
  movimientos y deformar el gráfico. La importación debe reparar o reordenar
  `SavingsHistory` tras restaurar, sin confiar solo en las migraciones que ya
  corrió esa base.
- **Presupuestos:** cerrado en la Fase 20
  ([`fase-20-presupuestos-saldo.md`](fase-20-presupuestos-saldo.md)); sin pendientes.

### Orden

1. **Hito 0 — Error de Personas:** FF-18 ya corregido; agregar prueba y validar
   con un pago real en el emulador.
2. **Hito 1 — Glass fuera:** sistema visual, SectionCard, Registros, galería,
   pruebas y documentación.
3. **Hito 2 — i18n y formatos:** FF-01, FF-02, FF-03, FF-04 y FF-17.
4. **Hito 3 — Respaldos:** FF-05, FF-06 y reparación de ahorros al importar.
5. **Hito 4 — Pulido:** FF-07 a FF-11 y FF-13 a FF-16.
6. **Hito 5 — Cierre:** APK, capturas claro/oscuro, ayuda, Penpot y fase.

### Datos

- No se agregan campos ni tablas.
- Si FF-04 o FF-16 requieren normalizar datos, se hace con migración y prueba
  `test:db`; nunca con valores inventados en la UI.
- Los importes siguen en centavos y las fechas en Unix ms.

### Diseño

- El espejo de Penpot ya usa superficies sólidas; no se crean tableros nuevos.
- Cada pantalla tocada actualiza `board-inventory.md` si cambia su estructura.
- La paridad se valida con `parity-checklist.md` y capturas en `Bright`/`Dark`.

### Pruebas

- Unitarias: `mapDatabaseError` con causa anidada, plurales, fechas, unidades y
  `Surface` sin glass.
- `test:db` para cualquier migración de normalización.
- Manual: pago de Personas, respaldo/importación, Registros, Compras, Créditos y
  Ahorros en claro y oscuro.
- `npm run typecheck`, `npm test`, `npm run test:db`, `npm run lint`,
  `npm run docs:audit` y APK local instalado.

### Criterios

1. `rg "variant='glass'|shadows\\.glass"` no encuentra usos en `app/` ni `src/`.
2. Un fallo de pago muestra `dbErrors.<code>` y el detalle en `__DEV__`.
3. No quedan “Select an option”, “Crear item” ni fechas con locale incorrecto.
4. Respaldos se pueden guardar y la app ofrece reiniciar tras importar.
5. Los FF P1 y P2 están resueltos o diferidos con justificación escrita.
6. Los montos no obligan a borrar `0.00` y el input enfocado queda visible con
   el teclado abierto.
7. `docs:audit` en verde y la ayuda actualizada si cambió un flujo visible.

### Riesgos

- **Regresión visual:** el glass está en `SectionCard`; cambiar el default afecta
  muchas pantallas. Revisar Inicio, Registros, Resúmenes y Ajustes primero.
- **Tokens:** retirar `glass` puede romper pruebas o galería; hacerlo en un solo
  cambio con `rg` y typecheck.
- **Fechas:** usar `useLanguage` y `Intl`, no el locale del sistema.
- **Respaldo:** no confiar en migraciones ya ejecutadas; reparar al importar.
- **Alcance:** si un hallazgo exige un campo nuevo, abrir decisión y fase aparte.

### No objetivos

- Nuevas funciones, módulos o cambios de navegación.
- Rediseñar la identidad visual más allá de eliminar glass y unificar superficies.
- Cambiar la lógica de negocio de presupuestos, créditos o compras.

### Resultado

- **Glass fuera:** `Surface`, `SectionCard`, Registros, tabla y galería usan
  superficies sólidas; `visual-identity.md`, `ui.md` y `src/ui/AGENTS.md`
  actualizados con prueba de `Surface`.
- **i18n, fechas y unidades:** FF-01, FF-02, FF-03, FF-04, FF-10 y FF-17
  resueltos; migración `0030` normaliza unidades de Compras.
- **Respaldos y ahorros:** FF-05 y FF-06 con guardar/restaurar/reiniciar; la
  importación reconcilia `user_version`, reconstruye FKs `__legacy_*` y ordena el
  saldo inicial de Ahorros.
- **Pulido y Personas:** FF-07 a FF-09, FF-11, FF-13, FF-15, FF-16 y FF-19
  resueltos; FF-14 documentado como comportamiento por diseño; FF-18 y FF-20
  validados en el emulador.
- **Commits principales:** `4e0426d`, `4eca98b`, `a04ce30`, `f7e2e41`,
  `6572c4f`, `cc286b8`, `86619a1`.
- **Verificación:** typecheck, `test:db`, 63 suites / 410 pruebas, lint 0
  errores, `docs:audit`, export Android y APK local `4.0.7`. Doctor 19/20 por
  desalineación de parches de Expo publicados después de la validación.


---

## Parte 2 — Continuación

### Estado

- **Fase 26 finalizada el 2026-12-04.** La Fase 25 quedó cerrada y archivada.
- Plan: [Parte 1](#parte-1-plan).
- Rama de trabajo: `docs/penpot-linux-plan`. `dev` queda para el merge manual.
- El emulador se levantó para validar FF-18 y FF-20; `npm run design:env` lo
  levanta si hace falta.

### Decisiones

- **Eliminar el glass de la app.** El espejo Penpot ya es sólido.
- `SectionCard` deja de usar `glass` por defecto; sustituir usos explícitos en
  Registros, tabla de registros y galería.
- No se agregan campos, cuentas ni flujos de producto.
- La comprobación visual con emulador es **opcional** en el cierre de fase.

### Ya hecho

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

### Orden

1. **Glass fuera:** `SectionCard`, Registros, tabla y galería; actualizar
   `visual-identity.md`, `ui.md`, `src/ui/AGENTS.md` y prueba de `Surface`.
2. **Personas:** FF-19 (compras vs pagos), FF-13 (acciones) y validar FF-18.
3. **i18n y formatos:** FF-01, FF-02, FF-03, FF-04 y FF-17.
4. **Respaldos:** FF-05, FF-06 y reparación de `SavingsHistory` al importar.
5. **Pulido:** FF-07 a FF-11 y FF-14 a FF-16.
6. **Cierre:** APK, documentación, ayuda y verificación de cierre.

### Archivos clave

- `src/ui/primitives/Surface.tsx`
- `src/ui/data-display/SectionCard.tsx`
- `src/ui/theme/tokens.ts`
- `app/(financials)/RecordsScreen.tsx`
- `src/components/records/records-table.tsx`
- `app/gallery.tsx`
- `src/db/errors.ts`
- `src/components/people/SettlementForm.tsx`
- `src/domain/shared/statement.ts`
- `docs/legacy/fase-26-estetica.md`
- `docs/architecture/visual-identity.md`

### Comandos

```bash
npm run typecheck
npm test -- --runInBand
npm run test:db
npm run docs:audit
npm run design:env -- --check
npm run design:env -- --build   # solo si toca APK
```

### Verificación (2026-12-04)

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

### Límites

- No tocar reglas de negocio ni presupuestos, créditos o compras salvo el
  hallazgo explícito.
- No reintroducir glass en Penpot.
- No cerrar Fase 26 sin confirmación.
- Si un hallazgo pide un campo nuevo, detenerse y abrir decisión.

