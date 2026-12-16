# Fixes — Grupo global, registros y ahorros

**Relacionado:** [Anterior: Fase 25](fase-25-penpot.md) · [Siguiente: Fase 26](fase-26-estetica.md) · [Índice](README.md) · [Estado](../phases.md)

**Cuándo leer:** al implementar el selector de grupo global, unificar el grupo
de los registros o corregir el orden del movimiento inicial de ahorros.
**Resumen:** el grupo activo pasa a ser global y visible en todas las pantallas;
los registros se guardan en ese grupo sin validar fechas; Compras deja de pedir
grupo; editar un registro permite moverlo de grupo; una migración reordena el
movimiento inicial de ahorros.
**Secciones:** Problemas · Decisiones · Grupo global · Registros · Compras ·
Ahorros · Datos y migración · Diseño Penpot · Implementación · Pruebas ·
Riesgos · Orden · No objetivos.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-02
**Leer solo si:** necesitas el detalle histórico de la fase de fixes de grupo
global, registros, Compras y ahorros.

## Problemas

1. **Grupo disperso:** `GroupSelector` se monta solo en Inicio, Registros,
   Resumen, Presupuestos, Cierre y resúmenes de catálogo. Compras, Ahorros,
   Créditos, Personas, Vehículo, Ayuda y Ajustes no lo muestran.
2. **Grupo condicionado por fecha:** al crear un registro, `add-record` sugiere
   otro grupo si la fecha no cae en el periodo del grupo activo. El usuario
   quiere que mande el grupo seleccionado.
3. **Compra con selector local:** `ShoppingPurchaseForm` pide un grupo filtrado
   por la fecha de compra (`listGroupsForDate`) y valida
   `assertGroupForDate`, lo que contradice el grupo global.
4. **Registro inmóvil:** al editar un registro no hay campo para cambiar
   `group_id`; queda siempre en su grupo original.
5. **Ahorro con inicial tardío:** la migración `0018` inserta el movimiento
   `initial` con `s.created_at`. Si el ahorro ya tenía movimientos anteriores, el
   inicial queda al final de la serie y deforma el gráfico.
6. **Selectores locales residuales:** `SettlementForm` mantiene un selector de
   grupo propio; la liquidación debe usar el grupo activo como el resto.

## Decisiones

- **Una sola fuente de verdad:** el grupo activo sigue en `RecordsStore` y se
  persiste en AsyncStorage (`group`). Ningún formulario crea su propio grupo.
- **Cabecera global:** el selector compacto vive en la cabecera de navegación,
  no dentro de cada pantalla.
- **Sin validación grupo/fecha:** la fecha del registro no obliga a cambiar de
  grupo. El grupo se guarda tal como está seleccionado.
- **Edición explícita:** en edición, el registro puede moverse a cualquier grupo;
  en alta, el grupo es el activo y no se muestra un selector duplicado.
- **Compras sin grupo local:** la compra usa el grupo activo; solo conserva la
  fecha y los campos del registro cuando corresponda crear uno.
- **Ahorros:** se corrige el dato existente con migración y se blinda el orden
  del inicial en dominio y pruebas.
- **Penpot primero:** la página `Propuestas` muestra la cabecera, el selector,
  el formulario de edición, Compras y el gráfico antes/después. La app no se
  toca hasta aprobar el plan.

## Grupo global

### Componente

- Convertir `GroupSelector` en un componente de cabecera con dos variantes:
  - **Pill compacta:** icono de carpeta, nombre del grupo truncado, periodo y
    chevron. Alto 40, ancho flexible máximo 190; sin `SwipeAction` visible.
  - **Sheet/modal:** lista de grupos del año, año editable, “Nuevo grupo”,
    editar y eliminar por swipe o menú, y check del grupo activo.
- Mantener la selección actual y el pin en AsyncStorage. Al elegir un grupo se
  refrescan `records`, `paidCredits` y `settlements` como hoy.
- Evitar cargas duplicadas: mover la carga inicial de catálogos, métodos, tipos y
  fijos a un bootstrap único (`useGroupBootstrap` o provider de raíz). El
  selector solo consume el store.

### Cabeceras

- `app/_layout.tsx`: añadir `headerRight` a `Drawer` para cubrir Inicio,
  Créditos, Ahorros, Compras, Ayuda y Ajustes.
- `src/components/navigation/stack-base.tsx`: añadir el mismo `headerRight` para
  las secciones con `Tabs` (Finanzas, Compromisos, Personas, Resumen,
  Presupuestos, Vehículo, Cierre, Ayuda/Ajustes si aplica).
- Quitar `<GroupSelector />` de `DashboardScreen`, `RecordsScreen`,
  `app/(summaries)/index.tsx`, `app/(budget)/index.tsx`, `ClosingScreen` y
  `CatalogSummaryScreen`; eliminar la prop `showGroupSelector`.
- Los catálogos de Métodos, Categorías y Tipos de pago muestran el grupo global
  aunque no filtren por él; no se oculta el selector.

### Estados

- Sin grupo: la pill muestra “Sin grupo” y el sheet permite crear o elegir uno.
- Grupo borrado: se elige el último grupo disponible; si no hay, se limpia el
  store y se muestra el estado vacío.
- Grupo con nombre largo: truncado en la pill; nombre y periodo completos en el
  sheet.

## Registros

### Alta

- `src/components/records/add-record.tsx`: eliminar `periodSuggestion`, el
  efecto que busca grupos por fecha y el `InlineMessage` asociado.
- El alta usa `group_id` del grupo activo. No se valida que `date` caiga dentro
  del periodo del grupo.
- Si no hay grupo activo, se muestra un aviso bloqueante y se ofrece abrir el
  selector global; no se crea un grupo implícito.

### Edición

- Añadir un `SelectField` “Grupo” visible solo cuando `item` existe.
- Opciones: todos los grupos (`fetchGroups`), con nombre y periodo; valor
  inicial `item.group_id`.
- Ayuda: “Mover el registro cambia su grupo; la fecha se conserva”.
- En `onSave`, usar el `group_id` elegido. `saveRecord` ya acepta `group_id` y
  no valida fechas.
- Tras guardar, refrescar el grupo activo y, si el registro se movió, también el
  grupo anterior para que desaparezca de la lista visible.
- Prueba: editar un registro, moverlo a otro grupo y confirmar que cambia
  `group_id`, que sigue en la fecha original y que desaparece del grupo activo.

### Otros creadores de registros

- Vehicle (combustible y mantenimiento), financiamientos, ahorros y fijos ya
  usan `group?.id`; se revisan para que no quede ninguna validación de fecha.
- `SettlementForm`: quitar el selector local y usar el grupo activo; la
  liquidación deja de poder apuntar a un periodo distinto del seleccionado.
- `listGroupsForDate` de `src/db/repositories/vehicle.ts` queda sin uso; se
  elimina si la auditoría confirma que no se usa.

## Compras

- `src/components/shopping/ShoppingPurchaseForm.tsx`:
  - Quitar `groupId`, `groups`, `groupOptions`, el `SelectField` de grupo y la
    carga con `listGroupsForDate`.
  - Tomar `group` de `useRecordsStore`; mostrar una fila de solo lectura “Grupo
    activo: {grupo} ({periodo})”.
  - Pasar `groupId: group.id` a `registerPurchase`.
  - Mantener `groupRequired` solo para el caso sin grupo activo.
  - La búsqueda para vincular usa el grupo activo y el monto; no filtra por
    fecha. Al vincular solo se valida el monto y que sea un gasto; el registro
    vinculado mantiene su propia fecha y grupo.
- `src/db/repositories/shoppingLists.ts`:
  - Eliminar `listGroupsForDate` y `assertGroupForDate`.
  - Quitar `GROUP_DATE_MISMATCH` y `GROUP_NOT_FOUND` si dejan de usarse.
  - `registerPurchase` valida que el grupo exista, pero no que la fecha caiga en
    su periodo.
- Traducciones: retirar `shopping.record.group`, `groupDateMismatch` y textos
  asociados; conservar el aviso de grupo activo.
- Pruebas: compra en un grupo con fecha fuera de periodo; debe crear el registro
  en ese grupo y no mostrar selector.

## Ahorros

- **Causa:** `0018_savings_movements` fecha el `initial` con `s.created_at`. Si
  había movimientos con fechas anteriores, el inicial queda después y el gráfico
  arranca antes de la apertura.
- **La 0029 no es solo para datos nuevos:** será una **migración de reparación**
  que se ejecuta también sobre bases que ya tienen la 0018 aplicada (versión 28
  actual). No depende de que el ahorro sea “legado”: detecta el estado incorrecto
  y lo corrige en cualquier base.
- **Detección:** para cada ahorro, ordenar `SavingsHistory` por `change_date` e
  `id`. Hay reparación si el `initial` no es el primer movimiento, si falta, si
  hay más de uno o si su monto no coincide con la apertura.
- **Reparación:**
  - Calcular la apertura con `previous_amount` del primer movimiento no inicial;
    si no hay movimientos, usar `Savings.amount`.
  - Dejar un único `initial` con `previous_amount = 0` y `new_amount = apertura`.
  - Moverlo a `MIN(change_date) - 1` de los movimientos no iniciales y
    recalcular `period_year` y `period_month`.
  - Si el monto del inicial cambia, recalcular `Savings.amount`,
    `own_amount_cents` y `shared_amount_cents` con el mismo criterio de
    `syncSavingTotals`.
  - Conservar vínculos, `record_id` y movimientos no iniciales.
  - Ser idempotente: una segunda ejecución no cambia nada.
- **Dominio:** `buildSavingChart` ordena por fecha y usa `kind === 'initial'`
  como desempate; además, el render defensivo coloca el inicial primero cuando
  su fecha coincide con otro movimiento. No altera totales.
- **Pruebas de migración:**
  - Base en versión 28 con 0018 ya aplicada y un inicial posterior a los
    movimientos: la 0029 debe reordenarlo, corregir el monto si hace falta y
    dejar el gráfico correcto.
  - Base en versión 17 sin historia: 0018 + 0029 deben producir un inicial
    primero.
  - Ahorro con dos iniciales: se conserva uno y se consolidan los totales.
  - Segunda ejecución: sin cambios.
- **Prueba de dominio:** dos movimientos con la misma fecha, uno `initial`; el
  punto inicial debe ser el primero.

## Datos y migración

- Sin cambios de esquema ni columnas nuevas.
- `SCHEMA_VERSION` sube a 29 y se registra `0029_savings_initial_order`.
- La migración usa transacción exclusiva, no captura errores y se registra solo
  después del commit, como el resto.
- La migración se prueba sobre una base ya migrada (0018 aplicada) y sobre una
  base anterior: no se asume que el usuario conserve datos “viejos”.
- No se reescriben registros (`Records`) ni vínculos; solo se repara el
  movimiento inicial de `SavingsHistory` y, si cambia su monto, los totales
  derivados de `Savings`.
- `npm run test:db` debe cubrir reparación en versión 28, idempotencia,
  duplicados y gráfico.

## Diseño Penpot

Página creada `Propuestas` (id `fa27d0e4-6526-803e-8009-099f4da1564d`), con
tableros Bright y una muestra Dark:

1. `P01 · Grupo global en cabecera`: tres cabeceras (Inicio, Registros,
   Compras) con la pill de grupo y una nota de que ya no se repite por pantalla.
2. `P02 · Selector de grupo`: sheet con año, lista, check, nuevo grupo y
   acciones de editar/eliminar.
3. `P03 · Registro · editar con grupo`: modal de edición con el campo “Grupo” y
   la ayuda de mover sin cambiar la fecha.
4. `P04 · Compra · sin selector`: modal de compra con “Grupo activo” de solo
   lectura y sin selector filtrado por fecha.
5. `P05 · Ahorro · gráfico`: comparación “antes” (inicial al final) y “después”
   (inicial al inicio), con la lista de movimientos ordenada.
6. `P06 · Resumen de impacto`: checklist de pantallas y flujos afectados.
7. `P07 · Grupo global · Dark`: muestra Dark de la cabecera y del sheet.

Verificado contra la app: `P01` (pill en cabecera), `P02` (sheet con año,
crear grupo y check), `P03` (campo Grupo en edición) y `P04` (Compra con grupo
activo y sin selector). `P05` y `P07` quedan como referencia visual y de datos.

## Implementación

- **Cabecera:** `GroupSelector` tiene variante compacta; `Drawer` y `StackBase`
  la montan en `headerRight`. Se retiraron las instancias de Inicio, Registros,
  Resumen, Presupuestos, Cierre y resúmenes de catálogo. El sheet conserva año,
  lista, editar/eliminar y “Crear grupo”.
- **Registros:** se eliminó la sugerencia por fecha. El alta usa el grupo
  activo; la edición muestra “Grupo” con todos los grupos y guarda el nuevo
  `group_id`. Tras mover, se refresca el grupo activo.
- **Compras:** se quitó el selector y `listGroupsForDate`; el formulario muestra
  “Grupo activo” y usa el grupo global. `assertGroupForDate` y
  `GROUP_DATE_MISMATCH` desaparecieron; la búsqueda de vínculos ya no filtra por
  fecha y el vínculo solo exige el monto. También se eliminó
  `listGroupsForDate` de Vehículo.
- **Liquidaciones:** usan el grupo global en lugar de un selector propio.
- **Ahorros:** migración `0029_savings_initial_order`, que repara bases ya
  migradas: reordena el inicial, corrige su monto, consolida duplicados y
  recalcula totales. `buildSavingChart` desempata el inicial primero.
- **Ayuda:** actualizados los temas de grupos, registros, compras y ahorros.

### Verificación

- `npm run typecheck` ✅
- `npm run test:db` ✅, incluida la reparación desde una base con `0018` ya
  aplicada, duplicados e idempotencia.
- `npm test` ✅ (390 pruebas).
- `npm run lint` ✅ sin errores (solo warnings existentes).
- `npm run db:generate` ✅.
- `npm run doctor`: 19/20; el único fallo son versiones menores/parche de
  Expo ya desalineadas, sin relación con estos fixes.
- APK `4.0.7` compilado e instalado en el emulador ✅ (build final después de
  los últimos ajustes de ayuda y del vínculo de Compras).
- QA manual: pill de grupo en Inicio, Registros, Compras y Créditos; sheet con
  “Crear grupo” que crea y selecciona el grupo; Compras sin selector y con
  “Grupo activo”; edición de un registro con campo “Grupo”, movido de Noviembre
  a Diciembre y visible en el grupo destino ✅.
- Página Penpot `Propuestas` revisada y exportada (P01–P07) ✅.

## Pruebas

- `npm run typecheck`.
- `npm run test:db`: migración 0029, orden del inicial, idempotencia.
- `npm test`: `add-record` sin sugerencia por fecha, edición con cambio de
  grupo, compra sin selector, gráfico de ahorros.
- `npm run lint`.
- `npm run docs:audit`.
- QA manual: cambiar grupo en cada sección; crear un registro con fecha fuera
  del periodo; editar y mover un registro; cerrar una lista de Compras; abrir un
  ahorro legado y revisar el gráfico.

## Riesgos

- **Cabecera estrecha:** nombres largos y títulos largos. La pill trunca y el
  sheet muestra el nombre completo.
- **Duplicación de cargas:** dos cabeceras (Drawer y Tabs) pueden montar el
  selector. El bootstrap único evita fetch repetidos.
- **Caché tras mover:** el registro movido debe desaparecer del grupo activo;
  refrescar el grupo anterior y el nuevo.
- **Migración:** ahorros con fechas iguales o sin movimientos. El desempate y la
  idempotencia lo cubren.
- **Enlaces de compra:** vincular un registro de otro grupo debe conservar su
  grupo y no reescribirlo.
- **Traducciones:** eliminar claves usadas por otras pantallas; verificar con
  `typecheck` y pruebas de i18n.

## Orden

1. Selector global en cabeceras y limpieza de selectores por pantalla.
2. Alta de registros con grupo activo y edición con cambio de grupo.
3. Compras sin selector y sin validación grupo/fecha.
4. Migración 0029 y orden del inicial de ahorros.
5. Traducciones, ayuda y pruebas.
6. QA manual y cierre del plan.

## No objetivos

- Cambiar el modelo de grupos, periodos o cierres.
- Eliminar la validación de fecha de los registros que no crean `Records`.
- Crear grupos automáticamente al guardar.
- Rediseñar la pantalla de grupos más allá de la pill y el sheet.
- Tocar la app antes de aprobar este plan y la página `Propuestas`.
