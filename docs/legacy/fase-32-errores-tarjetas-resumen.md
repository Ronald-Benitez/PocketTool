# Fase 32 — Errores, recordatorios de tarjetas y resumen visual

**Resumen:** corrige el error genérico al crear plantillas/categorías de
presupuesto, agranda el control de recarga de los widgets, agrega recordatorios
de corte y pago de tarjetas, reemplaza los dos extras confusos de
financiamientos por un desglose validado y lleva gráficos de flujo de dinero a
Resumen. La evolución posterior vive en la Fase 32.1.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-08
**Leer solo si:** necesitas el detalle histórico de la Fase 32.
**Relacionado:** [`../phases.md`](../phases.md) · [`README.md`](README.md) ·
[`fase-31-combustible.md`](fase-31-combustible.md) ·
[`fase-32-1-evolucion-grupos.md`](fase-32-1-evolucion-grupos.md).

## Secciones

- Hallazgos: líneas 34–57.
- Decisiones: líneas 58–143.
- Alcance, datos e interacciones: líneas 144–235.
- Ayuda y diseño: líneas 236–285.
- Pruebas, criterios y riesgos: líneas 286–360.
- Cierre y verificación: líneas 361–410.

## Hallazgos

| ID | Hallazgo | Causa raíz |
| --- | --- | --- |
| F-01 | Crear plantilla, agregar categoría a plantilla o agregar línea a un presupuesto muestra “No se pudo completar la acción”. | Los formularios envían `id: undefined`; los esquemas de creación son `.strict()` y rechazan la clave `id`. El `ZodError` se descarta en `catch` genéricos y nunca pasa por `mapDatabaseError`. |
| F-02 | El botón de recarga de los widgets es casi imposible de tocar. | `WidgetRefresh` dibuja solo el glifo `↻` a 11sp, sin caja, padding ni tamaño mínimo. Además el frame completo es clickable: un toque cercano abre la sección en vez de recargar. |
| F-03 | No hay recordatorios de tarjetas de crédito. | Las fuentes existentes son fijos, financiamientos, vehículo y manuales. Las tarjetas viven en `payment_methods.closing_date` y `payment_date`, sin fuente de recordatorio. |
| F-04 | “Amount paid” + “Extra principal” + “Extra to reduce payment” no se leen como desglose y no validan la suma. | Los tres inputs son hermanos, sin ayuda; el dominio recorta extras en silencio y puede consumir el interés. Ambos extras son matemáticamente idénticos en el resumen. |
| F-05 | Resumen no tiene ningún gráfico del comportamiento del dinero. | El motor de gráficos existe desde la Fase 18, pero `(summaries)` solo muestra listas y KPIs. No hay serie temporal ni agregación multi-periodo. |

Hallazgos colaterales (misma fase, solo si se reproducen):

- Otras rutas de creación pasan `id: undefined` (cierre, ahorros, vehículo,
  financiamientos). Auditar con una prueba de creación; corregir solo las que
  fallen por el mismo patrón.
- `usePaymentMethodsRepository` no emite `notifyDataChanged()`: editar el día de
  corte/pago no reprograma recordatorios hasta el siguiente primer plano.
- Con el maestro apagado o permiso denegado, `ReminderSync` no cancela los
  avisos ya programados.
- `ReminderSync` no respeta el flag `reminders`.
- Los filtros de Recordatorios omiten `financing`.

## Decisiones

### D-01 · Presupuestos: corregir la fuente y mostrar el error real

- Quitar `id` antes de validar en la rama de creación de
  `saveTemplate`, `saveItem` y `saveLine`; no relajar los esquemas `.strict()`.
- Envolver las operaciones con `mapDatabaseError` y mostrar
  `dbErrors.<code>`; los duplicados reales (nombre de plantilla, línea
  duplicada) deben decir “Ese valor ya existe”.
- Los errores de validación de campo (monto vacío/cero, categoría faltante) se
  muestran junto al campo o en el `InlineMessage`, no como toast genérico.
- No hay cambio visual de flujo: solo mensajes correctos y creación funcional.

### D-02 · Widgets: control de recarga con área táctil real

- Convertir `WidgetRefresh` en un chip con contenedor propio: `↻` + tamaño
  explícito, fondo `chipBg`, radio 12dp y `clickable` en el contenedor.
- Tamaño: 36×36dp en Resumen, Gasolina y Recordatorios; 28×28dp en Compras
  (widget 2×1). Si el chip no cabe en Compras, subir el mínimo a 2×2.
- El chip debe quedar por encima del click del frame para que un toque cercano
  no abra la sección.
- Añadir etiqueta accesible traducida (“Recargar”) y conservar
  `pockettool:///widgets?refresh=1`.

### D-03 · Recordatorios de tarjetas: dos fuentes independientes

- Fuentes nuevas `cardCut` (“Fecha de corte”) y `cardPayment` (“Fecha de
  pago”), cada una con interruptor y “días antes” propios.
- Cada tarjeta detectada con `isCreditCardPaymentMethod` genera un aviso por
  ocurrencia mensual. Si falta `payment_date`, solo se genera corte.
- Canal: `commitments`. Deep link: `/(credits)`.
- Ventana de 45 días y tope global de 56 avisos; máximo 2 ocurrencias por
  tarjeta/fuente para no desplazar fijos y financiamientos.
- Los avisos de pago no se suprimen por pagos registrados en v1; se puede
  apagar la fuente.
- Corregir en la misma fase: `notifyDataChanged()` en métodos de pago,
  cancelación al apagar el maestro/permiso y respeto al flag `reminders`.
- Añadir filtros `financing` y `card` en la lista de Recordatorios.

### D-04 · Financiamientos: un desglose, un abono y dos estrategias

- “Monto pagado” sigue siendo el total que sale del bolsillo.
- Sustituir los dos inputs extra por **un** input “Abono extra” dentro del
  desglose y un selector “Aplicar a: Reducir plazo | Reducir cuota”.
- El desglose muestra y reconcilia: interés + capital + abono extra +
  seguro/cargos = monto pagado, con fila “Total del desglose”.
- Orden de reparto: interés y capital programado primero; el abono extra es
  adicional y debe caber en el monto pagado. El excedente sobre la cuota
  programada se registra como seguro/cargos solo si el usuario lo confirma.
- Validaciones bloqueantes con mensaje específico:
  - el monto no cubre el interés del periodo;
  - el abono extra supera el disponible después del interés;
  - el desglose no reconcilia con el monto pagado.
- Mapeo de datos: “Reducir plazo” → `extra_principal_cents`; “Reducir cuota” →
  `extra_reduce_payment_cents`. Los registros históricos se leen con la misma
  regla.
- Implementar la diferencia real: reducir plazo conserva la cuota y acorta el
  plazo; reducir cuota conserva el plazo y baja la cuota. Regla de cálculo en
  `summary.ts` con helper puro de plazo para una cuota dada.
- El historial de pagos muestra abono extra, estrategia y total del desglose.

### D-05 · Resumen: pestaña nueva “Evolución” con tres gráficos

- Nueva pestaña `Evolución` en `app/(summaries)`, bajo
  `FeatureGate feature='charts'` y oculta en el layout si `charts` está
  apagado. La pestaña principal de Resumen no cambia.
- La pestaña muestra:
  1. **Flujo de caja**: barras agrupadas Ingresos vs Gastos por mes.
  2. **Flujo acumulado**: línea/área del neto acumulado (no es el saldo de
     cuentas; se etiqueta “Flujo acumulado”).
  3. **Dónde se fue el dinero**: barras de las 5 categorías con mayor gasto +
     “Otros”.
- Rango: últimos 12 meses calendario por defecto, selector 6/12. Se agregan
  todos los grupos por fecha de registro, no solo el grupo activo.
- Reglas de dinero: reutilizar `src/domain/summaries/` (efecto del tipo,
  `getRecordPaidByMeCents`, exclusión de registros ligados a ahorros) y sumar
  liquidaciones netas a ingresos/gastos. No crear reglas paralelas.
- Nuevo `src/domain/summaries/charts.ts` puro y `fetchRecordsBetween` en el
  repositorio. Claves: `summaries.cashflow`, `summaries.cumulative`,
  `summaries.topCategories`.
- Resumen sigue siendo el destino analítico; Inicio conserva sus KPIs sin
  gráficos.

## Alcance

Incluye:

- F-01, F-02, F-03, F-04 y F-05 con pruebas, ayuda y diseño.
- Correcciones colaterales de recordatorios listadas en D-03.
- Auditoría de rutas de creación con `id: undefined`; solo se corrigen las que
  reproduzcan el fallo.

No incluye:

- Escaneo de facturas (Fase 24).
- Nuevos widgets ni actualización periódica en segundo plano.
- Recordatorios push remotas.
- Supresión automática de avisos de pago por pagos registrados.
- Rediseño completo del dashboard de Inicio.
- Nuevas tablas o migraciones.

## Datos

- Sin cambios de esquema ni migraciones. `SCHEMA_VERSION` no cambia.
- Tarjetas: `payment_methods.closing_date` y `payment_date` (día 1–31).
- Financiamientos: columnas existentes `extra_principal_cents` y
  `extra_reduce_payment_cents`; no se agregan campos.
- Recordatorios: solo AsyncStorage (`remindersSettings`), ya incluido en el
  backup.
- Resumen: nueva consulta de registros por rango de fechas; sin tablas nuevas.
- Dinero en centavos enteros y fechas en milisegundos, como el resto de la app.

## Interacciones

### Presupuestos

1. Plantillas → Nueva plantilla → nombre → Guardar: crea y muestra toast de
   éxito.
2. Plantilla → Agregar categoría → categoría, tipo, monto → Guardar: crea la
   línea.
3. Presupuesto → Agregar línea: crea la línea.
4. Nombre duplicado o línea duplicada: mensaje específico, sin perder lo
   escrito.

### Widgets

1. Toque en el chip `↻`: abre la app, republica el snapshot y navega a Ajustes
   → Widgets.
2. Toque en cualquier otra parte del frame: conserva su destino actual.
3. El chip muestra estado presionado y etiqueta accesible.

### Recordatorios

1. Ajustes → Notificaciones: dos filas nuevas con interruptor y días antes.
2. Recordatorios: los avisos de corte/pago aparecen con icono de tarjeta,
   filtro propio y agrupación por fecha.
3. Toque en el aviso: abre Créditos.
4. Editar el día de corte/pago de una tarjeta reprograma sin reiniciar.
5. Apagar el maestro o negar permiso cancela los avisos pendientes.

### Financiamientos

1. Registrar pago: monto pagado; el desglose calcula interés y capital.
2. Abono extra + estrategia: el desglose se actualiza y muestra el total.
3. Monto insuficiente o abono excesivo: error inline específico y guardar
   deshabilitado.
4. Guardar: historial muestra el desglose completo y la estrategia.
5. Reducir plazo acorta el plazo restante; reducir cuota baja la cuota.

### Resumen

1. Aparece la pestaña “Evolución” cuando `charts` está activo; si no, no se
   muestra.
2. Evolución muestra las tres tarjetas de gráficos con datos del rango.
3. Selector 6/12 meses actualiza los tres gráficos.
4. Sin datos: estado vacío con explicación, sin ejes falsos.
5. Leyenda, tooltip, tabla de datos, zoom y colapso persistente del motor.
6. “Dónde se fue el dinero” abre el detalle de la categoría (mismo drill-down
   que la lista por categoría) si el motor lo permite; si no, queda como deuda
   explícita.

## Ayuda

Actualizar en el mismo cambio, inglés y español:

- `presupuestos`: crear plantillas y categorías, y qué significa un error de
  duplicado.
- `widgets`: el chip de recarga y que abre la app para republicar.
- `recordatorios`: fuentes de corte y pago de tarjeta, días antes y permisos.
- `financiamientos`: monto pagado, abono extra, reducir plazo vs reducir cuota
  y reconciliación del desglose.
- `resumen`: qué mide la pestaña Evolución (flujo de caja, flujo acumulado y
  mayores gastos); aclarar que el flujo acumulado no es el saldo de cuentas.
- Descripciones de features si aplica (`src/lang/messages/features.ts`).

## Diseño

Construido en `Bright` y `Dark` el 2026-12-08:

- Bloque 6 (Resumen): `16e · Resumen · Evolución` con rango 12 meses,
  `16g · Resumen · Evolución · 6 meses` y `16f · Resumen · Evolución · Vacío`.
  El quinto tab se agregó a `16`, `16b`, `16c` y `16d`.
- Bloque 4 (Compromisos): `14i · Pago de financiamiento` con desglose
  reconciliado, un abono y estrategia; `14j · Pago · Error` con el abono que
  excede el disponible.
- Bloque 10 (Presupuestos): `20f · Presupuesto · Error` con nombre duplicado y
  acción “Corregir nombre”.
- Bloque 17 (Widgets): chip de recarga en `27b`, `27c`, `27e`, `27h` y `27i`;
  `27j · Recarga de widgets` documenta 36 dp y 28 dp, normal y presionado.
- Bloque 18 (Recordatorios): `28h` suma las fuentes de corte y pago; `28` y
  `28b` muestran el filtro y los avisos de tarjeta; `28q`/`28r` documentan los
  avisos de corte y pago.
- Interacciones conectadas: tabs de Resumen, rango 6/12, pago de
  financiamiento, error de plantilla, chip de recarga, filtros y avisos de
  tarjeta. Sin destinos nulos ni duplicados.
- Inventario actualizado: 162 tableros por página y 1412 interacciones.
- Pendiente de aprobación visual antes de implementar en la app.

## Pruebas

- Presupuestos: regresión de creación con `id: undefined` en plantilla, ítem y
  línea; duplicado mapeado a `DB_DUPLICATE`; validación de monto.
- Recordatorios: builder de corte y pago (día 31, mes corto, sin
  `payment_date`, días antes, claves únicas); normalización de las dos fuentes;
  cancelación al apagar; filtros de la lista.
- Financiamientos: desglose reconcilia el total; interés y capital primero;
  abono adicional rechazado si no cabe; monto bajo el interés rechazado;
  reducir plazo vs reducir cuota en `summary`; historial con extras.
- Resumen: builder de flujo por mes, rango 6/12, neto acumulado, top 5 +
  otros, sin datos, exclusión de ahorros y liquidaciones.
- Repositorio: `fetchRecordsBetween` respeta rango y borrado lógico.
- Widgets: sin prueba automatizada de UI nativa; QA manual de toque en los
  cuatro widgets y TalkBack.

## Criterios de aceptación

- [ ] Crear plantilla, categoría de plantilla y línea de presupuesto funciona.
- [ ] Los errores de presupuesto son específicos y bilingües.
- [ ] El chip de recarga se toca sin abrir la sección por error en los cuatro
  widgets.
- [ ] Las tarjetas generan avisos de corte y pago con días antes
  independientes.
- [ ] Editar una tarjeta reprograma; apagar cancela.
- [ ] El pago de financiamiento muestra un desglose que suma el monto pagado.
- [ ] Reducir plazo y reducir cuota producen resultados distintos y probados.
- [ ] Resumen → Evolución muestra flujo, acumulado y mayores gastos con rango
  6/12.
- [ ] Gráficos accesibles, tematizados y con estado vacío.
- [ ] Ayuda, diseño, inventario y plan actualizados.
- [ ] `typecheck`, `test:db`, Jest, lint, doctor y `docs:audit` en verde.
- [ ] APK instalado y paridad visual revisada.

## Riesgos

- Cambiar la matemática de financiamientos altera saldos mostrados; se mitiga
  con pruebas de casos reales y una revisión antes/después.
- El tope de 56 avisos puede desplazar fuentes; se limita a 2 ocurrencias por
  tarjeta/fuente.
- La consulta multi-grupo puede ser costosa; se filtra por rango de fechas e
  índice existente.
- El chip de Compras no cabe en 2×1; si no cabe a 28dp, se sube el mínimo a
  2×2 y se documenta.
- Cambiar el orden de reparto (interés y capital primero, abono adicional)
  puede alterar pagos ya registrados si se recalculan; el historial se lee, no
  se reescribe.

## Implementación

- **Presupuestos:** `withoutCreateId` limpia la clave `id` en las ramas de
  creación de plantilla, categoría y línea; los formularios traducen
  `dbErrors.<code>`. Prueba de regresión en
  `src/db/__tests__/createPayload.test.ts`.
- **Widgets:** `WidgetRefresh` es un chip de 36 dp (28 dp en Compras) con
  `contentDescription`; `RemindersWidget` reconoce las fuentes de tarjeta.
- **Recordatorios:** fuentes `cardCut` y `cardPayment`, builder
  `buildCardItems`, ajustes, filtros, avisos, reprogramación al editar tarjetas,
  cancelación al apagar el maestro/permiso/flag y pruebas.
- **Financiamientos:** `buildPaymentBreakdown` cubre interés y capital
  programado, el abono es adicional, valida que quepa y reconcilia el total;
  `summary.ts` distingue reducir plazo de reducir cuota; el historial muestra
  el abono.
- **Resumen:** `EvolutionScreen` con rango 6/12, `buildSummaryCharts`,
  `fetchRecordsBetween`, `fetchBetween` de liquidaciones y tres `ChartCard`.
- **Ayuda y arquitectura:** temas de presupuestos, financiamientos,
  recordatorios, widgets y resúmenes actualizados en inglés y español.

### Verificación parcial

- `npm run typecheck`: OK.
- `npm test`: 601 pruebas, 95 suites, OK.
- `npm run test:db`: OK.
- `npm run lint`: 0 errores, 118 avisos preexistentes.
- `npm run docs:audit`: OK.
- `npx expo export --platform android`: OK.
- `:pocket-widgets:compileDebugKotlin`: OK.
- APK release arm64-v8a final: `dist/apk-local/PocketTool-4.1.0-vc81-arm64-v8a.apk`.
- `npm run doctor`: 20/20 tras actualizar Expo, expo-router, expo-status-bar y
  react-native-screens a las versiones esperadas por el SDK.
- Teléfono conectado: APK instalado (`versionCode` 81); los widgets aparecen.
  El instalador no carga bien los datos en ese equipo, se deja como deuda.
- Pendiente: paridad visual de Penpot para Evolución v2 y widgets nuevos.

### QA en emulador (2026-12-08)

- Emulador `Medium_Phone_API_37.0` (x86_64), APK release local instalado.
- Presupuestos: se creó la plantilla `QA Fase 32`, se agregó la categoría
  `Groceries` por `$300.00` y el total se actualizó.
- Duplicado: al repetir el nombre, el formulario mostró
  “That value already exists.” en lugar del error genérico.
- Resumen → Evolución: el quinto tab abre la pestaña, el rango 6/12 responde y
  los tres gráficos renderizan con datos reales.
- Financiamientos: el desglose y el error de abono excesivo se mostraron
  correctamente. La prueba reveló que un abono dentro de la cuota se
  reclasificaba como capital; se corrigió para que el abono sea dinero
  adicional y deba caber después de la cuota programada. Pruebas actualizadas.
- Se revisaron Recordatorios/Notificaciones y los widgets nuevos; los
  providers aparecen en el teléfono. La carga de datos del instalador queda
  como deuda.

## Verificación y cierre

1. `npm run typecheck`, `npm run test:db`, `npm test`, `npm run lint`,
   `npm run doctor`, `npm run docs:audit`.
2. `expo export` y build/instalación del APK.
3. QA visual contra Penpot en Bright y Dark.
4. Actualizar `board-inventory`, checklist de paridad, ayuda y este plan.
5. Archivar en `docs/legacy/fase-32-...md` y actualizar
   `docs/phases.md` al cerrar.

## Aprobación

Aprobado el 2026-12-08:

1. **Financiamientos:** un solo “Abono extra” con selector Reducir plazo /
   Reducir cuota; ambas estrategias calculan distinto.
2. **Tarjetas:** dos fuentes independientes, corte y pago, con días antes
   separados.
3. **Resumen:** pestaña nueva “Evolución” con 12 meses por defecto y selector
   6/12, todos los grupos y tres gráficos.
4. **Widgets:** chip de 36dp (28dp en Compras, subiendo a 2×2 si no cabe).
