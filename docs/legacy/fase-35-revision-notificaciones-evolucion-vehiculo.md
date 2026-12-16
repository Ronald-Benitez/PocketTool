# Fase 35 — Revisión de bugs y mejoras: notificaciones, evolución y vehículo

**Cuándo leer:** al diseñar o implementar esta revisión de bugs y mejoras.
**Resumen:** cuatro frentes: recordatorios sin scroll, filtros de recordatorios,
evolución que ignora el signo del efecto y pierde los registros `=`, selectores
de evolución sin memoria, y comparación de vehículo con escenarios fijos más un
constructor de cálculos.
**Secciones:** Estado · Alcance · Decisiones · Datos y dominio · Interacciones ·
Ayuda · Pruebas · Criterios · Riesgos · Aprobación · Resultado · Verificación.

**Estado:** ✅ Finalizada · **Inicio:** 2026-12-15 · **Cierre:** 2026-12-15
**Leer solo si:** necesitas el detalle de la revisión de recordatorios, evolución o vehículo de la Fase 35.
**Relacionado:** [Fase 34](fase-34-arranque.md) · Fase 36 · [Índice](README.md) · [Estado](../phases.md)
**Fase:** 35 · **Plataformas:** Android e iOS

## Alcance

### A. Recordatorios / notificaciones

Archivos: `app/(reminders)/index.tsx`, `app/reminders.tsx`,
`src/components/reminders/RemindersScreen.tsx` y su tablero `28-recordatorios`.

- La pantalla no hace scroll: con muchos recordatorios el botón de agregar y el
  enlace a configuración quedan fuera de alcance.
- El enlace a `/(settings)/reminders` vive al final; debe quedar arriba.
- Los filtros son siete botones envueltos en varias filas; se quiere una
  alternativa estética y compacta.

### B. Evolución

Archivos: `app/(summaries)/EvolutionScreen.tsx`,
`src/domain/summaries/groupEvolution.ts`,
`src/components/summaries/EvolutionHeatmap.tsx`,
`src/components/summaries/EvolutionCalendar.tsx` y el tablero `16e-evolucion`.

- Los registros con efecto `=` no aparecen en ningún agregado. Es correcto que
  no sumen ni resten al balance, pero el usuario pierde la posibilidad de verlos.
- En los agregados de gasto un retorno `+` y su compra `-` se suman como
  positivos (mapa de calor, calendario y barras de flujo), duplicando el total.
- Rango, grupos seleccionados, modo de gráfico, dimensión del mapa de calor y
  modo del calendario se reinician al salir y volver a entrar.

### C. Vehículo: comparación y simulación

Archivos: `app/(vehicle)/fuel.tsx`,
`src/components/vehicle/FuelSegmentComparison.tsx`,
`src/domain/vehicle/comparison.ts` y su tablero `21b-combustible`.

- Solo existen tres escenarios fijos (`sameDistance`, `sameConsumption`,
  `sameSpend`). Para preguntas puntuales se quiere elegir qué dato aporta cada
  segmento, por ejemplo distancia de A con consumo de B.
- Hace falta un constructor libre: distancia, consumo y precio con origen A,
  B o manual.

## Decisiones propuestas

1. **Recordatorios con scroll.** Usar `Screen scroll` (o un `ScrollView` único
   dentro de la pantalla) y conservar el padding inferior. La configuración
   pasa a una fila superior visible, antes de los filtros; el botón de agregar
   puede quedarse al final.
2. **Filtros compactos.** Sustituir la pared de botones por una fila
   horizontal desplazable de chips mutuamente excluyentes, con conteo por
   fuente y “Todas” primero. Alternativa descartada: un `SelectField`, porque
   esconde el estado actual detrás de un toque extra.
3. **Efecto `=` visible, nunca sumado.** Mantener `=` fuera de balance,
   ingresos, gastos y acumulado. Agregar por grupo `transferCount` y
   `transferCents` y una tarjeta neutral “Transferencias” con filas por grupo
   (conteo + monto) que abren el detalle de registros. No se agrega `=` al mapa
   de calor para no mezclar intensidades de gasto.
4. **Retornos con signo.** En agregados de gasto el efecto `-` suma y el `+`
   resta; el ingreso bruto conserva su serie propia. El flujo muestra ingreso,
   gasto y una serie “Neto” (ingreso − gasto) para que el balance sea explícito.
   Un agregado nunca suma ambos signos como positivos. Regla en
   `src/domain/summaries/`, compartida y probada.
5. **Selectores persistentes.** Guardar en AsyncStorage
   `summaries_evolution_selectors` (rango, grupos, modo de gráfico, dimensión del
   mapa de calor y modo del calendario). Al cargar se validan los ids contra los
   grupos vigentes; si ya no existen, se vuelve al último rango. Balance y modo
   de resumen ya persisten en sus hooks.
6. **Escenarios y constructor.** Los tres presets se conservan y se agregan
   atajos puntuales (“misma distancia · consumo de B”, “misma distancia · precio
   de B”). El constructor permite elegir origen A / B / manual para distancia,
   consumo y precio, muestra la letra de origen de cada dato, el volumen y el
   costo resultante. La comparación base usa el segmento que aporta la
   distancia; si la distancia es manual, muestra las dos bases normalizadas.
   `sameSpend` (calcula distancia) se conserva como preset aparte.

## Datos y dominio

- Dinero en centavos enteros; el dominio no formatea.
- No cambian el esquema SQLite ni las migraciones.
- `buildGroupEvolution` expone los nuevos campos sin alterar
  `balanceCents`, `incomeCents` ni `cumulativeNetCents` más allá del signo
  corregido en los agregados de gasto.
- El constructor reutiliza las métricas normalizadas de `FuelSegment` y las
  conversiones de `src/domain/vehicle/units.ts`; los casos con métricas
  faltantes devuelven `null` y la UI muestra un mensaje en línea.
- Precisión: el dominio conserva centavos fraccionarios; la UI redondea solo
  al mostrar, igual que hoy.

## Interacciones

- Recordatorios: scroll estable con muchos ítems; configuración siempre
  alcanzable arriba; chip activo visible; conteos actualizados al filtrar.
- Evolución: tarjeta de transferencias con detalle al tocar; mapa de calor y
  calendario sin totales duplicados; selectores restaurados al volver.
- Vehículo: presets como chips; constructor plegable; cada selector con letra
  A/B/manual; resultado y diferencia con signo y color semántico.
- Claro y oscuro en teléfono físico; emulador solo como respaldo.

## Ayuda y traducciones

Actualizar `src/lang` y el centro de ayuda con `pockettool-help` para:
recordatorios (scroll, configuración, filtros con conteo), evolución
(transferencias, neto, memoria de selectores) y vehículo (presets nuevos,
constructor y origen de cada dato).

## Pruebas

- Dominio de evolución: retorno parcial y total, ingreso real que no debe
  netearse contra gasto, `=` sin efecto en balance pero contado como
  transferencia, mapa de calor y top de categorías sin duplicación.
- Dominio de comparación: cada combinación A/B/manual, bases normalizadas,
  métricas faltantes, cero y precisión de centavos.
- Persistencia: restauración válida, ids inexistentes y JSON corrupto.
- UI: render de recordatorios con muchos ítems (scroll), filtros y tarjeta de
  transferencias si el patrón de pruebas de componentes lo permite.
- Manual en dispositivo: APK local, instalación, capturas de las tres
  secciones en claro y oscuro.

## Criterios de aceptación

- Con 50+ recordatorios se alcanza el final y la configuración se abre desde
  arriba.
- Los filtros caben en una sola fila desplazable con conteos correctos.
- Un retorno de la misma categoría deja el gasto neto en cero en mapa de
  calor, calendario y top de categorías; el flujo muestra el neto.
- Los registros `=` se pueden ver y abrir sin alterar el balance.
- Al salir y volver, la evolución restaura los selectores elegidos.
- En vehículo se puede calcular una variante mixta (por ejemplo distancia de
  A, consumo de B, precio de A) y el resultado muestra de dónde salió cada
  dato.
- `typecheck`, `test:db`, Jest, lint, `doctor`, `docs:audit`,
  `boardlab validate` y `boardlab audit` en verde.

## Riesgos

- Netear `+` contra `-` en gastos puede confundir un ingreso real con un
  retorno. Mitigación: el ingreso bruto conserva su serie y solo se netean los
  agregados de gasto.
- Persistir ids de grupos que luego se borran. Mitigación: validación al
  restaurar.
- El constructor puede crecer demasiado. Mitigación: tres fuentes y un modo de
  resultado; `sameSpend` queda fuera del constructor.
- Pantallas largas en dispositivos pequeños. Mitigación: QA en teléfono físico.

## Aprobación

Se requiere aprobación de este plan antes de pasar al Designer (BoardLab).
Decisiones abiertas para confirmar: filtros como chips con conteo; `=` en
tarjeta neutral; neto con signo en gastos; constructor solo en modo costo.

## Resultado

- **Recordatorios:** la pantalla hace scroll en `app/(reminders)/index.tsx` y
  `app/reminders.tsx`; la configuración de notificaciones quedó arriba y los
  filtros son una fila horizontal de chips con conteo por fuente. La ayuda
  bilingüe del tema se actualizó.
- **Evolución:** las transferencias (`=`) se muestran en una tarjeta neutral sin
  tocar balance, ingreso, gasto ni acumulado. Los retornos (`+`) se netean contra
  gastos (`-`) en mapa de calor, top de categorías e intensidad del calendario;
  el flujo agrega la serie Neto. Rango, grupos, modo de gráfico, dimensión del
  mapa de calor y modo del calendario se recuerdan en
  `summaries_evolution_selectors`, con validación de ids y JSON corrupto.
- **Vehículo:** la comparación conserva los tres presets y agrega escenarios
  puntuales más un constructor plegable que elige origen A, B o manual para
  distancia, consumo y precio. La base se normaliza a la misma distancia y las
  conversiones de consumo usan el formato visible (`fromKmPerL`/`toKmPerL`).
- **Diseño:** BoardLab refleja los cambios en `28-recordatorios`,
  `28b-recordatorios-filtros`, `16e-evolucion`, `21b-combustible` y el nuevo
  `21i-comparacion-combustible`; ledger e inventario actualizados.

## Verificación

**Commits:** bd10a50 (recordatorios) · de08a50 (resúmenes) · 1fed73d (vehículo) · 1bccd47 (gráficos).


- `npm run typecheck`, `npm run test:db`, `npm test` (630 pruebas), `npm run lint`
  (0 errores; warnings preexistentes), `npm run docs:audit`, `npx expo export
  --platform android`, `boardlab validate` y `pocketdeploy doctor --serial
  e6194ac1` en verde.
- APK local `PocketTool-4.2.0-vc94-arm64-v8a.apk` compilado, registrado e
  instalado en el teléfono físico `e6194ac1`.
- Paridad BoardLab con datos vacíos en el teléfono: Recordatorios 13.11 % light
  y 16.33 % dark, filtros 16.85 %, Evolución 19.07 %. Vehículo no tiene paridad
  posible: el dispositivo no tiene vehículos y el constructor es una vista nueva.
- `npm run doctor` (Expo) reporta 4 dependencias desactualizadas
  (`expo`, `expo-file-system`, `expo-sqlite`, `expo-router`) que ya venían así en
  el entorno; no se cambiaron versiones en esta fase.

## Continuación post-QA

Ajustes pedidos después del QA manual, cerrados en la misma fase:

- **Resumen con efecto `=`:** las listas de resumen muestran el monto bruto
  propio de los tipos de transferencia con color atenuado, incluso en modo Caja,
  sin cambiar el balance ni los totales; la fila explica que no afecta el
  balance y el total del bloque la excluye. Se centraliza en
  `pickSummaryDisplayAmount`; `FinanceTableBlock` conserva el monto sin firmar.
- **Evolución por categoría:** las transferencias se agrupan por categoría con
  un gráfico de barras y una lista colapsable navegable al detalle de registros;
  las transferencias también aparecen como serie en el flujo de caja. El top de
  categorías permite 5, 10, 15 o 20 filas (5 por defecto) y mantiene el resto en
  Otros; el límite se persiste con los demás selectores.
- **Selector de series del flujo:** Ingresos, Gastos, Transferencias y Neto se
  pueden mostrar u ocultar; todas están visibles por defecto y la elección se
  guarda en `chart_preferences` (`hiddenSeries`).
- **Detalle del top:** tocar una barra de “Dónde se fue el dinero” muestra el tooltip y una acción debajo del gráfico para abrir los registros de esa categoría (o del bloque Otros); ya no se abre el modal automáticamente. En gráficos de varias series la acción permite ver el total o cada serie. Las filas del top conservan sus registros y el gráfico mantiene el límite configurable.
- **Selectores:** `SelectField` y `MultiSelectField` activan la búsqueda automáticamente cuando hay más de 5 opciones, salvo que el llamador la desactive.
- **Diseño:** `16e-evolucion` refleja las barras por categoría, los chips de
  series y los de límite; ledger e inventario regenerados.
- **Verificación:** typecheck, `test:db`, 634 pruebas Jest, lint (0 errores),
  `docs:audit` y `boardlab validate` en verde. APK vc101 instalado en `e6194ac1`;
  paridad de `16e-evolucion` en claro: 22.67 % con datos limitados.
