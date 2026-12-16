# Fase 25 — Diseño en Penpot desde cero

**Relacionado:** [Anterior: Fase 23](fase-23-lista-compras.md) · [Siguiente: Fase 25.1](fase-25-1-grupo-global.md) · [Índice](README.md) · [Estado](../phases.md) · [Diseño](../design/overview.md) · [Inventario de tableros](../design/board-inventory.md)

**Resumen:** rediseño bloque a bloque desde la app real (code-to-design), con dos páginas Penpot (Bright y Dark), estética sólida sin glass, todas las funciones y colores conservados e interacciones equivalentes a la app. La parte 2 es la continuación con estado, entorno y datos de ejemplo para retomar el trabajo.
**Estado:** ✅ Finalizada y archivada (2026-12-03).
**Leer solo si:** necesitas el detalle del espejo de Penpot, los bloques, las interacciones, los datos de ejemplo, las verificaciones o cómo se retomó la fase.
**Secciones:** Parte 1 — Diseño (Estado · Decisión · Bloques · Flujo de trabajo · Hallazgos · Alcance · Prerrequisitos · Interacciones · Datos · Criterios · Verificación · Riesgos · No objetivos) · Parte 2 — Continuación (Estado · Penpot · Bloques restantes · Interacciones · Revisión de flows · Entorno · Datos · Hallazgos · Reanudar).

## Parte 1 — Diseño

### Decisión

- **Un bloque = una sección del drawer** con sus tabs, botones y modales
  internos. No se diseña por componentes sueltos ni por pantallas aisladas.
- Los bloques se construyen **en el orden del drawer**, de arriba abajo.
- El **Bloque 1** es el propio drawer más los fundamentos: tokens de color,
  tipografía, espaciado, radios, superficies y el kit de componentes de
  `src/ui`.
- **Dos páginas:** `Bright` (tema claro) y `Dark` (tema oscuro). Cada bloque
  agrega sus tableros a ambas páginas. No se usan dos archivos ni una página por
  bloque.
- **Code-to-design:** la app real es la referencia. Por cada bloque se prueba la
  app en el emulador, se toman capturas, se lee el código de la pantalla y sus
  componentes, y recién entonces se dibuja en Penpot.
- **Interacciones equivalentes:** si un botón abre una modal, el prototipo abre
  un overlay; si un componente es swipe, el prototipo muestra los estados de
  editar y eliminar. El drawer y las tabs navegan de verdad en el modo de
  visualización.
- **Se elimina el glassmorphism:** superficies sólidas, fondo `surfaceMuted` y
  borde de 1 px. Se conservan funciones, botones, modales y colores
  representativos.
- El **código sigue siendo la fuente de verdad**; Penpot es un espejo navegable y
  editable. Esta fase no cambia la app.
- **Todo hallazgo se registra:** cualquier defecto, deuda técnica o mejora de la
  app que apareciera al recorrerla se anotó con su ID, evidencia y prioridad en
  el [plan de la Fase 26](fase-26-estetica.md#hallazgos).
  No se corrigió en esta fase.
- **Datos de ejemplo:** si una sección no tiene datos para mostrar su estado
  completo, se crean datos de ejemplo (por UI o respaldo) antes de diseñarla.
- Los datos de los catálogos usan solo columnas existentes. No se agregan campos
  ni migraciones para que el diseño “quepa”.

### Bloques

| # | Bloque | Contenido del bloque | Estado |
| --- | --- | --- | --- |
| 1 | Drawer + fundamentos | Tokens de color, tipografía, espaciado, radios, superficies, kit de `src/ui`, drawer abierto y estados de ítem activo/inactivo | ✅ Construido |
| 2 | Inicio | Pantalla principal, hero, secciones, acciones rápidas y modales alcanzables | ✅ Construido |
| 3 | Registros | Registros, Métodos, Categorías, Tipos de pago y Tipos de registro; alta, edición, filtros y swipe | ✅ Construido |
| 4 | Compromisos | Compromisos, Financiamientos, Por tipo de registro, Por método, Por categoría y Por tipo de pago | ✅ Construido |
| 5 | Personas | Listado, estado de cuenta, alta, edición y pago | ✅ Construido |
| 6 | Resumen | Resumen, Por método, Por categoría y Por tipo de pago | ✅ Construido |
| 7 | Créditos | Resumen de tarjetas, consumo, límites y cortes | ✅ Construido |
| 8 | Ahorros | Metas, aportes, retiros, detalle y progreso | ✅ Construido |
| 9 | Lista de compras | Lista abierta y cerrada, ítems, totales, nueva lista, artículo, compra, escaneo, revisión y confirmaciones | ✅ Construido |
| 10 | Presupuestos | Plan, saldo esperado, comparación, categorías, plantillas, editor y aplicar plantilla | ✅ Construido |
| 11 | Vehículo | Vehículo, Combustible, Mantenimiento, Recordatorios y formularios | ✅ Construido |
| 12 | Cierre | Historial, editor, línea, confirmación y cierre final | ✅ Construido |
| 13 | Ayuda | Hub, tema, búsqueda sin resultados y novedades | ✅ Construido |
| 14 | Ajustes | Experiencia, idioma, grupos, respaldo y confirmación | ✅ Construido |

Cada tab de una sección es un tablero propio dentro de su bloque. Cada modal es
un tablero overlay enlazado desde el botón que lo abre; no se cuenta como
pantalla.

### Flujo de trabajo

1. **Preparar datos:** abrir la sección en el emulador con datos
   representativos; si falta un caso para ver la vista completa, crearlo antes
   de capturar. Si hace falta, usar la galería `app/gallery.tsx`.
2. **Capturar:** snapshot del emulador en claro y oscuro, guardado fuera del
   repositorio.
3. **Leer código:** pantalla, tabs, botones, modales, `SwipeAction`, estados
   vacíos y textos reales.
4. **Construir:** tableros en `Bright` y `Dark` con nombres semánticos; un
   tablero por tab y overlays para las modales.
5. **Conectar:** drawer → sección, tab → tab, botón → overlay, swipe → estados
   de editar/eliminar, cerrar → volver a la pantalla de origen.
6. **Comparar:** exportar PNG de cada tablero y contrastarlo con la captura;
   corregir diferencias de jerarquía, espaciado y color.
7. **Registrar:** anotar desviaciones, datos faltantes y decisiones del bloque;
   todo hallazgo de la app quedó como FF en el
   [plan de la Fase 26](fase-26-estetica.md#hallazgos).
8. **Cerrar el bloque:** dejar el bloque navegable en ambas páginas y continuar
   con el siguiente sin tocar la app.

### Hallazgos del Bloque 1

- **Drawer real:** 343 dp de ancho, ítem de 54 dp, pill activa de 12 a 343 con
  radio 27 y `primary` al 12 %, icono de 24 a 28 y etiqueta de 16 a 64.
- **Textos reales en español:** Inicio, Finanzas, Compromisos, Personas,
  Resumen, Créditos, Ahorros, Compras, Presupuestos, Vehículo, Cierre, Ayuda y
  Configuraciones. Salen de `t()`; el diseño usa español como ejemplo.
- **Formularios:** etiqueta 14/600 en `textMuted`, entrada 16, ayuda 12, alto 48,
  multilínea 112 y deshabilitado con opacidad 0.6.
- **Datos:** botones 16 (small 14), badges 12, títulos de lista 16, subtítulos 12,
  resumen 14/20 y tarjeta con título 20.
- La app todavía conserva `Surface variant='glass'`; el diseño lo reemplaza por
  superficie sólida y borde de 1 px.
- **Inicio:** 5 bloques visibles por defecto (Saldo, Pendientes, Presupuesto,
  Ahorros y Últimos movimientos); Personas, Créditos, Vehículo y Cierre empiezan
  ocultos y se administran en “Tu panel”.
- **Editor:** es un estado de Inicio, no un modal; lleva “Restablecer”, “Listo”,
  bloques visibles con ojo y arrastre, bloques ocultos y acciones rápidas.
- **Grupo:** el selector es un `SelectField` con año y opción seleccionada; el
  `SwipeAction` permite editar o eliminar el grupo.
- **Nuevo registro:** el FAB abre “Crear item”. La app muestra “Select an option”
  sin traducir; el diseño usa “Selecciona una categoría”.
- **Registros:** 5 tabs con iconos en la barra inferior; el listado solo abre la
  edición por swipe, no por toque. El filtro es un modal con filtros, columnas
  avanzadas y orden.
- **Catálogos:** Métodos muestra la tarjeta visual y los datos de crédito;
  Categorías solo el nombre; Tipos de pago y de registro usan la barra de color.
- **Formularios de catálogo:** Método (nombre, tipo, tarjeta, representación y
  color), Categoría (nombre), Tipo de pago (nombre y color) y Tipo de registro
  (nombre, efecto y color).
- Los defectos de la app detectados al recorrerla quedaron registrados como
  FF-01 a FF-19 en el
  [plan de la Fase 26](fase-26-estetica.md#hallazgos);
  no se corrigieron en esta fase.
- **Compromisos:** en realidad tiene 6 tabs, no 5; la sexta es “Por tipo de
  pago”. Los resúmenes comparten los chips Tu parte/Compartido/Total/Propio
  bruto y el card de financiamientos título y enlace se solapan en la app; el
  diseño usa 18/14 para evitar el salto de línea.
- **Modales de Compromisos:** alta de transacción fija con gasto compartido y
  alta de financiamiento con tipo, montos, tasa y plazo.
- **Personas:** una sola tab; la tarjeta muestra pagado por ti, pagado por ella,
  saldo y acciones. “Movimientos” abre el estado de cuenta con pagos y compras
  compartidas; sin movimientos no hay detalle.
- **Datos de Personas:** se creó una cena compartida del 50 % y un pago parcial
  para que el saldo y el estado de cuenta se vean completos.
- **Resumen:** 4 tabs; dos filas de chips (Consumo/Caja y desglose) y tarjetas
  de Balance, Plan del periodo y Resumen por tipo. Las tabs por método,
  categoría y tipo de pago expanden subfilas por tipo de registro.
- **Resumen y crédito:** “Credit expenses” aparece en $0 aunque exista una
  compra a crédito de $450; queda como hallazgo FF-14 para confirmar si el
  efecto `=` debe excluirse del resumen.
- **Créditos:** vista única sin tabs ni acciones; muestra resumen de tarjetas y
  una tarjeta visual por método de crédito. Alta, edición y pagos viven en
  Métodos y Registros. Con límite 0 la utilización queda en 0 % (FF-15).
- **Ahorros:** vista única con selector, tarjeta de saldo, aporte mensual, meta y
  gráfico de progreso. Los movimientos muestran aporte, fecha, parte y nota.
- **Datos de Ahorros:** se crearon dos movimientos válidos (`initial` y
  `deposit`) para que el gráfico y el historial se vean completos.
- **Compras:** la pantalla abre con cabecera “Listas de compras”, selector,
  filtros Abiertas/Cerradas/Todas, tarjeta de lista, total, artículos con check,
  editar/eliminar y las acciones Agregar artículo/Cerrar lista. El escaneo se
  ofrece como botón “Escanear” en la cabecera.
- **Estados de Compras:** `19j` muestra la lista cerrada con registro vinculado;
  `19k` la lista cerrada sin registro y el botón “Registrar compra”. El flujo
  cierre → compra → registro vinculado queda navegable.
- **Modales de Compras:** nueva lista, artículo, compra, escaneo, revisión de
  factura, cerrar lista, eliminar lista y eliminar artículo.
- **Datos de Compras:** el emulador solo tenía una lista con un artículo; el
  diseño usa tres artículos de ejemplo (Leche, Pan, Café) y precios
  representativos para mostrar total, marcado y desmarcado. El selector y los
  filtros son visuales; no hay tableros de selector ni de lista filtrada.
- **Plural en Compras:** con un solo artículo la app muestra “1 artículos” y
  “0 de 1 marcados”; queda como FF-17, sin corregir en esta fase.
- **Presupuestos:** sin plan muestra las seis formas de crearlo; con plan
  muestra modos Tu parte/Compartido/Total/Propio bruto, resumen planificado vs
  real, saldo esperado, comparación, categorías y acciones de plantilla.
- **Plantillas:** listado con predeterminada, duplicar, editar y eliminar;
  editor con nombre, descripción, notas, predeterminada, total y categorías.
- **Diseño del hotfix:** la pill de grupo se añadió a las cabeceras de los
  tableros existentes; Compra usa “Grupo activo” y Editar registro incorpora el
  campo Grupo con la ayuda de mover sin cambiar fecha.
- **Vehículo:** 4 tabs (Vehículo, Combustible, Mantenimiento y Recordatorios),
  selector y edición de vehículo, visual, resumen de odómetro/consumo/gasto,
  próximo aceite y accesos rápidos.
- **Combustible:** unidades de consumo y volumen, resumen de gasto/consumo,
  gráfico de cargas y listado con fecha, estación, volumen, total y odómetro.
- **Mantenimiento y recordatorios:** historial con costos y próximos avisos;
  recordatorios con fecha, odómetro y estado.
- **Formularios de Vehículo:** carga de combustible, mantenimiento,
  recordatorio y alta/edición de vehículo. Los formularios de gasto muestran el
  grupo activo y no duplican el selector global.
- **Cierre:** historial con borrador/finalizado, aviso de que es solo cálculo,
  editor con nombre, fecha, periodo, balance, secciones, resultado, notas y
  acciones; línea y confirmación de finalización; estado vacío.
### Alcance

- Fundamentos: color, tipografía, espaciado, radios, alturas de control y
  superficies.
- Kit de componentes de `src/ui`: primitivas, acciones, formularios, overlays,
  feedback, datos, listas y filtros.
- Las 14 entradas del drawer, en su orden real, con sus tabs.
- Los modales, diálogos y confirmaciones que abre cada sección.
- Los estados de swipe con sus acciones de editar y eliminar.
- Drawer y tabs navegables en el modo de visualización de Penpot.

Fuera de alcance: cambiar código de la app, agregar migraciones o campos,
replicar estados transitorios (teclado abierto, spinners, toasts) y duplicar
cada variante secundaria de un modal.

### Prerrequisitos

Verificados el 2026-11-29:

| Requisito | Estado |
| --- | --- |
| Docker Engine + Compose | ✅ 29.10.1; Penpot 2.18 con 8 contenedores activos |
| Penpot | ✅ `http://localhost:9001` responde 200 |
| MCP de Penpot | ✅ contenedor `penpot-mcp`; MCP remoto configurado global y conectado |
| Archivo de diseño | ✅ `Pockettool` con `Page 1` vacía; se usa tal cual |
| Node 22 | ✅ v22.23.5 vía `nvm`; `node_modules` instalado |
| Manifiesto de tokens | ✅ `npm run penpot:tokens` genera 126 colores (63 bright + 63 dark) y 7 tipografías |
| Android Studio | ✅ en ejecución; JBR en `/opt/android-studio/jbr` |
| Emulador + `adb` | ✅ AVD `Medium_Phone_API_37.0`; `emulator-5554`, 1080×2400, modo claro |
| App instalada | ✅ APK `4.0.7` instalado con `JAVA_HOME=/opt/android-studio/jbr` |
| KVM | ✅ `/dev/kvm`; usuario en grupo `docker` |
| RAM | ⚠️ 14 GiB; 9 GiB disponibles con el emulador abierto |
| Capturas locales | ✅ en `/tmp/opencode/shots`, fuera del repositorio |

`podman` está instalado pero no se usa: el stack de Penpot vive en Docker.
`ANDROID_HOME` ya está exportado; Node se carga con `nvm`. Para compilar, fijar
`JAVA_HOME=/opt/android-studio/jbr` antes de `npm run apk-local` y verificar que
Gradle tome ese JDK.

### Interacciones

- **Drawer:** el ítem activo usa `primary`; el inactivo, `textMuted`; fondo
  `surface`. Cada fila navega a su sección.
- **Tabs:** la tab activa se marca con el color primario y navega a su tablero;
  las tabs ocultas por `advancedCatalogs` se dibujan igual, con nota de que la
  app puede ocultarlas.
- **Modales:** overlay con fondo `overlay`, superficie sólida y borde; cierre por
  botón, confirmación y cancelación como en la app.
- **Swipe:** estado normal, revelado a la izquierda con editar (`warning`) y
  revelado a la derecha con eliminar (`danger`); el eliminar abre el diálogo de
  confirmación.
- **Estados de lista:** vacío, carga y error solo cuando la pantalla real los
  muestre de forma estable.
- Las interacciones viven dentro de cada página; no cruzan entre `Bright` y
  `Dark`.
- **Estado:** 725 por página: 273 navegaciones, 296 overlays y 156 cierres.
  Incluyen drawer, menú, tabs, acciones, formularios, diálogos, filas, Compras,
  Presupuestos, Vehículo, Cierre, Ayuda y Ajustes.
- **Flujos:** `PocketTool · Bright` y `PocketTool · Dark`, ambos desde
  `12 · Inicio`.
- **Compras:** el cierre abre el estado cerrado sin registro; “Registrar compra”
  abre el modal de compra y su confirmación lleva al estado cerrado con registro.
  El escaneo abre la revisión y esta continúa al modal de compra.
- **Presupuestos:** “Gestionar plantillas” y “Guardar como plantilla” abren
  Plantillas; “Agregar categoría” y “Agregar” abren el formulario de línea;
  “Aplicar plantilla” abre su modal; “Nueva plantilla” y editar abren el editor.
  “Ver todo” del bloque Presupuesto de Inicio y “Editar plan” de Resumen abren el
  plan.
- **Vehículo:** tabs, alta/edición de vehículo, carga de combustible,
  mantenimiento, recordatorio y accesos rápidos del resumen.
- **Cierre:** historial, editor, línea, finalizar, vacío y final de solo lectura.
- **Ayuda:** temas del catálogo → tema; novedades → modal; el tema enlaza a
  relacionados. Solo se dibujan ejemplos, no cada tema del catálogo.
- **Ajustes:** secciones colapsables, grupos, respaldo y confirmación de
  restaurar; el resto reutiliza el patrón.
- **Personas:** estado de cuenta y pago parcial en `15e`.
  El swipe se representa con `13l`, no como gesto real.

### Datos

- **Métodos:** `method_name`, `payment_type_id`, `closing_date`, `payment_date`,
  `credit_limit`, `is_credit_card`, `visual_kind`, `card_brand`, `card_style`,
  `card_color`, `card_last4`, `card_holder`, `card_issuer`.
- **Categorías:** solo `category_name`; sin color, uso ni monto.
- **Tipos de pago:** `payment_type_name` y `payment_color`.
- **Tipos de registro:** `type_name`, `effect` (`+`, `−`, `=`) y
  `record_color`.
- Los catálogos avanzados dependen de `advancedCatalogs`; el diseño los cubre,
  pero la app puede ocultarlos.
- Los importes se muestran como centavos formateados; el diseño no inventa
  cuentas, bancos ni campos.

### Criterios

1. Existe el archivo `Pockettool` con las páginas `Bright` y `Dark`, los
   fundamentos, el kit y los 14 bloques del drawer.
2. No hay glass ni sombras duras; se conservan funciones, botones, modales y
   colores representativos.
3. Cada bloque incluye sus tabs, botones y modales internos; los catálogos usan
   solo campos existentes.
4. Drawer y tabs navegan dentro de cada página y los flows son funcionales.
5. Los modales se abren y cierran como en la app; el swipe muestra editar y
   eliminar y el borrado pide confirmación.
6. La documentación queda actualizada y `docs:audit` pasa; no se tocó la app.

### Verificación

- `docker compose ps` / `docker ps` y smoke test del MCP.
- `npm run typecheck`, `npm run test:db`, `npm test`, `npm run lint`.
- `npm run apk-local` con `JAVA_HOME=/opt/android-studio/jbr`; instalación por
  `adb` y capturas en claro y oscuro.
- `npm run penpot:tokens` y export PNG de cada tablero para comparar.
- `npm run docs:audit` al cerrar cada bloque relevante.

### Riesgos

- **Build Android:** el JDK del sistema no compila; usar el JBR de Android
  Studio y no el `java` del `PATH`.
- **Docker + Penpot:** puertos y volúmenes del stack; el plugin debe reabrirse
  en el navegador cuando se pierde la sesión del MCP.
- **RAM:** 14 GiB reales; el emulador es el mayor consumidor. Cerrar tableros o
  usar el teléfono por `adb` cuando se compile.
- **Pestaña de Penpot:** el navegador puede suspenderla; construir por lotes y
  exportar PNG tras cada bloque.
- **Deriva de esquema:** si un dato no existe, se propone en otra fase; no se
  dibuja como si existiera.
- **Interacciones sin probar:** ya están conectadas y los flujos existen, pero
  falta recorrerlas en el modo de visualización de Penpot; los enlaces a bloques
  futuros quedan pendientes por diseño.

### No objetivos

- Cambiar código de la app en esta fase.
- Agregar migraciones, campos o funcionalidades.
- Rediseñar la identidad visual o quitar acciones existentes.
- Replicar cada estado transitorio o modal secundario.


---

## Parte 2 — Continuación

### Estado

- **14 de 14 bloques** construidos en las páginas `Bright` y `Dark`.
- **94 tableros por página** (188 en total).
- **Interacciones conectadas:** 725 por página (273 navegaciones, 296 overlays y
  156 cierres). Incluyen drawer, menú, tabs, acciones, formularios, diálogos,
  filas de Registros, Compras, Presupuestos, Vehículo, Cierre, Ayuda y Ajustes.
- **Flujos:** `PocketTool · Bright` y `PocketTool · Dark`, desde `12 · Inicio`.
- **Pendiente al pausar:** recorrer los flujos en el modo de visualización.
- **Pausa temporal:** fixes de grupo global, registros y ahorros implementados;
  ver [`fase-25-1-grupo-global.md`](fase-25-1-grupo-global.md). La página
  Penpot `Propuestas` contiene el diseño de esos cambios.
- Plan archivado: [Parte 1](#parte-1-diseño).
- Hallazgos de la app: FF-01 a FF-19 en el
  [plan de la Fase 26](fase-26-estetica.md#hallazgos).
- La app no se modificó; solo se cargaron datos de ejemplo mediante un respaldo.

### Penpot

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

### Bloques restantes

No quedaban bloques. Al pausar faltaba recorrer los flows en modo
visualización y corregir enlaces; el usuario declaró la fase cerrada el
2026-12-03.

### Interacciones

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

### Revisión de flows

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

### Entorno

- Linux, Docker con Penpot 2.18 en `http://localhost:9001` y MCP de Penpot.
- Android Studio con el AVD `Medium_Phone_API_37.0`.
- APK instalado: `com.empanada.PoketTool` versión `4.0.7`.
- Capturas de referencia en `/tmp/opencode/shots` (fuera del repositorio).
- Si el navegador suspende Penpot, enfocar la pestaña y reintentar el MCP.
- `removeInteraction` de Penpot solo actúa sobre la página abierta, aunque
  `addInteraction` funciona en segundo plano. Abrir la página antes de limpiar
  interacciones y verificar el resultado en una llamada aparte.

### Datos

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

### Hallazgos

- Los hallazgos FF-01 a FF-19 (i18n, fechas, unidades, respaldo,
  financiamientos, registros, personas, créditos y ahorros) quedaron absorbidos
  por el [plan de la Fase 26](fase-26-estetica.md#hallazgos).
- Regla: todo hallazgo nuevo se registra con ID y evidencia antes de cerrar un
  bloque.
- Regla: si faltan datos para ver una vista completa, se crean antes de diseñar.

### Reanudar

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

