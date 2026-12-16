# Fase 27 — Bolsas de valores a mano alzada

**Relacionado:** [Anterior: Fase 26](fase-26-estetica.md) · [Siguiente: Fase 28](fase-28-datos-ia.md) · [Índice](README.md) · [Estado](../phases.md) · [Dominio bolsas](../architecture/domains/bags.md) · [App](../../app/AGENTS.md)

**Resumen:** módulo global de “bolsas” con valores copiados desde cualquier monto visible de la app (o creados a mano). Cada valor guarda monto, signo, nombre, descripción y origen como copia independiente; el total suma y resta ítems sin mover dinero ni crear `Records`. La captura vive en `AppText`, no en cada pantalla. La parte 2 es el checklist de cobertura por bloques del drawer.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-04. Cobertura por bloques: ✅ Completo.
**Leer solo si:** necesitas el detalle de las bolsas, la captura universal o la cobertura por bloques.
**Secciones:** Parte 1 — Plan (Decisión · Alcance · Datos · Interacciones · Ayuda · Diseño · Implementación · Pruebas · Criterios · Riesgos · Estado de ejecución) · Parte 2 — Cobertura de captura por bloques (Regla · Bloques · Procedimiento · Resultado).

## Parte 1 — Plan

### Decisión

- La bolsa es un **cuaderno de cálculo**, no una cuenta: no mueve dinero, no crea
  `Records`, no afecta presupuestos, resúmenes, ahorros ni saldos. Aplicando
  `pockettool-records`, la decisión es **omitir** la integración con Registros.
- Cada valor es una **copia instantánea** del origen: monto, nombre, descripción,
  tipo, id y fecha de origen se guardan como datos propios. **Sin foreign key**
  hacia el origen; cambiar o borrar el origen no altera el ítem.
- Los ítems son **sumandos con signo**: `+` (sumar) o `−` (restar). El total de la
  bolsa es la suma algebraica.
- Las bolsas son **globales**: no pertenecen a un grupo ni a un periodo, porque
  pueden combinar valores de meses y grupos distintos.
- La captura es **transversal y automática**: `AppText` detecta montos con
  símbolo `$` en su texto y, con pulsación larga, abre la hoja “Agregar a bolsa”.
  No se integra pantalla por pantalla. Un contexto opcional `MoneySource`
  aporta el origen (tipo, id, nombre y fecha) cuando la pantalla lo conoce.
- La gestión de bolsas (crear, renombrar, borrar, agregar/editar/quitar valores)
  sigue el patrón de Grupos: **selector de bolsa en la cabecera** con pill,
  hoja de selección, swipe para editar/eliminar, editor en modal y confirmación
  de borrado. La bolsa activa se recuerda en `AsyncStorage` (`bag`).
- En la sección Bolsas la pill de grupo se sustituye por la pill de bolsa: las
  bolsas son globales y no dependen del grupo activo.
- **Nunca hay dos pills en la cabecera.** El cambio de contexto no depende de
  la sección: la pill de grupo abre `12c` y la de bolsa abre `25e`, y ambas hojas
  llevan un segmentado **Grupo | Bolsa** para cambiar al otro contexto desde
  cualquier pantalla. El icono y el subtítulo indican el contexto activo.
- La sección conserva la **lista de bolsas**; tocar una bolsa la activa y abre su
  detalle. La pill abre el selector, que incluye “Ver todas las bolsas” para
  volver a la lista.

### Alcance

**Dentro:**

1. Sección “Bolsas” en el drawer, con lista y detalle.
2. CRUD de bolsas: crear, renombrar y eliminar con confirmación.
3. CRUD de valores dentro de la bolsa: agregar manual, editar y eliminar.
4. Signo por ítem y total de la bolsa.
5. Captura universal con pulsación larga sobre cualquier monto `$` renderizado
   por `AppText`, con selector de monto si el texto contiene varios.
6. Contexto de origen `MoneySource` para congelar el nombre del origen; las
   pantallas que no lo declaren usan un origen genérico editable.
7. Chip de origen con nombre congelado.
8. i18n es/en, ayuda y diseño Bright/Dark.

**Fuera:**

- Crear registros o mover dinero desde una bolsa.
- Compartir bolsas o sincronización (el respaldo general las incluye).
- Fórmulas, paréntesis o cálculo por expresión; solo suma/resta secuencial.
- `MoneyField` y campos de edición: son entrada de datos, no montos visibles.
- Etiquetas de ejes y leyendas dibujadas dentro de SVG en gráficos: no pasan por
  `AppText`.
- Textos de compartir, notificaciones o exportaciones: no son UI seleccionable.
- Montos sin símbolo `$`: la convención pasa a mostrar siempre el símbolo; los
  casos existentes se migran.
- Orden manual por arrastre; orden por creación.
- Web.

### Datos

#### Tablas nuevas

`Bags` (`bags`):

- `id` INTEGER PK autoincremental.
- `bag_name` TEXT NOT NULL.
- `created_at`, `updated_at`, `deleted_at` (timestamps, soft delete).
- Índice `idx_bags_active` con `where: deleted_at IS NULL`.

`BagItems` (`bag_items`):

- `id` INTEGER PK autoincremental.
- `bag_id` INTEGER NOT NULL → `Bags.id` con `ON DELETE CASCADE` (única FK real).
- `item_name` TEXT NOT NULL.
- `description` TEXT nullable.
- `amount_cents` INTEGER NOT NULL, `kind: 'money'`, siempre positivo (magnitud).
- `direction` TEXT NOT NULL, default `'add'` (`'add' | 'subtract'`).
- `source_kind` TEXT NOT NULL, default `'manual'`: **texto libre corto**, sin
  enum en base de datos, para que futuras secciones se agreguen sin migración.
- `source_id` INTEGER nullable, **sin FK**: referencia informativa.
- `source_name` TEXT nullable: snapshot del nombre del origen.
- `source_date` INTEGER nullable, `kind: 'timestamp'`: fecha del dato copiado.
- `created_at`, `updated_at`, `deleted_at`.
- Índice `idx_bag_items_bag` sobre `(bag_id, id)` con `where: deleted_at IS NULL`.

`SCHEMA_VERSION` sube de 30 a 31; migración `0031_bags.ts` crea ambas tablas e
índices y se registra en `migrations/index.ts`. Actualizar `docs/database.md`,
regenerar artefactos con `npm run db:generate` y no editar `docs/schema.md` a mano.

#### Reglas de datos

- Dinero en centavos enteros; nunca dólares.
- El monto del ítem no se recalcula ni se vuelve a leer del origen después de
  copiado.
- Borrar bolsa: transacción que soft-deletea sus ítems y luego la bolsa. Borrar
  ítem: soft delete.
- `source_id` no participa en joins ni cascadas; si el origen desaparece, el
  ítem permanece.
- Nombre y descripción se generan una vez al copiar; después son editables.
- Un ítem con `direction = 'subtract'` resta al total; el monto guardado sigue
  siendo positivo.
- `source_kind` desconocido se muestra con una etiqueta genérica, nunca rompe la
  pantalla.

#### Arquitectura de captura

- `src/utils/moneyText.ts`: parser puro que encuentra montos `$` en un texto y
  devuelve monto en centavos, signo detectado y rango. Con tests.
- `src/ui/money/MoneyCaptureContext.tsx`: contexto con `capture(amounts, source)`,
  `MoneySource` (origen anidado) y un interruptor para desactivar la captura
  dentro de la propia sección de bolsas o de la hoja.
- `src/ui/primitives/AppText.tsx`: si hay proveedor y el texto contiene montos,
  agrega `onLongPress` que abre la captura. Si el consumidor ya pasa
  `onLongPress`, ese gana. Prop opcional `moneyCapture` para excepciones.
- `src/components/bags/BagCaptureProvider.tsx`: monta la hoja global, resuelve la
  bolsa destino y guarda el ítem. Se instala una vez en `app/_layout.tsx`.
- `src/components/bags/AddToBagSheet.tsx`: monto(s), signo, nombre, descripción,
  selector de bolsa y “Nueva bolsa” inline.
- `MoneySource` se usa una vez por tarjeta o sección cuando el origen es claro
  (ahorro, compra, resumen, registro, etc.); no por cada monto.

### Interacciones

#### Navegación

- Nueva sección `app/(bags)/` con `_layout.tsx` basado en `StackBase` e
  `index.tsx`; entrada “Bolsas” en el drawer.
- Una sola pantalla muestra la **bolsa activa**; no hay lista → detalle. La
  cabecera usa una **pill de bolsa** (icono, nombre, cantidad de valores,
  chevron) en lugar de la pill de grupo.
- La pill abre una hoja de selección con las bolsas, la activa marcada y
  “Nueva bolsa”; cada fila admite swipe para editar o eliminar, como el selector
  de grupos.
- Modales para crear/renombrar bolsa, agregar/editar valor y confirmar borrado.
- La bolsa activa se guarda en `AsyncStorage` (`bag`) y se restaura al abrir la
  sección; si no existe, se toma la última bolsa.

#### Captura universal

1. El usuario mantiene presionado un monto visible, por ejemplo
   `$1,250.00` en Ahorros, Compras, Resumen, Registros o Presupuestos.
2. `AppText` detecta uno o varios montos en ese texto.
3. Se abre la hoja con:
   - monto detectado (si hay varios, chips para elegir),
   - signo `+` por defecto; `−` preseleccionado si el texto mostraba un monto
     negativo,
   - nombre tomado de `MoneySource`: nombre del registro, `tipo - categoría`
     en resúmenes por categoría, ahorro, compra o etiqueta del balance,
   - descripción contextual: “Seleccionado de un registro del grupo X”,
     “Seleccionado de resumen por categoría”, etc., más la fecha si existe,
   - selector de bolsa existente y opción “Nueva bolsa” sin salir,
   - confirmar.
4. El ítem se guarda como copia; el origen no se modifica.
5. Si no hay bolsas, el flujo permite crear la primera ahí mismo.

Descripciones de ejemplo, guardadas como texto:

- es: `Ahorro «Viaje» · 4 dic 2026`, `Compra «Supermercado» · total`,
  `Resumen · Gastos de noviembre 2026`.
- en: equivalentes al momento de copiar.

#### Selector de bolsa

- Pill en la cabecera, en el lugar de la pill de grupo: icono, nombre, cantidad
  de valores y chevron. Es la única pill de la cabecera.
- La hoja incluye un segmentado **Grupo | Bolsa** para cambiar de contexto sin
  depender de la sección; la hoja de grupo (`12c`) recibe el mismo segmentado.
- Al tocarla se abre una hoja con la lista de bolsas; la activa lleva
  `check_circle`.
- Cada fila admite swipe para editar (renombrar) y eliminar; eliminar pide
  confirmación.
- Botón “Nueva bolsa” y enlace “Ver todas las bolsas” al pie de la hoja.
- Si no hay bolsas, la hoja muestra un estado vacío con el mismo CTA.
- La selección se guarda en `AsyncStorage` (`bag`) y se restaura al abrir.

#### Lista de bolsas

- Cabecera “Bolsas” con la pill de bolsa.
- Tarjetas con nombre, total con signo, cantidad de valores y marca “activa” en
  la bolsa seleccionada.
- Acciones renombrar / eliminar por fila.
- Botón “Nueva bolsa” y enlace superior.
- Tocar una tarjeta activa esa bolsa y abre su detalle.
- Estado vacío con CTA y pista de pulsación larga.

#### Pantalla de bolsa

- Cabecera “Bolsas” con la pill de bolsa; sin pill de grupo.
- Total grande con signo y color semántico.
- Lista de valores: nombre, descripción, monto con signo, acciones editar /
  eliminar.
- Botón “Agregar valor” para captura manual.
- Estado vacío: “Esta bolsa no tiene valores”, con CTA y pista breve.
- El total se actualiza al instante tras cada cambio.
- La captura universal se desactiva dentro de esta sección para evitar capturar
  los montos de la propia bolsa.

#### Editor de valor

- Campos: nombre (requerido), descripción, monto (`MoneyField`, mayor que cero) y
  operación (segmentado Sumar / Restar).
- Al editar un ítem copiado se puede cambiar todo; el origen es solo referencia y
  no se reescribe.
- Validación con `FormErrorSummary`; errores de base de datos mapeados con
  `mapDatabaseError`.

#### Estados y errores

- Vacío, carga y error de base de datos con código visible en `__DEV__` y mensaje
  traducido.
- Confirmación antes de borrar una bolsa. Para ítems, el diseño decide entre
  confirmación o swipe; no se borra sin una acción explícita.
- No aplica el hotfix de grupo global: las bolsas no usan grupo.

### Ayuda

- Nuevo tema `bags` en `src/help/registry.ts` y `src/help/types.ts`, categoría
  `tools` o `money` (se decide en diseño).
- Textos es/en en `src/lang/messages/help.ts`: qué es una bolsa, cómo capturar un
  monto con pulsación larga, cómo crear una bolsa, cómo sumar/restar,
  independencia del origen y qué **no** hace (no mueve dinero).
- Traducciones de pantalla y hoja en `src/lang/messages/bags.ts` (es/en) e índice.
- Novedades in-app solo si corresponde a la versión; se decide en release.

### Diseño

**Bloque 15 “Bolsas”**, tableros `25`–`25k` en `Bright` y `Dark`:

| Tablero | Contenido |
| --- | --- |
| `25 · Bolsas` | Lista con pill de bolsa: “Diciembre” (activa), “Viaje” y “Mudanza” con total y valores. |
| `25b · Bolsas · Vacía` | Lista sin bolsas, con CTA y pista de pulsación larga. |
| `25c · Bolsa` | Detalle de la bolsa activa: total +$2,929.50 y 3 valores. |
| `25d · Bolsa · Vacía` | Detalle sin valores, con CTA. |
| `25e · Selector de bolsa` | Hoja con “Diciembre” (activa), “Viaje”, “Mudanza”, “Nueva bolsa” y “Ver todas las bolsas”. |
| `25f · Selector · Swipe` | Fila “Viaje” desplazada con acciones Editar/Eliminar. |
| `25g · Nueva bolsa` | Modal de creación/renombrado con nombre. |
| `25h · Agregar a bolsa` | Hoja de captura: monto $1,250.00, signo +, nombre “Ahorro Viaje”, descripción “Ahorro «Viaje» · 4 dic 2026”, selector “Diciembre” y “Nueva bolsa”. |
| `25i · Agregar a bolsa · Varios` | El mismo texto contiene $1,250.00 y $320.50; chips para elegir el monto. |
| `25j · Valor · Agregar/Editar` | Modal con nombre, descripción, monto y segmentado Sumar/Restar. |
| `25k · Confirmar eliminación` | “¿Eliminar «Diciembre»? Se eliminarán sus 3 valores.” con Cancelar/Eliminar. |

- **Datos de ejemplo:** ahorro “Viaje” $1,250.00; compra “Supermercado”
  $320.50; resumen “Ingresos noviembre” $2,000.00; total de “Diciembre”
  $2,929.50. “Viaje”: +$1,250.00 − $85.00 = $1,165.00.
- **Interacciones:** drawer `Bolsas` → `25`; pill de bolsa → `25e`; pill de
  grupo → `12c`; `12c` y `25e`/`25f` se cambian con el segmentado Grupo | Bolsa;
  `25` → `25c`, `25g`, `25k`; `25c` → `25j`, `25k`; `25e` → `25f`, `25g`, `25`
  por “Ver todas” y cierre; `25f` → `25g`, `25k`; `25h` → `25g`, cierre; `25j` y
  `25k` cierran. Conectar `18 · Ahorros` (monto del ahorro) → `25h` para
  demostrar la captura universal; si editar ese tablero genera riesgo, dejarlo
  como pendiente explícito. Flows `PocketTool · Bright` y `PocketTool · Dark`
  desde `12 · Inicio`.
- **`12c · Grupo`:** crece a 340×306 y recibe el segmentado Grupo | Bolsa; el
  contenido de año y grupo baja 52 px sin cambiar datos.
- Paleta y tokens: pill igual al selector de grupos (`chipBg`, `border`,
  `primary`); total y montos con `income`/`expense`.
- **Estado:** construido en `Bright` y `Dark`; pendiente la paridad formal con
  la app.

### Implementación

- [x] Tablas `Bags`/`BagItems`, `SCHEMA_VERSION` 31 y migración `0031`.
- [x] Artefactos generados y tipos en `src/orm` e `src/interfaces`.
- [x] Dominio de total y parser de montos con pruebas.
- [x] Repositorio `useBagsRepository` con CRUD y borrado transaccional.
- [x] Captura global en `AppText`, hoja `AddToBagSheet` y proveedor.
- [x] Origen contextual en registros, resúmenes por categoría/método/tipo,
  ahorros y compras; nombre y descripción se autocompletan.
- [x] Selector de grupo con año y botón “Crear grupo” alineados.
- [x] Bloque A: dashboard con nombre/descripción contextuales; probado en Inicio.
- [x] Bloque C: fijos y financiamientos; fijo probado, financiamiento sin datos en el emulador.
- [x] Bloque D: personas, saldos, ahorros por persona y estado de cuenta; probado en Personas.
- [x] Bloque F: créditos y pagos de crédito; probado en Créditos.
- [x] Bloque I: presupuesto, líneas, no planificados, fijos y plantillas; probado en Presupuestos.
- [x] Bloque J: vehículo, combustible y mantenimiento; probado en Vehículo.
- [x] Bloque K: cierre, editor y líneas; probado en Cierre.
- [x] Sección Bolsas, lista/detalle, formularios y selector de contexto.
- [x] i18n, ayuda, `docs/database.md` y dominio de bolsas.
- [x] `typecheck`, Jest, `test:db` y lint sin errores.
- [x] APK local compilado e instalado; flujo de bolsa y captura probados en el
  emulador (crear bolsa, guardar un monto y capturar un ahorro con su origen).
- [ ] Revisión formal de paridad app ↔ Penpot.

**Verificación:** `typecheck` OK, 420 tests OK, `test:db` OK, lint con 0 errores
(115 warnings preexistentes), `docs:audit` OK y `doctor` 19/20 por versiones de
Expo ya desactualizadas antes de esta fase.

#### Cobertura de captura por bloques

El avance detallado, la regla y las notas de verificación viven en
[Parte 2](#parte-2-cobertura-de-captura-por-bloques). La regla
permanente para secciones nuevas está en [`app/AGENTS.md`](../../app/AGENTS.md).

### Pruebas

- **Parser:** `$1,250.00`, `$0.50`, `$100`, varios montos en un texto, monto
  negativo, texto sin montos, falsos positivos y separadores.
- **Contexto:** `MoneySource` anidado, captura desactivada, texto sin proveedor.
- **Dominio:** total con sumas y restas, bolsa vacía, signos, montos grandes y
  cero.
- **Base de datos:** migración; crear/renombrar/borrar bolsa; borrar bolsa
  elimina sus ítems; copiar desde un origen y comprobar independencia tras
  editar y borrar el origen; soft delete; respaldo/restauración.
- **Validación:** nombre requerido, monto mayor que cero, dirección inválida y
  origen desconocido.
- **QA manual:** pulsación larga en Ahorros, Compras, Resumen, Registros y
  Presupuestos; varios montos en una misma línea; creación de bolsa desde la
  hoja; i18n; modo oscuro; gestos dentro de listas desplazables.
- **Comandos:** `npm run typecheck`, `npm run test:db`, `npm test`,
  `npm run lint`, `npm run doctor` y `npm run docs:audit`.

### Criterios de aceptación

1. Crear, renombrar y eliminar bolsas; persisten tras reiniciar.
2. La sección Bolsas muestra la bolsa activa con una pill en la cabecera; la
   pill abre el selector y permite crear, renombrar (swipe) y eliminar.
3. Agregar valores manuales con nombre, descripción, monto y signo; editarlos y
   eliminarlos.
3. En cualquier pantalla o tab que muestre un monto con `$`, la pulsación larga
   abre la captura; funciona sin integrar la pantalla una por una.
4. Si el texto tiene varios montos, se puede elegir cuál capturar.
5. El nombre y la descripción se autogeneran cuando hay origen; si no, son
   editables con un valor genérico.
6. Cambiar o eliminar el origen no modifica el valor de la bolsa.
7. El total de la bolsa es la suma algebraica exacta en centavos y se muestra
   formateado con signo.
8. Ninguna operación de bolsa crea `Records` ni modifica saldos.
9. Una pantalla o monto nuevos quedan cubiertos por heredar `AppText`; la ayuda
   documenta la convención.
10. Todo texto está en es/en y el tema de ayuda existe.
11. Bright y Dark reflejan los tableros y la paridad está registrada.
12. Verificación completa en verde.

### Riesgos

- **Gesto poco descubrible:** pulsación larga oculta. Mitigar con pista en la
  bolsa vacía, ayuda y un `accessibilityHint`; el diseño puede proponer un
  indicador sutil.
- **Falsos positivos:** un texto con `$` que no sea dinero. El parser exige
  formato numérico; la hoja muestra el monto antes de guardar.
- **Montos sin `$`:** quedan fuera. Se adopta la convención de mostrar siempre el
  símbolo y se migran los casos existentes.
- **Conflicto con gestos de lista:** la pulsación larga sobre `Text` dentro de
  celdas o `Pressable` debe probarse en cada sección; si un contenedor la captura,
  se ajusta el orden de handlers.
- **Descripción congelada en el idioma de copia:** aceptado por ser copia; el
  usuario puede editarla.
- **Crecimiento del drawer:** valorar sección propia o agrupación en Herramientas.
- **Confusión con dinero real:** la ayuda y la UI deben decir “cálculo, no mueve
  dinero”.
- **Migración nueva sin datos previos:** riesgo bajo; probar respaldo y
  restauración.

### Estado de ejecución

**Cerrada el 2026-12-04.**

- Tablas `Bags`/`BagItems`, migración `0031` y repositorio transaccional.
- Captura universal con nombre/descripción en los bloques A–L del drawer.
- Selector de contexto Grupo | Bolsa, lista/detalle de bolsas y formularios.
- Verificación: `typecheck`, 420 tests, `test:db`, lint sin errores, `doctor`
  20/20 con dependencias de Expo alineadas y `docs:audit` verde.
- APK local compilado, instalado y probado en el emulador.
- Pendiente no bloqueante: paridad visual formal app ↔ Penpot por muestreo.




---

## Parte 2 — Cobertura de captura por bloques

### Regla

Cada bloque debe envolver sus montos capturables en `MoneySourceProvider` con
`kind`, `name`, `scope` y `groupName` cuando aplique; probar nombre y descripción
en la hoja; y actualizar la ayuda si cambia el texto visible. La regla permanente
vive en [`app/AGENTS.md`](../../app/AGENTS.md) y el dominio en
[`bags.md`](../architecture/domains/bags.md).

### Bloques

| Bloque | Vista(s) | Estado |
| --- | --- | --- |
| A | Inicio y bloques del dashboard (saldo, pendientes, ahorros, presupuesto, créditos, vehículo) | ✅ |
| B | Registros | ✅ |
| C | Compromisos: fijos y financiamientos | ✅ |
| D | Personas y compartidos | ✅ |
| E | Resumen: balance, categorías, métodos y tipos | ✅ |
| F | Créditos | ✅ |
| G | Ahorros | ✅ |
| H | Compras | ✅ |
| I | Presupuestos | ✅ |
| J | Vehículo: combustible y mantenimiento | ✅ |
| K | Cierre | ✅ |
| L | Bolsas | ✅ (captura desactivada a propósito) |
| M | Ayuda y Ajustes | N/A si no muestran montos capturables |

#### Notas de verificación

- A: probado en Inicio con `Balance de consumo` → “Seleccionado de Inicio”.
- B: probado con `Water` → “Seleccionado de un registro del grupo …”.
- C: probado con `Rent` → “Seleccionado de un fijo”. Financiamiento sin datos
  en el emulador; rutas y proveedores conectados.
- D: probado con `Saldo - Karen` → “Seleccionado de personas”.
- E: probado con `Debit expense - Super` → “Seleccionado de resumen por
  categoría”.
- F: probado con `Créditos` → “Seleccionado de créditos”; cada tarjeta usa el
  nombre del método.
- I: probado con `November` → “Seleccionado de presupuesto”; líneas y plantillas
  usan su nombre.
- J: probado con `Empana movil` → “Seleccionado de vehículo”; combustible y
  mantenimiento usan su propio `scope`.
- K: probado con `Disponible` → “Seleccionado de cierre”.
- G: probado con `Multimoney` → “Seleccionado del ahorro …”.
- H: total de compra con “Seleccionado de la compra …”.

### Procedimiento

1. Identifica los montos visibles del bloque y su dato de origen.
2. Envuelve cada monto o tarjeta en `MoneySourceProvider`.
3. Define `kind`, `name`, `scope` y `groupName`; usa los `scope` existentes en
   `bags.context` o agrega uno bilingüe.
4. Si el monto está dentro de un gesto o `Pressable`, agrega un `onLongPress`
   explícito que llame al handler de captura.
5. Prueba en claro/oscuro y actualiza esta tabla.

### Resultado

Todos los bloques A–L quedaron cubiertos; M no aplica. La regla se mantiene para
secciones nuevas en [`app/AGENTS.md`](../../app/AGENTS.md). Verificación de la
fase en [Parte 1](#parte-1-plan).

