# Checklist de paridad app ↔ Penpot

> **Archivo histórico (Penpot retirado).** No uses este documento para diseño o paridad vigente; consulta [`AGENTS.md`](AGENTS.md) y [`design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md).

**Cuándo leer:** al cerrar un bloque, revisar un cambio visual o autorizar al
builder para implementar un diseño.
**Resumen:** criterios mínimos para que el espejo de Penpot y la app representen
la misma pantalla, los mismos estados y las mismas interacciones.
**Secciones:** Estructura · Visual · Texto · Componentes · Estados ·
Interacciones · Datos · Cierre.

## Estructura

- [ ] El tablero existe en `Bright` y `Dark` con el mismo nombre y tamaño.
- [ ] La pantalla tiene cabecera, contenido, tabs y FAB si la app los tiene.
- [ ] Un tab de la app tiene un tablero propio; un modal tiene un overlay.
- [ ] Los estados especiales (cerrado, vacío, swipe) están representados.
- [ ] El tablero está en el inventario y es alcanzable desde el drawer.

## Visual

- [ ] Colores, superficies, bordes y radios usan tokens/valores del sistema.
- [ ] No hay glass ni sombras duras en el espejo.
- [ ] El espaciado y los tamaños coinciden con la captura.
- [ ] La pill de grupo está en la cabecera y no tapa el título.
- [ ] En secciones con selector propio (Bolsas), la pill del selector ocupa el
  lugar de la pill de grupo y abre su hoja.
- [ ] Dark conserva contraste y no reutiliza colores de Bright.

## Texto

- [ ] Los textos visibles salen de `t()` y están en español para el ejemplo.
- [ ] No hay “Select an option” ni claves crudas en el diseño.
- [ ] Los títulos largos se truncan igual que en la app.
- [ ] La ayuda bilingüe se actualiza si cambió una regla o un flujo.

## Componentes

- [ ] Botones, campos, selects, badges, listas y overlays provienen del kit.
- [ ] Un componente nuevo en `src/ui` se añade al kit de Penpot.
- [ ] Los iconos usan `Material Symbols Outlined`.
- [ ] Los estados disabled/loading/error solo aparecen si son estables.

## Datos

- [ ] Se usan solo columnas existentes.
- [ ] Los importes van en centavos formateados; no se inventan cuentas.
- [ ] Los datos de ejemplo son breves y representativos.
- [ ] Si falta un estado, se creó por UI/backup y se anotó.

## Interacciones

- [ ] Drawer → sección; tabs → tablero; botones → overlay/acción.
- [ ] Modales abren y cierran; confirmar/cancelar regresan al origen.
- [ ] “Ver todo” y enlaces apuntan a su sección.
- [ ] El flow se recorre en modo visualización sin enlaces muertos.
- [ ] Penpot no tiene flows extra ni destinos nulos/duplicados.
- [ ] El swipe se representa con estados, no como gesto.

## Cierre

- [ ] Captura de app y export PNG comparados.
- [ ] `docs/design/board-inventory.md` y el plan de la fase vigente actualizados.
- [ ] Hallazgos de app en la sección Hallazgos del plan de la fase vigente; si
  no hay fase activa, abre una con el hallazgo (la Fase 26 quedó
  [archivada](../legacy/fase-26-estetica.md#hallazgos)).
- [ ] `npm run docs:audit` en verde.
- [ ] El builder implementó el diseño aprobado y las pruebas pasan.

## Registro Fase 30

**2026-12-07 · Recordatorios**

- [x] Bloque 18 `28`–`28p` en Bright y Dark, misma estructura y textos.
- [x] Drawer con Recordatorios y fila en `24 · Ajustes` en ambas páginas.
- [x] `27h`/`27i` (widget y vacío) y tarjeta en `27g`.
- [x] Conexiones: drawer → 28, Ajustes → 28h, chips → 28b, FAB → 28e, fila
  manual → 28f, eliminar → 28g, hora → 28l, avisos → sección.
- [x] Flujos únicos `PocketTool · Bright`/`Dark` desde `12 · Inicio`; sin
  destinos nulos ni duplicados.
- [x] Interruptores maestro y por fuente, privacidad y estados de permiso.
- [x] Implementado: pantalla, filtros, estados, formularios, Notificaciones,
  widget y entradas de Ajustes/drawer.
- [x] Verificado en emulador (APK vc78): alta, edición, completar, permiso,
  maestro, notificación de prueba y alarma programada.
- [x] Widget registrado en el sistema con su descripción y snapshot localizado.
- [x] Widget visible en el launcher y APK vc79 validado en teléfono físico.
- [ ] Exportar `.penpot` de cierre.

## Registro Fase 29

**2026-12-06 · Widgets de Android**

- [x] `27`–`27c` y `27e`–`27g` existen en Bright y Dark, con el mismo contenido y sin flows
  extra.
- [x] Portada, tres widgets, estados, ajustes y fila `Widgets` en
  `24 · Ajustes`.
- [x] Acciones conectadas a Inicio, Resumen, Compras, Combustible, grupo, ayuda
  y alta nueva.
- [x] Tokens Bright/Dark, tipografía y datos de ejemplo (`Casa`, Diciembre 2026).
- [x] Resumen con balance principal y secundario, ingresos/gastos y límites de
  presupuesto; Compras 2×1 con filtro general/abierta/cerrada; selectores de
  resumen, compra y tamaño de texto en `27g`.
- [x] Ayuda `widgets` bilingüe y ajustes con privacidad.
- [x] APK release instalado; Resumen, Compras (estado vacío) y Gasolina
  renderizados con snapshot real. R8 conserva las tres clases de widget.
- [x] APK final vc65 instalada aceptando el aviso de MIUI.
- [x] Deep links `quick-record`, `/shopping?new=1`, `/widgets` y `/fuel?new=1`
  probados en teléfono.
- [ ] Previews PNG del catálogo del launcher (hoy usa el icono).
- [ ] QA manual de Resumen, Compras y Gasolina en teléfono y launcher alternativo.

## Registro Fase 28

**2026-12-05 · Datos e IA**

- [x] `26`–`26n` y `23e`–`23f` existen en Bright y Dark, con flow único.
- [x] Drawer antes de Ajustes, switch `ai` en Experiencia y pill de grupo.
- [x] Exportar compacto con chips + “Editar”, previsualización y acciones.
- [x] Importar con estados, errores por ruta, confirmación y resultado.
- [x] Agente con prompt, token, tareas, Compromisos y Vehículo.
- [x] Ayuda compartible y tema `aiData` con flujo de ejemplo.
- [x] APK instalado y flujo exportar → copiar → importar → presupuesto probado.
- [ ] Recorrido manual de todos los flows en modo visualización.
- [ ] Tablero de resultado de importación (toast/acciones) en Penpot.

## Registro Fase 31

**2026-12-07 · Combustible, filtros, comparativa y ahorros**

- [x] `21i`, `21j`, `21k`, `21m` y `11b` existen en Bright y Dark.
- [x] Interacciones: Comparar → `21j`; Simular → `21k`; cierres de overlays.
- [x] Datos de ejemplo con unidades de consumo, costos en centavos y grupos.
- [x] Implementado en la app: configuración colapsable única, resumen en pills,
      botón flotante con Cancelar selección, derivado equivalente y precisión
      global 1–6 con recorte de ceros.
- [x] QA visual en emulador: configuración, resumen, segmentos y barra flotante.
- [x] Ayuda bilingüe, plan, arquitectura y paridad documentados.
- [ ] Actualizar `21b`/`21i`–`21k` con la UI final y exportar PNG comparativos;
      queda como deuda de espejo, no bloquea la app validada.
- [ ] Recorrer el flow visual completo de Penpot sin enlaces muertos.
