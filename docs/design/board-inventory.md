# Inventario de tableros

> **Archivo histórico (Penpot retirado).** No uses este documento para diseño o paridad vigente; consulta [`AGENTS.md`](AGENTS.md) y [`design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md).

**Cuándo leer:** al buscar un tablero, añadir un bloque, actualizar interacciones
o comprobar qué existe en `Bright`/`Dark`.
**Resumen:** mapa de los 153 tableros por página, bloques terminados, propuestas
y pendientes. Las cifras y la fecha se actualizan al cerrar cada bloque.
**Secciones:** Estado · Convención · Bloques · Hotfix · Pendientes · Propuestas.

## Estado

- **Última actualización:** 2026-12-08.
- **18 de 18 bloques** terminados.
- **162 tableros por página** (324 en total en `Bright` + `Dark`).
- **1412 interacciones por página**, sin destinos nulos ni duplicados.
- Flujos: `PocketTool · Bright` y `PocketTool · Dark`, desde `12 · Inicio`.
- Los flujos de producto cubren los bloques 1–17. Quedan fuera los tableros de
  fundamentos/kit (`01`–`10b`) y el estado de documentación `13l`; `19j` sí es
  alcanzable desde la compra confirmada.

## Convención

| Patrón | Uso | Ejemplo |
| --- | --- | --- |
| `NN · Sección` | Pantalla principal | `21 · Vehículo` |
| `NNb · Tab` | Tab o variante principal | `21b · Combustible` |
| `NNc · Modal` | Overlay/formulario | `21e · Carga de combustible` |
| `NNd · Estado` | Estado especial o documentación | `19j · Compras · Cerrada` |
| `P0N` | Propuesta puntual | `P04 · Compra · sin selector` |

Un bloque nuevo usa el siguiente número libre (`28` para el siguiente bloque) y
replica la estructura en ambas páginas.

## Bloques

| Bloque | Sección | Tableros | Estado |
| --- | --- | --- | --- |
| 1 | Fundamentos y kit | `01`–`11` | ✅ |
| 2 | Inicio | `12`–`12j` | ✅ |
| 3 | Registros | `13`–`13l` | ✅ |
| 4 | Compromisos | `14`–`14j` | ✅ |
| 5 | Personas | `15`–`15e` | ✅ |
| 6 | Resumen | `16`–`16g` | ✅ |
| 7 | Créditos | `17` | ✅ |
| 8 | Ahorros | `18`–`18c` | ✅ |
| 9 | Compras | `19`–`19k` | ✅ |
| 10 | Presupuestos | `20`–`20f` | ✅ |
| 11 | Vehículo | `21`–`21m` | ✅ |
| 12 | Cierre | `22`–`22f` | ✅ |
| 13 | Ayuda | `23`–`23h` | ✅ |
| 14 | Ajustes | `24`–`24d` | ✅ |
| 15 | Bolsas | `25`–`25k` | ✅ |
| 16 | Datos e IA | `26`–`26o` | ✅ |
| 17 | Widgets | `27`–`27c`, `27e`–`27j` | ✅ |
| 18 | Recordatorios | `28`–`28r` | ✅ |

### Detalle por bloque

- **01–11:** tokens, tipografía, escala, superficies, acciones, formularios,
  campos, datos, feedback, listas/swipe, diálogo, confirmación y drawer.
- **12–12j:** Inicio, edición del panel, grupo, nuevo registro, reinicio y
  tooltips.
- **13–13l:** Registros, Métodos, Categorías, Tipos de pago, Tipos de registro,
  filtros, edición, formularios, swipe y confirmación.
- **14–14j:** Compromisos, Financiamientos, desgloses, nuevo fijo,
  financiamiento, pago con desglose (`14i`) y pago con error de abono (`14j`).
- **15–15e:** Personas, alta/edición, eliminación, estado de cuenta y registro
  de pago/liquidación.
- **16–16g:** Resumen, desgloses por método, categoría y tipo de pago, pestaña
  Evolución (`16e`), su estado vacío (`16f`) y la variante de 6 meses (`16g`).
- **17:** Créditos.
- **18–18c:** Ahorros, movimiento y alta/edición.
- **19–19k:** Compras abierta/cerrada, nueva lista, artículo, compra, escaneo,
  revisión y confirmaciones.
- **20–20f:** Presupuestos, plantillas, agregar categoría, editor, aplicar
  plantilla y error de nombre/validación (`20f`).
- **21–21m:** Vehículo, combustible, mantenimiento, recordatorios y sus
  formularios. `21i` combustible filtrado por grupos con acción Comparar,
  `21j` comparativa de segmentos, `21k` simulación y `21m` mantenimiento con
  origen de pago desde ahorro. `11b` documenta el selector de ahorro compartido.
- **22–22f:** Cierre, editor, línea, finalizar, estado vacío y cierre final de
  solo lectura con “Reabrir”.
- **23–23h:** Ayuda, tema, búsqueda sin resultados, novedades, compartir ayuda
  como Markdown (tema, bloque o ayuda completa), selección de categorías y flujo
  de ejemplo de Datos e IA. El catálogo de temas se genera solo; estos tableros
  documentan el patrón, no cada tema.
- **24–24d:** Ajustes, grupos y periodos, respaldo y confirmación de restaurar.
  Las secciones restantes siguen el mismo patrón de tarjeta colapsable.
- **25–25k:** lista de bolsas, lista vacía, detalle, detalle vacío, selector de
  bolsa, selector con swipe, nueva bolsa, agregar a bolsa, varios montos, valor
  y confirmación de eliminación.
- **26–26o:** Datos e IA · Exportar, alcance por año/entidades, bloques, vista
  previa y compartir; Importar, validando, errores, previsualización y
  confirmación; Agente, vista previa, prompt desactualizado, Compromisos y
  Vehículo. Incluye el switch “Datos e IA” en `24 · Ajustes` y la fila del
  drawer antes de Ajustes.
- **27–27c, 27e–27j:** Widgets · portada con los cuatro widgets y cómo agregarlos;
  Resumen 4×2 con balance principal/secundario, ingresos/gastos y límites de
  presupuesto; Compras 2×1 con última compra, estado, total, artículos, fecha y
  Nueva compra; Gasolina 2×2 con consumo, distancia, galones, total y precio
  medio del grupo; Recordatorios 4×2 (`27h`) y su estado vacío (`27i`); estados
  (sin grupo, módulo apagado, montos ocultos, sin compras y datos viejos),
  Ajustes → Widgets y el chip de recarga con sus dos tamaños (`27j`). `24 ·
  Ajustes` incluye las filas `Recordatorios` y `Widgets`.
- **28–28r:** Recordatorios · lista agrupada por cercanía (Hoy, Mañana, Esta
  semana), filtros por fuente, vacío, vencidos, alta y edición manual, confirmar
  eliminación, Notificaciones (permiso, maestro, hora, fuentes de fijos,
  financiamientos, corte y pago de tarjetas, vehículo y manuales, montos y
  próximos), sin permiso, permiso denegado, apagado, overlay de hora, cuatro
  avisos base y los avisos de corte (`28q`) y pago (`28r`) de tarjeta. `24 ·
  Ajustes` y el drawer enlazan la sección. `27h`/`27i` se ubican debajo de `27f`
  para no tapar los widgets existentes.

## Hotfix reflejado

- **Grupo global:** pill en la cabecera de todos los tableros de sección.
- **Inicio/Registros/Resumen:** se retiraron los selectores locales y se reajustó
  el contenido.
- **Editar registro (`13g`):** campo `Grupo` y ayuda de mover sin cambiar fecha.
- **Compra (`19d`):** `Grupo activo` de solo lectura, sin selector.
- **Formularios de gasto:** muestran el grupo activo o lo heredan de la cabecera.
- **Pill de grupo:** abre el selector `12c` desde todas las cabeceras.
- **Bolsas:** la pill de la cabecera es de bolsa y abre `25c`; reemplaza a la
  pill de grupo en esa sección.
- **Ahorros:** el `initial` abre la serie del gráfico.
- **Datos e IA:** se agregó la fila del drawer antes de Ajustes, el switch en
  `24 · Ajustes` y el bloque `26`–`26n` con tabs Exportar/Importar/Agente. La
  cabecera conserva la pill de grupo; el multi-selector de grupos es un campo.
- **Drawer:** `Bolsas` enlaza `25 · Bolsas` en ambas páginas.
- **Ajustes:** la pill de grupo muestra `Diciembre 2026`; en `Dark`, `24` se
  alineó con `Bright` para no solaparse con `25`.
- **Ayuda:** `23b` abre `23e` con “Compartir ayuda”; el hub enlaza `23f` y
  `23g`; `23g` ofrece ayuda completa/por bloques y `23h` selecciona categorías
  con preview.
- **Alcance:** `26` muestra una tarjeta compacta; `26o` filtra por año, grupos
  ordenados y entidades (ahorros, personas, compras, fijos, financiamientos,
  vehículos y bolsas).
- **Widgets:** `27`–`27c`, `27e`–`27g` documentan las tres familias, estados y acciones;
  `27g` es la sección de Ajustes con selectores principal/secundario y de compra;
  `24` gana la fila `Widgets` en ambas páginas.
- **Recordatorios:** `28`–`28p` en ambas páginas con drawer y fila en `24`;
  `27h`/`27i` muestran el widget y su estado vacío; `27g` suma su tarjeta.
  Interruptores maestro y por fuente, privacidad de montos y overlay de hora.
  El código sigue siendo la fuente de verdad; el builder debe igualar tableros.
- **Combustible (Fase 31):** `21i` suma el filtro de grupos (Todos, activo o
  varios) sobre resumen, gráficos, historial y comparativa; `21j` compara
  segmentos (distancia, consumo, precio, costo total y costo por distancia) y
  `21k` simula misma distancia, mismo consumo o mismo gasto. `21m` y `11b`
  muestran el origen de pago desde ahorro; el mismo campo aplica a fijo,
  financiamiento y compra.
- **Fase 32:** `16e`–`16g` agregan la pestaña Evolución con rango 6/12 y estado
  vacío; `14i`/`14j` muestran el pago de financiamiento reconciliado y su error
  de abono; `20f` cubre el error de plantilla; `27j` documenta el chip de
  recarga de 36/28 dp; `28h` suma las fuentes de corte y pago de tarjeta y
  `28q`/`28r` sus avisos.

## Pendientes

- Recorrer todos los flows en modo visualización y corregir enlaces muertos.
- Ayuda no enumera cada tema: el hub y el detalle se generan desde `src/help`;
  si cambia una categoría o se agrega un tema, se valida con `23`–`23h`.
- Ajustes no dibuja cada sección: el patrón de tarjeta colapsable se valida con
  `24`–`24d`; una sección nueva debe reutilizarlo.
- El selector y los filtros de Compras son visuales; no hay tableros de lista
  filtrada ni selector.
- El swipe se documenta con `13l`; no es un gesto reproducible en Penpot.
- Fase 32/32.1: faltan en Penpot la Evolución v2 (`16e`), el mapa de valor
  (`16h`), el calendario (`16i`), el pago extra de financiamientos (`14i`) y
  los widgets Mapa de valor/Calendario. Deuda de paridad.
- El resultado de importación (toast, “Ver sección afectada” y “Restaurar
  respaldo previo”) no tiene tablero propio: `26i` vuelve a la tab Importar.
- Recorrer el flow de Widgets en visualización: `24` → `27g` → ayuda y las
  acciones de `27b`–`27c`, `27e`–`27f` hacia Inicio, Registros, Compras y Combustible.
- `11b` y `21m` representan el selector de ahorro una vez; los formularios de
  fijo, financiamiento y compra lo reutilizan sin tablero propio por ahora.
- El modo de selección múltiple de segmentos se documenta en `21j`; no hay
  tablero separado para la barra de selección.
- `21j`/`21k` deben reflejar el panel “Datos usados”, la etiqueta “Mejor”, el
  selector de decimales, el derivado de gasto equivalente y los tooltips de
  fórmula; hoy muestran solo el resultado.
- `21i` debe reflejar el botón Comparar flotante cuando la selección está activa.
- `21b`/`21i` deben reflejar la tarjeta única colapsable de configuración, el
  selector global de 1–6 decimales con recorte de ceros, el resumen en pills y
  el botón flotante con Cancelar selección.
- **Drawer y tabs (2026-12-09):** el drawer pasa a secciones colapsables
  (`Movimiento diario`, `Planificación y control`, `Módulos especializados`) con
  pie fijo (`Ayuda`, `Datos e IA`, `Ajustes`) y configuración en
  `24 · Ajustes → Menú`. Finanzas agrupa sus catálogos en la tab `Catálogos`
  (`13b`), y Compromisos/Resumen usan una tab `Análisis` (`14b`, `16b`). Los
  tableros `13b`, `14b`, `16b` y `24` deben redibujarse; hasta entonces es deuda
  de paridad.

## Play Store (marketing)

Página `Play Store`, solo modo claro y fuera de los flows de producto. Contiene
8 capturas de teléfono 1080×1920 y 1 banner 1024×500 por idioma, con datos de
demostración inventados. El detalle y los PNG listos para subir viven en
[`playstore/README.md`](playstore/README.md).

| Grupo | Tableros |
| --- | --- |
| EN | `PS · EN · 01`–`08` y `PS · EN · Banner 1024x500` |
| ES | `PS · ES · 01`–`08` y `PS · ES · Banner 1024x500` |

## Propuestas

Página `Propuestas` (fuera de los flows de producto):

| Tablero | Contenido |
| --- | --- |
| `P01` | Pill de grupo en cabeceras |
| `P02` | Selector de grupo con año, lista y crear grupo |
| `P03` | Edición de registro con campo Grupo |
| `P04` | Compra con grupo activo, sin selector |
| `P05` | Ahorro antes/después del orden del inicial |
| `P06` | Resumen de impacto del hotfix |
| `P07` | Muestra Dark de cabecera y sheet |

Se conserva como referencia histórica de los fixes; no se enlaza desde el
drawer.
