# Inventario de tableros

**Cuándo leer:** al buscar un tablero, añadir un bloque, actualizar interacciones
o comprobar qué existe en `Bright`/`Dark`.
**Resumen:** mapa de los 79 tableros por página, bloques terminados, propuestas y
pendientes. Las cifras y la fecha se actualizan al cerrar cada bloque.
**Secciones:** Estado · Convención · Bloques · Hotfix · Pendientes · Propuestas.

## Estado

- **Última actualización:** 2026-12-04.
- **15 de 15 bloques** terminados.
- **105 tableros por página** (210 en total en `Bright` + `Dark`).
- **856 interacciones por página** (288 navegaciones, 354 overlays, 214
  cierres), sin destinos nulos ni duplicados.
- Flujos: `PocketTool · Bright` y `PocketTool · Dark`, desde `12 · Inicio`.
- Los flujos de producto cubren los bloques 1–15. Quedan fuera los tableros de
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

Un bloque nuevo usa el siguiente número libre (`22` para Cierre, `23` para
Ayuda, `24` para Ajustes) y replica la estructura en ambas páginas.

## Bloques

| Bloque | Sección | Tableros | Estado |
| --- | --- | --- | --- |
| 1 | Fundamentos y kit | `01`–`11` | ✅ |
| 2 | Inicio | `12`–`12j` | ✅ |
| 3 | Registros | `13`–`13l` | ✅ |
| 4 | Compromisos | `14`–`14h` | ✅ |
| 5 | Personas | `15`–`15e` | ✅ |
| 6 | Resumen | `16`–`16d` | ✅ |
| 7 | Créditos | `17` | ✅ |
| 8 | Ahorros | `18`–`18c` | ✅ |
| 9 | Compras | `19`–`19k` | ✅ |
| 10 | Presupuestos | `20`–`20e` | ✅ |
| 11 | Vehículo | `21`–`21h` | ✅ |
| 12 | Cierre | `22`–`22f` | ✅ |
| 13 | Ayuda | `23`–`23d` | ✅ |
| 14 | Ajustes | `24`–`24d` | ✅ |
| 15 | Bolsas | `25`–`25k` | ✅ |

### Detalle por bloque

- **01–11:** tokens, tipografía, escala, superficies, acciones, formularios,
  campos, datos, feedback, listas/swipe, diálogo, confirmación y drawer.
- **12–12j:** Inicio, edición del panel, grupo, nuevo registro, reinicio y
  tooltips.
- **13–13l:** Registros, Métodos, Categorías, Tipos de pago, Tipos de registro,
  filtros, edición, formularios, swipe y confirmación.
- **14–14h:** Compromisos, Financiamientos, desgloses, nuevo fijo y
  financiamiento.
- **15–15e:** Personas, alta/edición, eliminación, estado de cuenta y registro
  de pago/liquidación.
- **16–16d:** Resumen y desgloses por método, categoría y tipo de pago.
- **17:** Créditos.
- **18–18c:** Ahorros, movimiento y alta/edición.
- **19–19k:** Compras abierta/cerrada, nueva lista, artículo, compra, escaneo,
  revisión y confirmaciones.
- **20–20e:** Presupuestos, plantillas, agregar categoría, editor y aplicar
  plantilla.
- **21–21h:** Vehículo, combustible, mantenimiento, recordatorios y sus
  formularios.
- **22–22f:** Cierre, editor, línea, finalizar, estado vacío y cierre final de
  solo lectura con “Reabrir”.
- **23–23d:** Ayuda, tema, búsqueda sin resultados y novedades. El catálogo de
  temas se genera solo; estos tableros documentan el patrón, no cada tema.
- **24–24d:** Ajustes, grupos y periodos, respaldo y confirmación de restaurar.
  Las secciones restantes siguen el mismo patrón de tarjeta colapsable.
- **25–25k:** lista de bolsas, lista vacía, detalle, detalle vacío, selector de
  bolsa, selector con swipe, nueva bolsa, agregar a bolsa, varios montos, valor
  y confirmación de eliminación.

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

## Pendientes

- Recorrer todos los flows en modo visualización y corregir enlaces muertos.
- Ayuda no enumera cada tema: el hub y el detalle se generan desde `src/help`;
  si cambia una categoría o se agrega un tema, se valida con `23`–`23d`.
- Ajustes no dibuja cada sección: el patrón de tarjeta colapsable se valida con
  `24`–`24d`; una sección nueva debe reutilizarlo.
- El selector y los filtros de Compras son visuales; no hay tableros de lista
  filtrada ni selector.
- El swipe se documenta con `13l`; no es un gesto reproducible en Penpot.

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
