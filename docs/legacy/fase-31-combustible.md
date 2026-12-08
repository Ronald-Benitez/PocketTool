# Fase 31 — Vehículo: combustible, filtros, comparativa y ahorros

**Relacionado:** [Anterior: Fase 30](fase-30-recordatorios.md) · [Índice](README.md) · [Estado](../phases.md) · [Dominio vehículo](../architecture/domains/vehicle.md)

**Cuándo leer:** al implementar o revisar las correcciones de combustible, el
filtro por grupo, la comparativa de segmentos o el pago con ahorros.
**Resumen:** cinco frentes: etiquetas del eje Y de los gráficos, lectura previa
para cargas parciales, origen de pago con ahorro, filtro de grupos en gasolina y
comparativa/simulación de segmentos.
**Secciones:** Decisión · Alcance · Implementación · Datos y dominio ·
Correcciones de comparación · Interacciones · Diseño · Ayuda · Pruebas ·
Criterios · Verificación · Riesgos · Decisiones abiertas.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-07
**Leer solo si:** necesitas el detalle de implementación, decisiones o QA de la
Fase 31. Para el estado vigente usa `../phases.md`.
**Fase:** 31 · **Plataforma:** Android e iOS
**Avance:** implementado, validado por el usuario y cerrado; la paridad visual
final de Penpot queda como deuda documentada.

## Secciones

- Decisión · línea 37
- Alcance · línea 49
- Implementación · línea 71
- Datos y dominio · línea 88
- Correcciones de comparación · línea 186
- Interacciones · línea 255
- Diseño · línea 271
- Ayuda · línea 296
- Pruebas · línea 306
- Criterios de aceptación · línea 317
- Verificación · línea 335
- Riesgos · línea 354
- Decisiones abiertas · línea 365

--- · **Inicio:** 2026-12-07 · **Cierre:** 2026-12-07

## Decisión

- Agrupar en una sola fase los cinco ajustes porque comparten Vehículo,
  Registros y Ahorros, y su verificación es la misma.
- **Sin cambio de esquema esperado:** el filtro usa `Records.group_id` vía el
  vínculo existente (`record_group_id`) y el pago con ahorro usa
  `Records.saving_id` + `SavingsHistory`, que ya existen.
- Mantener `zero schema churn`: si el Builder descubre que hace falta una
  columna, se detiene y se abre una decisión (regla del rol Builder).
- Reutilizar los helpers existentes `insertSavingMovement` y
  `syncSavingTotals`; no duplicar la lógica de retiro de ahorro.

## Alcance

### Incluye

1. **Etiquetas del eje Y** cortadas en gráficos de consumo/combustible.
2. **Falso “baseline requerido”** al registrar una carga incompleta sin
   odómetro ni distancia teniendo una lectura base existente.
3. **Pagar con ahorro** al registrar el pago de un gasto fijo, un
   financiamiento (préstamo), una compra de lista o un mantenimiento.
4. **Filtro de grupos en Gasolina**: todos, grupo activo o varios grupos.
5. **Segmentos de combustible**: distancia y costo por distancia según el
   formato de consumo elegido, costo total del segmento y comparativa con
   simulación entre dos o más segmentos.

### No incluye

- Cambiar cómo se crean o liquidan los créditos (tarjetas) ni las compras
  compartidas de Personas.
- Un rediseño general de los gráficos de Vehículo.
- Exportar o sincronizar la comparativa fuera de la pantalla.
- Migrar datos históricos ni recalcular registros ya guardados.

## Implementación

- [x] A. Padding dinámico del eje Y y elipsis (`src/ui/charts/layout.ts`).
- [x] B. Día calendario en orden y lectura previa de combustible.
- [x] C. Origen del pago desde ahorro en fijo, financiamiento, compra y
      mantenimiento, con movimiento y resync transaccionales.
- [x] D. Filtro de grupos aplicado a resumen, gráficos, historial y
      comparativa.
- [x] E. Unidad de distancia según consumo, costo total y comparativa con
      simulación.
- [x] Derivado de gasto equivalente, botón flotante con cancelar, configuración
      colapsable, resumen en pills y precisión global de 1–6 decimales.
- [x] Ayuda bilingüe y documentación de arquitectura.
- [x] APK local compilado, instalado y validado por el usuario.
- [ ] Paridad visual final en Penpot (deuda documentada).
- [x] Archivar plan y cerrar fase.

## Datos y dominio

### A. Eje Y de gráficos

- `src/ui/charts/ChartFrame.tsx`: `chartPlot(width, height, leftPadding?)` con
  `CHART_PADDING.left = 48` como mínimo.
- Helper puro `resolveYAxisLeftPadding({ labels, width, fontSize })`:
  estima el ancho del texto más largo, deja 12 px de separación y limita a
  `min(140, width * 0.4)`; si no cabe, `ellipsize` la etiqueta.
- `src/ui/charts/renderers/shared.ts`: calcular dominio/ticks antes del `plot`
  y usar el mismo padding que `ChartFrame` para que puntos y ejes coincidan.
- Pruebas: etiqueta corta deja 48; “12.34 mi/gal” crece; pantalla angosta se
  limita y no rompe el área de dibujo.

### B. Lectura previa y baseline

- Causa probable: `sortEntries` y `selectPreviousFuelReading` comparan
  milisegundos exactos. Una base registrada hoy a las 10:00 no es “anterior” a
  una carga registrada hoy con fecha de calendario (00:00), así que el
  repositorio lanza `PREVIOUS_ODOMETER_REQUIRED` aunque la base exista.
- `src/domain/vehicle/fuel.ts`: normalizar a **día calendario local** para
  ordenar y para elegir la lectura previa; dentro del mismo día desempatar por
  `id` (orden de creación).
- Mantener el comportamiento actual entre días distintos.
- Mejorar el texto de error: distinguir “no hay lectura anterior a esa fecha”
  de “registra primero una base o un odómetro”.
- Pruebas: base a las 15:00 + parcial a las 00:00 del mismo día; orden de
  análisis; día anterior; edición con `excludeId`.

### C. Pagar con ahorro

- Flujos: pago de fijo (`add-record`), pago de financiamiento
  (`FinancingPaymentForm`), compra de lista (`ShoppingPurchaseForm`) y
  mantenimiento (`MaintenanceForm`).
- `src/components/savings/SavingSourceField.tsx` (nuevo, extraído del bloque
  actual de `add-record`): `SelectField` con “Mensual” + ahorros activos, saldo
  disponible y aviso de conflicto con tarjeta de crédito. Se usa en los cuatro
  flujos para que el diseño sea idéntico.
- Repositorios: aceptar `savingId` en `financings.savePayment`,
  `shoppingLists.registerPurchase` y `vehicle.saveMaintenance`; al crear el
  registro guardar `saving_id`, insertar el movimiento `withdrawal` y
  sincronizar totales **en la misma transacción**.
- Al eliminar el registro vinculado, borrar su movimiento de ahorro y
  resincronizar; si el registro se conserva, el movimiento se conserva.
- Errores traducidos: `SAVING_NOT_FOUND`, `SAVING_INSUFFICIENT_FUNDS`,
  `CREDIT_CARD_SAVING_CONFLICT`.
- Pruebas: cada repositorio descuenta el ahorro, revierte si falla y no duplica
  el retiro al editar.

### D. Filtro de grupos en Gasolina

- Modos: `all` (todos), `active` (grupo activo de la cabecera) y `selected`
  (varios grupos).
- `MultiSelectField` con el mismo formato de etiqueta del selector global:
  `Nombre (periodo)`, más un campo de año y búsqueda, reutilizando
  `groupPeriodFromRow` y `formatPeriodRange`.
- El filtro se aplica a **todo lo que muestra la pantalla**: resumen, gráficos,
  historial y comparativa. “Todos” restaura la vista completa.
- Un segmento se muestra si **al menos una** de sus entradas está vinculada a
  un grupo seleccionado. Las cargas sin registro vinculado solo aparecen en
  “Todos”, con una nota que lo explica.
- Se calcula una sola vez el análisis completo y se filtra la vista por
  segmentos; los gráficos y el resumen usan las entradas de los segmentos
  visibles sin recalcular segmentos sobre un subconjunto incompleto.
- Helper puro `filterFuelSegments(segments, { mode, activeGroupId, groupIds })`
  en `src/domain/vehicle/fuel.ts` o `segments.ts`, con pruebas de todos los
  modos, selección vacía y entradas sin grupo.

### E. Segmentos y comparativa

- `consumptionDistanceUnit(format)` en `units.ts`: `mi_gal`, `mi_l`, `l_60mi`
  y `gal_60mi` → `mi`; el resto → `km`. La tarjeta de segmento usa esa unidad
  para “distancia viajada” y “costo por distancia” en lugar de
  `vehicle.distance_unit`.
- `segmentCostCents(segment)`: suma de `total_cost` de las entradas del
  segmento (la base no suma). Se muestra como “Costo total”.
- Nuevo `src/domain/vehicle/comparison.ts`:
  - `buildSegmentComparison(segments, format)` → distancia, volumen,
    consumo en el formato elegido, precio medio, costo total y costo por
    distancia por segmento.
  - `rankSegments(rows, format)` → mejor/peor consumo (respetando
    `lowerIsBetter`), menor costo por distancia y menor precio medio.
  - `simulateSegment({ reference, target, mode })` con tres escenarios:
    1. **Misma distancia:** la distancia de la referencia con el consumo y el
       precio del objetivo → costo estimado; la base es el costo real de la
       referencia a esa misma distancia.
    2. **Mismo consumo:** la distancia del objetivo con el consumo de la
       referencia y el precio del objetivo → costo estimado; la base es el costo
       real del objetivo a esa misma distancia.
    3. **Mismo gasto:** el costo real del objetivo con el consumo y el precio de
       la referencia → volumen y distancia posibles; la base es la distancia real
       del objetivo.
  - Cada resultado incluye las entradas usadas (distancia, consumo, precio,
    costo y su segmento de origen), volumen, costo, distancia, base y diferencia
    (ahorro/sobrecosto) con signo.
- Pruebas: matriz de escenarios, segmentos sin métricas, costo cero, división
  por cero y formatos de consumo de ambos sistemas de unidades.

## Correcciones de comparación

Revisión posterior a la primera implementación:

- **Precio medio:** se muestra por litro o por galón según la unidad de la
  pantalla, igual que el resumen del segmento. El cálculo no cambia; el error
  estaba en la etiqueta de unidad.
- **“Mejor”:** dejó de ser un chip decorativo. La celda del mejor valor por fila
  se resalta y lleva la etiqueta “Mejor”, con una leyenda y un `InfoHint` que
  explica el criterio.
- **Base del ahorro:** cada escenario compara contra una base medida en la misma
  dimensión. Misma distancia usa el costo real de la referencia a esa distancia;
  mismo consumo usa el costo real del objetivo; mismo gasto usa la distancia
  real del objetivo. Nunca se resta un costo de otra distancia.
- **Datos del cálculo:** el resultado muestra distancia, consumo, precio, costo,
  volumen, base y diferencia, con la letra del segmento de origen.
- **Tooltips:** dos `InfoHint`, uno para la tabla y otro para el escenario activo,
  explican cada fórmula y de dónde sale cada valor. La tabla avisa que las celdas
  se redondean y los cálculos usan precisión completa.
- **Derivado “Diferencia de gasto equivalente”:** en Misma distancia se muestra
  `gasto_referencia − equivalente_objetivo`, con etiqueta direccional (“gastó X
  más/menos que el costo equivalente”). Usa la misma base a igual distancia.
- **Botón flotante:** al activar Comparar, la acción queda fija sobre la barra
  inferior y muestra el conteo; incluye “Cancelar selección” y ya no hay que
  bajar hasta el final del historial.
- **Configuración única:** consumo, unidad, decimales, recorte de ceros y filtro
  de grupos viven en una sola tarjeta colapsable con un resumen de la selección.
- **Resumen en pills:** total gastado, consumo promedio, distancia, costo por
  distancia, precio medio y costo total se muestran como pills en una fila que
  se ajusta al ancho.
- **Decimales globales:** selector de 1 a 6 decimales para toda la sección de
  gasolina (resumen, segmentos, cargas y comparación), persistido por vehículo.
  Opción de recortar ceros finales (2.120000 → 2.12). Solo afecta la
  presentación; el dominio conserva precisión completa.
- **Resumen general:** muestra las mismas métricas que cada segmento: distancia,
  costo por distancia, precio medio y costo total, además de total gastado y
  consumo promedio. Las métricas de segmento usan segmentos completos.
- **Persistencia del filtro:** modo (todos/activo/grupos), año e IDs de grupos se
  guardan por vehículo en `vehicle_fuel_selectors_<id>` y se restauran al abrir.
  Los IDs que ya no existen se descartan.
- **Consistencia de unidades:** prueba con los mismos datos físicos en km/L y
  mi/gal; ambos formatos producen el mismo costo e igual diferencia. La
  discrepancia manual venía de multiplicar los costos por distancia redondeados
  de la tabla, no del cálculo interno.

### Precisión de cálculos

- `buildFuelStats` y `buildFuelHistory` suman `segmentCostCents` en centavos
  enteros; ya no reconstruyen el costo con `pricePerL × volumeL × 100`.
- `analyzeFuelEntries` expone `segmentCostCents` del segmento cerrado para evitar
  recálculos y acumulación de error.
- `simulateSegment` conserva centavos fraccionarios; la UI redondea solo al
  formatear. Los gráficos entregan valores completos y el eje/tooltip formatea.
- `estimateCost` de recordatorios conserva el promedio sin redondear.
- Permanecen redondeos de modelo, no de cálculo: dinero en centavos enteros en
  formularios y almacenamiento, volumen derivado a 4 decimales y días restantes
  con `ceil`.
- Pruebas: costo de segmento entero, estimación con centavos fraccionarios y
  consistencia km/L ↔ mi/gal.

### Fórmula equivalente del usuario

La cuenta `distancia_A × costo_por_distancia_B − gasto_A` es el negativo de la
diferencia “Misma distancia” (`equivalente_B − gasto_A`). Es la misma métrica,
no una categoría nueva. Al invertir referencia/objetivo cambia la distancia
común (la de cada referencia), por eso la magnitud no es simétrica si las
distancias difieren; para una comparación independiente de la dirección se usa
la diferencia de costo por distancia o una distancia común.

## Interacciones

- **Gasolina:** filtro arriba del historial; acción “Comparar” en la cabecera
  del historial; checkbox por segmento; barra inferior con “n seleccionados” y
  “Comparar”; modal con tabla de métricas, destacados y simulación.
- **Comparativa:** SelectField de referencia y objetivo, botones de escenario,
  resultado con volumen/costo/distancia estimados y diferencia; estado vacío
  si faltan métricas.
- **Formularios de pago:** el selector “Origen del pago” aparece bajo el método
  de pago, solo al crear un registro nuevo y si la función `savings` está
  activa.
- **Gráficos:** solo cambia el espacio reservado al eje Y; no hay interacción
  nueva.
- Estados: carga, sin datos, sin coincidencias del filtro, menos de dos
  segmentos, simulación no disponible y error de saldo insuficiente.

## Diseño

Creado en Penpot, en `Bright` y `Dark` (bloque 11 y kit):

- `21i · Combustible filtrado`: chips de filtro (Todos, Activo, Casa +
  Trabajo), selects de grupos y año, resumen y segmentos con distancia,
  consumo, precio, costo por distancia, costo total y casilla de comparación.
- `21j · Comparar segmentos`: dos columnas A/B visibles a la vez, separadas por
  un divisor, con distancia, consumo, precio medio, costo total, costo por
  distancia, volumen, barras de comparación y diferencia.
- `21k · Simulación`: referencia A y objetivo B en la misma vista, con valores
  lado a lado (consumo, precio, volumen, costo real y estimado), barras y
  diferencia.
- `21m · Mantenimiento con ahorro` y `11b · Origen de pago`: selector de ahorro
  compartido, con saldo disponible.
- Interacciones: `21i` Comparar → `21j`; `21j` Simular → `21k`; cierres de
  overlays. El modo de selección múltiple se documenta en `21j`.
- Correcciones tras revisión: los tableros se movieron a una fila libre para no
  tapar Cierre; la regla de no solapes quedó en `docs/design/AGENTS.md`; la
  comparativa dejó de ser datos apilados y pasó a columnas A/B con barras.
- Pendiente de diseño: repetir el campo de ahorro en los formularios de fijo,
  financiamiento y compra; hoy se representa una vez como componente.
- Actualizados `docs/design/board-inventory.md`, `overview.md` y el checklist
  de paridad.

## Ayuda

- Tema `vehicleFuel`: filtro por grupos, unidad de distancia según el formato
  de consumo, costo total y comparativa/simulación.
- Tema `savings`: pagar un gasto con ahorro desde fijo, financiamiento, compra
  o mantenimiento, con su efecto en el saldo.
- Claves nuevas en inglés y español en `src/lang/messages/vehicle.ts` y la ayuda
  bilingüe; validar paridad de claves con el test del registro.
- Ejemplo con datos ficticios: un vehículo con dos segmentos y una simulación.

## Pruebas

- **Dominio:** padding del eje Y, día calendario en combustible, unidades de
  consumo, costo del segmento, filtro de segmentos y comparativa/simulación.
- **Base de datos:** retiro de ahorro desde los tres repositorios, rollback,
  eliminación del registro y resincronización.
- **Regresión:** la suite existente (556 tests al inicio de la fase) sigue
  verde; `test:db` sin cambios de esquema.
- **Manual:** APK en emulador/teléfono con base existente, carga parcial sin
  odómetro, filtro por grupos, comparativa y pago con ahorro.

## Criterios de aceptación

- [x] Las etiquetas largas del eje Y se ven completas o elipsadas dentro del SVG.
- [x] Una carga parcial sin odómetro ni distancia funciona si existe una base
      anterior, incluso registrada el mismo día.
- [x] Fijo, financiamiento, compra y mantenimiento permiten elegir un ahorro y
      el saldo baja exactamente una vez.
- [x] Gasolina permite ver todos, el grupo activo o varios grupos con un
      selector múltiple equivalente al global, y el filtro actualiza resumen,
      gráficos, historial y comparativa.
- [x] Distancia y costo por distancia respetan el formato de consumo elegido.
- [x] Cada segmento muestra su costo total.
- [x] Se pueden seleccionar dos o más segmentos y comparar métricas y simular
      los tres escenarios.
- [x] Ayuda bilingüe actualizada.
- [ ] Paridad visual final en Penpot (deuda documentada).
- [x] `typecheck`, `test:db`, Jest, lint, `doctor` y `docs:audit` en verde.

## Verificación

`npm run typecheck`, `npm run test:db`, `npm test`, `npm run lint`,
`npm run doctor` y `npm run docs:audit`; además, build e instalación del APK y
comparación de pantallas con Penpot.

**2026-12-07:** `typecheck` ✅, `577` tests ✅, `test:db` ✅, lint `0` errores
(`117` warnings existentes), `doctor` 20/20 ✅, `docs:audit` ✅ y
`expo export` ✅.
**APK:** `dist/apk-local/PocketTool-4.0.9.apk`, compilado con firma debug de
Expo e instalado; el usuario validó la sección de gasolina y la comparativa.
**QA visual:** emulador `Medium_Phone_API_37.0`; se verificaron la configuración
colapsable, el resumen en pills, los segmentos y la barra flotante con Cancelar
selección. El teléfono físico mostró una pantalla blanca al abrir esta build; se
usó el emulador según indicación. Conviene reintentar en teléfono tras limpiar
caché/datos si vuelve a ocurrir.
**Pendiente:** solo paridad visual final en Penpot de la última UI (configuración
colapsable, pills, botón flotante con cancelar y derivado).

## Riesgos

- **Semántica del filtro:** filtrar entradas antes de agrupar rompería los
  segmentos; por eso se filtra el segmento completo. Confirmar con el usuario.
- **Doble retiro de ahorro:** al editar un pago ya vinculado a un ahorro hay que
  actualizar el movimiento existente, no insertar otro.
- **Padding dinámico:** si crece demasiado, reduce el área del gráfico; el tope
  del 40% y la elipsis lo contienen.
- **Interpretación de la simulación:** las tres fórmulas deben explicarse en la
  ayuda y rotularse en la UI para que no parezcan proyecciones reales.

## Decisiones abiertas

1. ¿El filtro de grupos debe mostrar un segmento cuando **cualquier** entrada
   pertenece al grupo, o solo cuando la carga que cierra el segmento pertenece?
   Propuesta: cualquiera, para no ocultar un segmento con gastos mixtos.
2. ¿Las cargas sin registro vinculado deben quedar solo en “Todos” o agregar
   una opción “Sin grupo” al selector múltiple? Propuesta: solo en “Todos”.
3. ¿La comparativa permite seleccionar segmentos incompletos? Propuesta: sí
   para ver costo/distancia, pero la simulación solo lista segmentos con
   métricas completas.
4. ¿El ahorro se ofrece también al vincular un registro existente o al editar?
   Propuesta: solo al crear, igual que en el formulario general de Registros.
5. “Compra” se interpreta como la compra de una lista (`ShoppingPurchaseForm`).
   Si se refiere a compras compartidas de Personas, confirmarlo antes de
   implementar.

**Resuelto:** el filtro de grupos afecta resumen, gráficos, historial y
comparativa; “Todos” muestra la vista completa.
