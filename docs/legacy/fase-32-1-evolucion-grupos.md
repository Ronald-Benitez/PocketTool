# Fase 32.1 — Evolución por grupos, mapa de calor y calendario

**Resumen:** Evolución deja de usar meses calendario y pasa a grupos
seleccionables, reutiliza los selectores de Resumen y `configs.recordTypes`,
agrega un balance por grupo, un flujo acumulado opcional, mapa de calor por
tipos de registro/tipos de pago/categorías/métodos y un calendario navegable
por grupo o mes. El pago extra de financiamientos se agrupa en una subsección
antes del desglose. Incluye los widgets Android de mapa de valor y calendario.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-08
**Leer solo si:** necesitas el detalle histórico de la Fase 32.1 y 32.2.
**Relacionado:** [`../phases.md`](../phases.md) · [`README.md`](README.md) ·
[`fase-32-errores-tarjetas-resumen.md`](fase-32-errores-tarjetas-resumen.md).

## Secciones

- Decisión: líneas 22–55.
- Datos e interacciones: líneas 56–105.
- Implementación y verificación: líneas 106–190.
- Pruebas y criterios: líneas 191–245.
- Riesgos y deuda: líneas 246–270.

## Decisión

- **Base temporal:** grupos, no meses calendario. El usuario elige los últimos
  3/6/12 grupos o selecciona grupos concretos.
- **Selectores:** se reutilizan `BalanceModeToggle` (Consumo/Caja) y
  `SummaryModeToggle` (Tu parte/Compartido/Total/Propio bruto).
- **Tipos incluidos:** `configs.recordTypes` manda; es la misma configuración
  “Resume record types” de Ajustes.
- **Gráfico principal:** “Balance por grupo” con el valor del modo elegido. El
  antiguo acumulado queda como opción “Flujo acumulado”, etiquetado como flujo
  y no como saldo.
- **Flujo de caja:** ingresos y gastos pagados por grupo; no es el saldo.
- **Mapa de calor:** selector de dimensión Tipos de registro (todos), Tipo de
  pago, Categorías y Métodos; filas = valores, columnas = grupos, intensidad =
  monto de ingresos y gastos.
- **Calendario:** modo Grupo y modo Mes calendario, navegable en ambos. En
  grupo muestra una cuadrícula continua desde la primera fecha hasta la última
  de los registros, con separadores de mes; las flechas navegan entre los
  grupos seleccionados. Cada día se sombrea según el monto y muestra barras de
  ingreso/gasto. Al tocar abre los registros de ese día.
- **Pago extra:** subsección “Pago extra (parte del monto pagado)” antes del
  desglose; el desglose de abajo vuelve a sumar el abono y muestra el total.
- **Widgets Android:** el mapa de calor y el calendario nativos se agregan en
  la etapa 32.2, porque requieren snapshot, Glance, providers y ajustes nuevos.

## Datos

- Sin cambios de esquema.
- `Groups`: `period_start`, `period_end`, `name`, `year`, `month`.
- `Records`: `group_id`, `record_type_id`, `category_id`, `payment_method_id`,
  montos propios/compartidos, `saving_id`.
- `RecordTypes`: `record_color`, `effect`.
- `configs.recordTypes` filtra los tipos incluidos.
- Liquidaciones: neto por grupo para el modo Caja.

## Interacciones

1. Evolución → elegir últimos 3/6/12 grupos o abrir el selector manual.
2. Cambiar Consumo/Caja y Tu parte/Compartido/Total/Propio bruto: el balance y
   el mapa de calor se recalculan.
3. Alternar “Balance por grupo” y “Flujo acumulado”; el acumulado muestra una
   nota de que no es el saldo.
4. Mapa de calor → cambiar Tipos/Categorías/Métodos.
5. Calendario → cambiar Grupo/Mes; navegar con anterior/siguiente; tocar un día
   abre sus registros.
6. Financiamiento → monto pagado → subsección de pago extra → desglose con
   total.

## Diseño

- `16e · Evolución` actualizado: selectores, selector de grupos, balance por
  grupo, flujo acumulado opcional.
- `16h · Evolución · Mapa de calor` con sus tres dimensiones y estados vacío.
- `16i · Evolución · Calendario` en modo grupo y mes, con navegación y detalle.
- `14i · Pago de financiamiento` reordenado: pago extra como subsección y
  desglose debajo.
- `27k`/`27l` para los widgets Android de mapa de calor y calendario en 32.2.

## Implementación

- `src/domain/summaries/groupEvolution.ts`: puntos por grupo con selectores de
  Resumen, respeto de `configs.recordTypes`, flujo, acumulado, top de categorías
  y matriz de mapa de calor.
- `app/(summaries)/EvolutionScreen.tsx`: grupos últimos 3/6/12 o selección
  manual, `BalanceModeToggle`, `SummaryModeToggle`, balance por grupo,
  acumulado opcional, mapa de calor y calendario.
- `src/components/summaries/EvolutionHeatmap.tsx`: mapa de calor por tipos de
  registro (todos), tipo de pago, categorías o métodos, con leyenda y scroll
  horizontal. Cada celda abre el detalle de sus registros.
- `src/components/summaries/EvolutionCalendar.tsx`: modo grupo/mes; en grupo
  cubre desde la primera fecha hasta la última de los registros y permite
  navegar por todos los meses. Cada día se sombrea por monto y muestra barras
  de ingreso/gasto; al tocar abre sus registros.
- `src/db/repositories/index.ts`: `fetchRecordsForGroups`; `people.ts`:
  `fetchForGroups` para liquidaciones.
- El balance por grupo usa la semántica de Resumen; el valor por defecto
  coincide con el balance del grupo. El acumulado queda como vista secundaria.
- Formulario de pago: subsección “Pago extra (parte del monto pagado)” antes del
  desglose, con aviso explícito de que el desglose lo vuelve a sumar.

### Verificación parcial

- `npm run typecheck`: OK.
- `npm test`: 601 pruebas, 95 suites, OK.
- `npm run lint`: 0 errores.
- Emulador: balance por grupo mostró `-$650.00`, igual que Inicio; el
  acumulado quedó etiquetado; mapa de calor por tipos/categorías, calendario
  grupo/mes, navegación y detalle del día funcionaron. Se amplió el mapa de
  calor a todos los tipos de registro y tipo de pago, y el calendario a rango
  completo con intensidad diaria.
- Pendiente: APK arm64 final y actualizar Penpot con `16e`/`16h`/`16i` y `14i`.

### Entrega

- APK arm64 final:
  `dist/apk-local/PocketTool-4.1.0-vc81-arm64-v8a.apk`.
- Verificación: `typecheck`, 601 pruebas (95 suites), `test:db`, lint 0
  errores, `doctor` 20/20 y `docs:audit` en verde.
- QA en emulador: balance por grupo `-$650.00` igual a Inicio; acumulado
  etiquetado; mapa de calor por tipos/categorías; calendario grupo/mes con
  navegación y detalle; formulario de pago con subsección de abono antes del
  desglose.
- Deuda: espejo de Penpot para Evolución v2, mapa de valor, calendario y
  widgets Android. En el teléfono conectado los widgets aparecen, pero el
  instalador no carga bien los datos.

## Etapa 32.2 — Widgets Android

- Snapshot: `widgets.heatmap` con filas por tipo de registro e intensidad, y
  `widgets.calendar` con mes, días, color e intensidad.
- Kotlin: `HeatmapWidget`, `CalendarWidget`, sus receivers, info XML y registro
  en `AndroidManifest`.
- Ambos widgets usan el chip de recarga y abren
  `pockettool:///EvolutionScreen`.
- Ajustes → Widgets muestra tarjetas informativas para Mapa de valor y
  Calendario.
- Verificación: `:pocket-widgets:compileDebugKotlin`, build release con R8,
  providers registrados en el teléfono y widgets visibles en el selector.
- Deuda: el instalador del APK en el teléfono conectado no carga bien los datos;
  los widgets aparecen, pero la carga completa queda pendiente.

## Pruebas

- Dominio: puntos por grupo con Consumo/Caja y Tu parte/Compartido/Total/Propio
  bruto; respeto de `configs.recordTypes`; acumulado; top de categorías;
  mapa de calor por dimensión; calendario por día.
- UI: rango de grupos, selección manual, cambio de modo, calendario navegable,
  día sin registros y apertura del detalle.
- Financiamientos: subsección de pago extra antes del desglose; total
  reconciliado; error de abono.
- Nativo (32.2): snapshot y widgets Android.

## Criterios

- [x] El balance de Evolución coincide con el balance del grupo en Resumen.
- [x] El rango se expresa en grupos y permite selección manual.
- [x] El acumulado queda como opción y no se confunde con el saldo.
- [x] El mapa de calor cambia entre tipos, categorías y métodos.
- [x] El calendario navega en ambos modos y abre el detalle del día.
- [x] El pago extra se lee como parte del monto pagado y el desglose suma.
- [x] Pruebas, typecheck, lint y docs:audit en verde.
- [x] APK actualizado.

## Riesgos

- El balance por grupo debe replicar exactamente la semántica de Resumen; se
  cubre con pruebas de fixtures.
- Muchos grupos pueden saturar el mapa de calor; se limita la selección y se
  usa scroll horizontal.
- El calendario con grupos no contiguos se muestra por rango de fechas.
- Los widgets Android requieren un build nativo y se verifican en 32.2.
