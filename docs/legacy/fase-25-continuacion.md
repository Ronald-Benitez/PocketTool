# Fase 25 — Continuación

**Leer solo si:** necesitas reconstruir el estado exacto, el entorno, los datos
de ejemplo y los pasos con los que se retomó la Fase 25.
**Resumen:** estado exacto, pendientes y pasos para continuar la Fase 25 sin
repetir trabajo.
**Secciones:** Estado · Penpot · Bloques restantes · Interacciones · Entorno ·
Datos · Hallazgos · Reanudar.
**Estado:** Finalizada y archivada (2026-12-03). **Fecha:** 2026-12-03.

## Estado

- **14 de 14 bloques** construidos en las páginas `Bright` y `Dark`.
- **94 tableros por página** (188 en total).
- **Interacciones conectadas:** 725 por página (273 navegaciones, 296 overlays y
  156 cierres). Incluyen drawer, menú, tabs, acciones, formularios, diálogos,
  filas de Registros, Compras, Presupuestos, Vehículo, Cierre, Ayuda y Ajustes.
- **Flujos:** `PocketTool · Bright` y `PocketTool · Dark`, desde `12 · Inicio`.
- **Pendiente al pausar:** recorrer los flujos en el modo de visualización.
- **Pausa temporal:** fixes de grupo global, registros y ahorros implementados;
  ver [`fixes-grupo-global-plan.md`](fixes-grupo-global-plan.md). La página
  Penpot `Propuestas` contiene el diseño de esos cambios.
- Plan archivado: [`fase-25-diseno-penpot-plan.md`](fase-25-diseno-penpot-plan.md).
- Hallazgos de la app: FF-01 a FF-19 en el
  [plan de la Fase 26](../plans/fase-26-estetica-limpia-y-correcciones-plan.md#hallazgos).
- La app no se modificó; solo se cargaron datos de ejemplo mediante un respaldo.

## Penpot

- Archivo `Pockettool`, páginas `Bright` y `Dark`.
- Mantenimiento: [`docs/design/`](../design/overview.md) y skill
  `pockettool-design`; inventario en
  [`board-inventory.md`](../design/board-inventory.md).
- Sets de tokens: `Color · Bright` (63), `Color · Dark` (63), `Scale` (17) y
  `Typography` (11). Temas `Bright` y `Dark`; ambos incluyen escala y tipografía.
- Bloques terminados:
  - 01–11: fundamentos, kit, drawer.
  - 12–12j: Inicio y sus estados/modales.
  - 13–13l: Registros, catálogos, filtros, swipe y formularios.
  - 14–14h: Compromisos, resúmenes, fijo y financiamiento.
  - 15–15e: Personas, formulario, eliminación, estado de cuenta y pago.
  - 16–16d: Resumen y sus 3 desgloses.
  - 17: Créditos.
  - 18–18c: Ahorros, movimiento y formulario.
  - 19–19k: Compras abierta, cerrada con y sin registro, nueva lista, artículo,
    compra, escaneo, revisión y confirmaciones.
  - 20–20e: Presupuestos, plantillas, agregar categoría, editor de plantilla y
    aplicar plantilla.
  - 21–21h: Vehículo, combustible, mantenimiento, recordatorios y formularios.
  - 22–22f: Cierre, editor, línea, finalizar, vacío y final de solo lectura.
  - 23–23d: Ayuda, tema, búsqueda sin resultados y novedades. El resto del
    catálogo se genera solo; el diseño muestra ejemplos.
  - 24–24d: Ajustes, grupos, respaldo y confirmación de restaurar.
- Hotfix reflejado en el diseño: pill de grupo en las cabeceras de los tableros
  existentes, Compra con “Grupo activo” de solo lectura y Editar registro con
  campo Grupo.

## Bloques restantes

No quedaban bloques. Al pausar faltaba recorrer los flows en modo
visualización y corregir enlaces; el usuario declaró la fase cerrada el
2026-12-03.

## Interacciones

Conectadas y verificadas por datos en ambas páginas:

- Drawer completo a las secciones existentes y cierre por `overlay`.
- Menú de cada sección al drawer; tabs de Registros, Compromisos y Resumen a su
  tablero.
- Inicio: personalizar, grupo, tooltips, alta rápida y “Ver todo” de Saldo,
  Pendientes, Ahorros y Últimos movimientos.
- Formularios y diálogos: apertura como overlay y cierre por botón, cancelar o
  confirmar.
- Registros: filtros, grupo, alta, filas y estados de swipe.
- Personas: alta, edición, eliminación, estado de cuenta y pago.
- Compras: nueva lista, artículo, compra, escaneo, revisión, cierre,
  confirmaciones y estados cerrados con/sin registro vinculado.
- Presupuestos: plan, plantillas, agregar categoría, editor de plantilla,
  aplicar plantilla y accesos desde Inicio/Resumen.
- Vehículo: tabs, vehículo, combustible, mantenimiento, recordatorios y sus
  formularios.
- Cierre: historial, editor, línea, finalizar, vacío y final de solo lectura.
- Ayuda: hub, tema, búsqueda sin resultados y modal de novedades; solo ejemplos
  del catálogo.
- Ajustes: secciones colapsables, grupos, respaldo y confirmación.
- Flujos `PocketTool · Bright` y `PocketTool · Dark` desde `12 · Inicio`.

## Revisión de flows

- **Cierre final:** `22f` de solo lectura con Cerrar y Reabrir; la fila Final del
  historial ya no abre el editor en borrador.
- **Pill de grupo:** abre `12c` desde las 38 cabeceras que la muestran.
- **Plantilla:** `20d` corrigió menú y pill heredados que abrían registro.
- **Revisión de compra:** `19f` abre `19d` como overlay, no como pantalla.
- **Personas:** “Registrar pago” abre `15e` con dirección, monto, fecha, grupo y
  notas; confirmar cierra el modal.
- **Estados sin entrada:** `13l` swipe, `22e` vacío y `23c` sin resultados son
  documentación de estado, no pantallas navegables.

Pendiente por depender de pantallas no diseñadas:

- Ninguno bloqueante.
- El selector y los filtros de Compras son visuales; no hay tableros de lista
  filtrada ni de selector.
- El swipe se documenta con `13l`; Penpot no reproduce el gesto.

## Entorno

- Linux, Docker con Penpot 2.18 en `http://localhost:9001` y MCP de Penpot.
- Android Studio con el AVD `Medium_Phone_API_37.0`.
- APK instalado: `com.empanada.PoketTool` versión `4.0.7`.
- Capturas de referencia en `/tmp/opencode/shots` (fuera del repositorio).
- Si el navegador suspende Penpot, enfocar la pestaña y reintentar el MCP.
- `removeInteraction` de Penpot solo actúa sobre la página abierta, aunque
  `addInteraction` funciona en segundo plano. Abrir la página antes de limpiar
  interacciones y verificar el resultado en una llamada aparte.

## Datos

La app tiene un dataset de ejemplo cargado por importación:

- Grupo `Default Group` (noviembre 2026) y 7 registros.
- Compromisos: `Rent`, $1200, día 1.
- Financiamiento: `Laptop`, $1000 financiados, cuota $90.26, 15 %, 12 meses.
- Ahorros: `Viaje`, $500, meta $1500, movimientos inicial $400 y aporte $100.
- Personas: `Maria`, cena compartida del 50 % y pago parcial; saldo $30.
- Presupuesto: 4 categorías de ejemplo (Vivienda, Comida, Transporte y Ocio);
  planificado $1,600, real $1,650. Plantillas Casa, Vacaciones y Mensual.
- Vehículo: `Mi carro` con cargas de combustible, mantenimientos y
  recordatorios de ejemplo.
- Compras: `Super semanal` con Leche en la app; el diseño usa Leche, Pan y Café
  con precios de ejemplo para mostrar total, marcado y desmarcado.
- Cierre: `Cierre de noviembre` en borrador con disponible $2,300,
  obligaciones $1,500 y restante $800.
- Créditos: Visa con consumo de $1450; MasterCard sin consumo.

El respaldo usado está en `/sdcard/Download/pockettool-sample.sql`. La app crea
un respaldo previo antes de cada importación en su caché.

## Hallazgos

- Los hallazgos FF-01 a FF-19 (i18n, fechas, unidades, respaldo,
  financiamientos, registros, personas, créditos y ahorros) quedaron absorbidos
  por el [plan de la Fase 26](../plans/fase-26-estetica-limpia-y-correcciones-plan.md#hallazgos).
- Regla: todo hallazgo nuevo se registra con ID y evidencia antes de cerrar un
  bloque.
- Regla: si faltan datos para ver una vista completa, se crean antes de diseñar.

## Reanudar

1. Abrir Docker/Penpot y el AVD; comprobar `docker ps` y `adb devices`.
2. Confirmar que el MCP de Penpot responde y que el archivo `Pockettool` está
   abierto en el plugin.
3. Leer el plan y este documento; revisar los Bloques 1–14.
4. Probar los flujos `PocketTool · Bright` y `PocketTool · Dark` en el modo de
   visualización.
5. Corregir enlaces muertos y exportar los tableros afectados.
6. Actualizar plan, `docs/phases.md`, este documento y `docs:audit`.

Comandos útiles:

```bash
# Emulador (si no está abierto)
emulator -avd Medium_Phone_API_37.0 -no-boot-anim &
adb wait-for-device
adb devices

npm run typecheck
npm run test:db
npm test
npm run lint
npm run doctor
npm run docs:audit
npm run ci
```

Para recompilar el APK:

```bash
JAVA_HOME=/opt/android-studio/jbr npm run apk-local -- --no-prebuild
adb install -r dist/apk-local/PocketTool-4.0.7.apk
```
