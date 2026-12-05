# Fase 28 — Datos e IA: export/import por bloques y agente

**Cuándo leer:** al planificar, diseñar o implementar el puente local entre
PocketTool y una IA externa (exportar contexto, importar resultados y prompts).
**Resumen:** nueva sección “Datos e IA” que exporta datos por bloques en un
formato JSON legible por IA, importa resultados validados sin borrar nada,
genera plantillas y prompts por tarea, y produce un *system prompt* de agente
con los catálogos actuales y un aviso cuando quedan desactualizados. Todo es
local: archivos, portapapeles y el compartir del sistema; sin servidores.
**Secciones:** Decisión · Alcance · Bloques · Contrato · Arquitectura ·
Interacciones · Experiencia · Ayuda · Diseño · Implementación · Criterios ·
Riesgos · Decisiones abiertas.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-05 · **Fase:** 28
**Leer solo si:** necesitas el detalle de la implementación, el contrato o las
pruebas de Datos e IA.

**Estado:** 🧪 En verificación manual · **Inicio:** 2026-12-04 · **Fase:** 28
**Leer solo si:** necesitas el detalle de la Fase 28.
**Skills:** `pockettool-docs` (plan); después `pockettool-design`, `pockettool-db`,
`pockettool-domain`, `pockettool-records`, `pockettool-ui` y `pockettool-help`.
**Entrega:** fase 28 completa: núcleo, export de todos los bloques, import de
planificación y movimientos, agente y switch de Experiencia. Se implementa en
olas internas, sin subfase separada.
**Resultado:** sección 16 con Exportar/Importar/Agente, contrato `pockettool-ai`
v1, export de 13 bloques, import aditivo con previsualización y backup previo,
12 tareas de agente, switch `ai`, ayuda compartible y `aiData`.
**Verificación:** typecheck, `test:db`, 498 tests, lint 0 errores, doctor 20/20,
`docs:audit` verde, `expo export` y APK release local; QA en emulador con
exportación, copia, importación y presupuesto. **Pendiente:** prueba manual del
APK final.

## Decisión

- Se agrega la sección **16 “Datos e IA”** al drawer con tres tabs:
  **Exportar**, **Importar** y **Agente**.
- **Sin red.** La app no llama a ninguna API ni envía datos. Exporta un archivo,
  lo comparte con el sistema o lo copia al portapapeles; el usuario decide dónde
  pegarlo. La ayuda y la UI lo dicen de forma explícita.
- **No reemplaza el backup.** El backup SQL sigue siendo la copia de seguridad
  completa. El export de IA es un intercambio selectivo y legible; no incluye
  preferencias ni sirve para restaurar la app.
- **Un formato, muchos bloques.** Identificador `pockettool-ai`, versión 1.
  Cada bloque declara su contrato, plantilla, prompts e importador.
- **Formato pensado para IA:** dinero como texto decimal (`"1250.00"`), fechas
  como `"YYYY-MM-DD"`, meses 1–12, referencias `ref` estables dentro del archivo
  y catálogos por nombre. No se pide a la IA que conozca IDs de SQLite.
- **Exportar es leer; importar es crear.** El import es **aditivo**: nunca borra,
  nunca renombra y no reescribe entidades existentes salvo el caso explícito del
  plan de presupuesto, que fusiona líneas por categoría/tipo/fijo.
- **Importar no inventa dinero.** Los bloques de planificación no crean
  `Records`. Los movimientos se importan en la misma fase 28 con las reglas de
  `pockettool-records` (crear, vincular u omitir).
- **Sección controlable.** Se agrega el flag `ai` a Experiencia; la entrada del
  drawer existe solo si está activo. Se activa por defecto en los tres presets
  para que sea descubrible y se puede apagar sin borrar datos.
- **Sin secciones ocultas.** Bloques, tareas y opciones respetan los flags de
  módulo: nada de una sección apagada aparece. `catalogs`, `groups`, `records` y
  `bags` son núcleo.
- **Todo o nada por archivo.** La importación valida, muestra una previsualización
  y se aplica en una transacción. Antes se guarda un backup SQL completo; si algo
  falla, no se escribe nada y se ofrece restaurar el respaldo previo.
- **La IA no conoce los catálogos del usuario.** Cada prompt y cada plantilla
  incluyen el contexto vigente: grupos, tipos de registro, categorías, métodos de
  pago y personas. Si el usuario crea un catálogo nuevo, el *system prompt* queda
  marcado como desactualizado y la app le pide volver a copiarlo.
- **Responsabilidad del usuario.** El export puede excluir notas y descripciones;
  la UI, los prompts y la ayuda repiten que lo compartido con una IA externa es
  responsabilidad del usuario, que la app no envía nada y no controla el
  servicio. La salida de la IA puede ser incorrecta y se revisa antes de
  importar; no es asesoría financiera.
- **Decisiones de Compromisos y Vehículo.** La biblioteca incluye tareas para
  evaluar si asumir un fijo/financiamiento, ordenar deudas, planificar pagos y
  decidir sobre reparar, cambiar o vender un vehículo, siempre con contexto
  exportado y supuestos explícitos.

## Alcance

**Dentro de la fase 28:**

1. Sección “Datos e IA”, tabs, navegación, flag `ai` y switch en Experiencia.
2. Contrato v1, parser, normalizador, referencias, dinero, fechas y errores.
3. Exportación de **todos** los bloques de datos, con filtro por uno o varios
   grupos y opción de incluir o excluir notas.
4. Variantes: JSON de datos, paquete Markdown para IA, plantilla vacía y
   *system prompt* de agente.
5. Importación aditiva y transaccional de catálogos, grupos, personas, bolsas,
   compras, presupuestos, fijos, financiamientos, ahorros y vehículo.
6. Movimientos: registros, pagos de crédito, historial de ahorros, pagos de
   financiamientos, combustible, mantenimiento, compras cerradas, liquidaciones
   y cierres en borrador; nunca cierres finales.
7. Reglas de `pockettool-records` por bloque: crear, vincular u omitir, con
   validación de monto/fecha y exclusión de registros ya vinculados.
8. Previsualización con recuentos, errores por ruta, advertencias y conflictos.
9. Biblioteca de prompts por tarea, incluidos Compromisos y Vehículo, y agente
   con *system prompt*, token de versión y aviso de desactualización.
10. Aviso de responsabilidad y privacidad en export, import, agente, prompts y
    ayuda.
11. Compartir cualquier tema de ayuda como Markdown para IA, con el contenido
    oficial y una pregunta guía; acción en el detalle y en el hub.
12. Tema de ayuda `aiData` con un flujo de ejemplo de punta a punta.
13. i18n es/en, ayuda, diseño Bright/Dark y pruebas.

**Fuera:**

- Sincronización, nube, servidor, API keys o llamadas a modelos.
- Restaurar la app desde el JSON de IA; eso sigue siendo el backup SQL.
- Importar preferencias, tema, dashboard, gráficos, resumen o configuraciones.
- Crear o borrar grupos/entidades existentes desde la IA.
- Edición masiva destructiva, “reemplazar todo” o merge bidireccional.
- Importar cierres finales; un cierre final es inmutable.
- OCR o cámara; la imagen la procesa la IA externa y devuelve JSON.
- Web.

## Bloques

Cada bloque es independiente y declara: entidades, dependencias, campos,
plantilla, prompts, importador y pruebas.

| ID | Bloque | Contenido | Exporta | Importa |
| --- | --- | --- | --- | --- |
| `catalogs` | Catálogos | Tipos de pago, métodos, categorías y tipos de registro | 28 | 28 |
| `groups` | Grupos | Grupos, año, mes y periodo | 28 | 28 |
| `people` | Personas | Personas activas y notas | 28 | 28 |
| `budgets` | Presupuestos | Plantillas, planes y líneas | 28 | 28 (merge) |
| `shopping` | Compras | Listas e ítems; listas abiertas | 28 | 28 |
| `fixeds` | Fijos | Compromisos recurrentes | 28 | 28 |
| `financings` | Financiamientos | Compras a plazo y préstamos | 28 | 28 (solo definición) |
| `savings` | Ahorros | Cuentas/metas y su configuración | 28 | 28 (solo cuenta) |
| `vehicle` | Vehículo | Vehículos y recordatorios | 28 | 28 |
| `bags` | Bolsas | Bolsas y valores copiados | 28 | 28 |
| `records` | Registros | Movimientos y pagos de crédito | 28 | 28 |
| `shared` | Compartidos | Participantes, repartos y liquidaciones | 28 | 28 |
| `closings` | Cierre | Cierres y líneas | 28 | 28 (solo borrador) |

- **Visibilidad por feature:** cada bloque declara su feature y solo aparece si
  está activa; `catalogs`, `groups`, `records` y `bags` son núcleo. El mapa
  exacto está en el [anexo](fase-28-contrato-ia.md#reglas-por-bloque).
- **Dependencias:** `records` requiere `groups`, `catalogs` y, si aplica,
  `people`/`fixeds`/`savings`. El importador resuelve esas referencias por
  nombre y crea las faltantes solo si el usuario lo permite (catálogos y grupos).
- **Contexto automático:** al exportar un bloque, se incluye el contexto que la
  IA necesita para referenciarlo (grupos, catálogos, personas, fijos), aunque no
  se importe.
- **Export-only:** `summaries`, `charts`, `dashboard`, `closings` finales y
  preferencias no se importan; se recalculan o viven en el backup.
- **Filtro por grupo:** `groups`, `budgets`, `fixeds`, `financings`, `savings`,
  `records`, `shared` y `closings` respetan los grupos seleccionados. Los
  bloques globales (`catalogs`, `people`, `vehicle`, `bags`, `shopping`) se
  exportan completos o filtrados por fecha si el diseño lo pide.
- **Listas de compras:** se exportan abiertas y cerradas; al importar, una lista
  nueva se crea abierta. Una lista cerrada solo se importa con su registro
  vinculado.
- **Bolsas:** son globales; se importan agregando valores, sin tocar `Records`.

## Contrato (resumen)

El contrato completo, el ejemplo JSON, las convenciones de dinero/fechas/refs,
las reglas por bloque, los códigos de error y la matriz de pruebas viven en
[`fase-28-contrato-ia.md`](fase-28-contrato-ia.md).

- Envoltorio `pockettool-ai` v1 con `kind`, `blocks`, `scope`, `context` y
  `data`; `context` es informativo y `data` es lo importable.
- Dinero como string decimal, fechas ISO, meses 1–12, refs locales y catálogos
  por nombre. Sin IDs ni timestamps internos.
- Import aditivo: reutiliza por nombre, crea faltantes y solo fusiona líneas de
  presupuesto. Nunca borra.
- Límites de 5 MB, 10.000 entidades y errores con ruta.

## Arquitectura

- **`src/domain/ai/`** (puro, sin React ni SQLite): contrato, validación,
  normalización, conversión de dinero/fechas, refs, errores, plantillas,
  prompts y token de versión. Tests unitarios aquí.
- **`src/db/ai/`** (capa de datos): colectores por bloque con ORM/repositorios e
  importadores transaccionales. La UI no usa SQL ni `useORM`.
- **`src/components/ai/`**: selector de bloques y grupos, bandeja de importación,
  previsualización, visor de prompts y aviso de desactualización.
- **`app/(ai)/`**: `_layout.tsx` con `StackBase` y tabs `index`, `import`,
  `agent`; sin `Stack` interno.
- **`src/lang/messages/ai.ts`**: textos es/en; ayuda en `help.ts`.
- **Reutilización:** `expo-file-system` (File/Directory), `expo-document-picker`,
  `expo-sharing` y `expo-clipboard`, ya usados por el backup. El backup SQL se
  reutiliza para la copia previa a importar.
- **Colectores:** leen con ORM/repositorios y serializan al contrato. No
  exportan `created_at`, `updated_at`, `deleted_at` ni IDs internos; solo datos
  de negocio y refs.
- **Importadores:** un `apply` por bloque dentro de una única transacción
  exclusiva. Reciben datos ya normalizados y un mapa de refs resueltas. Los
  bloques de movimientos reutilizan los helpers transaccionales de los
  repositorios o extraen la lógica necesaria; no duplican reglas de dinero.
- **Registro de bloques:** `blocks/registry.ts` declara id, etiqueta, entidades,
  dependencias, colector, importador, plantilla, prompts y feature asociada.
  Agregar un bloque debe ser una entrada, no una pantalla nueva.
- **Prompts:** `prompts/system.ts` y `prompts/tasks.ts` generan Markdown con el
  contexto real. El token de versión es un hash estable (FNV-1a) de esquema,
  versión de contrato, catálogos, grupos y personas; no es criptográfico.
- **Persistencia local:** `AsyncStorage` guarda `ai.agent.promptToken` y
  `ai.agent.copiedAt` para detectar desactualización; no guarda contenido
  financiero.
- **Privacidad:** el export se genera en memoria y se escribe en caché/documentos
  solo al compartir o guardar. Al terminar, se ofrece borrar el temporal.

## Interacciones

### Navegación

- Drawer: nueva entrada **“Datos e IA”** justo antes de Ajustes, después de
  Ayuda; icono `auto-awesome` o `smart-toy`. Título de sección en `headers.ai`.
- La cabecera mantiene la pill de grupo global; el grupo activo se usa como
  selección inicial del export.
- Tabs inferiores: **Exportar** (`index`), **Importar** (`import`), **Agente**
  (`agent`). La tab bar usa iconos y etiquetas cortas como el resto.

### Flujos

- **Exportar:** aviso de responsabilidad, solo bloques de secciones activas,
  grupos, opciones (notas, contexto, formato), vista previa y compartir/guardar.
- **Importar:** pegar/elegir archivo, validación, previsualización con errores
  por ruta y conflictos, opciones de creación, confirmación con backup y
  resultado con “Ver sección afectada”/“Restaurar respaldo previo”. Un bloque de
  una sección oculta se rechaza.
- **Agente:** system prompt con estado actualizado/desactualizado, aviso de
  responsabilidad y solo tareas de módulos activos (presupuesto, compras,
  ahorro, Compromisos, Vehículo, cierre y personas según flags).
- **Estados:** vacío, carga, inválido, versión no soportada, límite, error de
  base y todo o nada. Los textos largos usan visor con scroll.

Detalle de textos, campos y estados: [anexo](fase-28-contrato-ia.md#interacciones).

## Experiencia

- Nuevo feature `ai` en `src/features/types.ts` y `definitions.ts`, grupo
  `modules`, activo por defecto en `essential`, `balanced` y `complete`.
- `src/components/settings/ExperienceSettings` muestra el switch “Datos e IA”
  con descripción y dependencias; al apagarlo, `normalizeFeatures` y
  `disableFeature` ocultan la sección y `useFeatureRouteGuard` redirige a Inicio.
- Si el usuario apaga `ai`, no se toca ningún dato ni prompt guardado.
- Los bloques, tareas y opciones se filtran por los flags activos: nada de
  Presupuestos, Compras, Compromisos, Ahorros, Vehículo, Cierre, Personas o
  Compartidos aparece si su sección está oculta. Un archivo con un bloque oculto
  se rechaza con “activa la sección para importarlo”.
- `src/features/help.ts` mapea el tema de ayuda; los tests de presets,
  normalización, rutas, filtros de bloques y ayuda cubren el flag.

## Ayuda

- Nuevo tema `aiData` en `src/help/registry.ts` y `src/help/types.ts`, categoría
  `tools` (o `ai` si el diseño lo justifica).
- Textos es/en en `src/lang/messages/help.ts`:
  - qué es el puente local y qué **no** hace (no envía datos, no es backup),
  - cómo exportar un bloque o grupo,
  - cómo importar y qué significa aditivo,
  - cómo usar el agente y por qué reingresar el prompt tras cambiar catálogos,
  - responsabilidad al compartir, privacidad, salida incorrecta y límites,
  - ejemplos de decisiones de Compromisos y Vehículo, aclarando supuestos.
- Traducciones de pantalla, prompts y errores en `src/lang/messages/ai.ts`.
- **Compartir ayuda:** botón “Compartir ayuda” en el detalle de cada tema y en
  el hub; genera Markdown con título, resumen, secciones y una pregunta guía
  (“Explícame cómo funciona…”) para pegar en cualquier IA. Incluye aviso de que
  la ayuda no contiene datos financieros y que la respuesta de la IA es
  responsabilidad del usuario.
- **Ejemplo de flujo en `aiData`:** activar el switch, exportar un grupo y sus
  bloques, pedir a la IA un presupuesto o lista, importar el JSON, revisar la
  previsualización y volver a copiar el prompt del agente si cambian catálogos.
- El prompt del agente incluye una sección “Cuándo actualizar este prompt”.
- Novedades in-app solo si la versión lo amerita; se decide en release.

## Diseño

**Bloque 16 “Datos e IA”**, tableros `26`–`26o` en `Bright`/`Dark`, 1227
interacciones por página, switch en `24 · Ajustes` y fila del drawer antes. La
ayuda compartible suma `23e`–`23h` al bloque 13. Detalle:
[anexo](fase-28-diseno-ia.md). Pendiente: flow/paridad.

## Implementación

Cinco olas dentro de la fase 28: contrato y export; import de planificación;
movimientos; agente y prompts; UI, flag de Experiencia, ayuda y verificación.
Checklist detallado: [anexo](fase-28-contrato-ia.md#implementación).

Puntos obligatorios: validación zod propia para catálogos y fijos (hoy no
tienen esquema), una única transacción por archivo, sin SQL de entrada,
`normalizeFeatures`/ruta/ayuda para `ai`, aviso de responsabilidad y
`npm run typecheck`, `test:db`, Jest, lint, doctor, `docs:audit` y APK al final.

La matriz de pruebas está en el [anexo del contrato](fase-28-contrato-ia.md).

## Criterios de aceptación

1. Existe “Datos e IA” en el drawer, con Exportar, Importar y Agente.
2. Se puede exportar uno o varios grupos y uno o varios bloques; el JSON es
   válido, legible y no contiene IDs ni timestamps internos.
3. El paquete Markdown incluye instrucciones, contexto, datos y contrato de
   salida; se puede pegar en una IA externa sin explicaciones adicionales.
4. Se puede importar pegando texto o eligiendo un archivo; los errores se
   muestran por ruta y no se escribe nada si hay un error.
5. La previsualización distingue lo que se reutiliza de lo que se crea y avisa
   de duplicados y del token de catálogos distinto.
6. Importar catálogos, grupos, personas, presupuestos, compras, fijos,
   financiamientos, ahorros, vehículo y bolsas funciona y es aditivo.
7. Un presupuesto importado se fusiona en el plan del grupo sin borrar líneas
   existentes.
8. La importación de movimientos respeta crear/vincular/omitir y no duplica
   registros ya vinculados.
9. El agente copia un system prompt con catálogos reales y avisa cuando quedó
   desactualizado tras crear o editar un catálogo, grupo o persona.
10. Cada tarea ofrece su prompt y los bloques recomendados; hay tareas de
    Compromisos y Vehículo para evaluar decisiones y la UI permite exportar los
    datos en un toque.
11. Todo es local; no hay llamadas de red y la ayuda lo explica junto con la
    privacidad, la responsabilidad del usuario y los límites.
12. La sección aparece antes de Ajustes, respeta el switch `ai` de Experiencia y
    se oculta/redirige sin borrar datos al apagarlo.
13. Los bloques, tareas y opciones respetan los flags de módulo; no se muestran
    secciones ocultas y un import con un bloque oculto se rechaza con un mensaje
    claro para activar la sección.
14. Cualquier tema de ayuda se puede copiar o compartir como Markdown para IA,
    con su contenido oficial y una pregunta guía.
15. La ayuda incluye un ejemplo de flujo completo para aprovechar Datos e IA.
16. Todo texto está en es/en, la ayuda existe y Bright/Dark reflejan el bloque.
17. Verificación completa en verde y APK probado con un flujo real.

## Riesgos

- **Privacidad:** el archivo contiene datos reales; aviso claro, opción de
  excluir notas y sin telemetría.
- **Alucinaciones de catálogos o refs:** validación estricta y previsualización;
  la IA puede pedir aclaraciones.
- **Duplicados al reimportar:** el import es aditivo y evita doble vínculo, pero
  no detecta registros duplicados por fecha+monto+nombre+grupo. Se avisa en la
  ayuda y no se borra nada automáticamente.
- **Importar movimientos es delicado:** reutiliza las reglas de Registros, con
  pruebas de transacción y vínculos.
- **Decisiones financieras:** la IA puede sonar asertiva; el aviso de
  responsabilidad, los supuestos explícitos y la revisión humana son
  obligatorios. No se presenta como asesoría financiera.

Más riesgos y mitigaciones: [anexo](fase-28-contrato-ia.md#riesgos).

## Decisiones abiertas

1. **Ubicación:** sección propia en el drawer, antes de Ajustes, con flag `ai`
   en Experiencia (decidido).
2. **Entrega:** todo en la fase 28, en olas internas (decidido).
3. **Activación:** `ai` activo por defecto en los tres presets (recomendado)
   frente a solo en Equilibrado/Completo. El switch permite apagarlo.
4. **Notas:** incluirlas por defecto con opción de excluirlas (recomendado)
   frente a excluirlas siempre.
5. **Idioma de prompts:** generar en el idioma activo y ofrecer copia en es/en
   (recomendado) frente a solo español.

## Estado de ejecución

En verificación manual desde el 2026-12-05. QA, APK y pendientes:
[`fase-28-verificacion.md`](fase-28-verificacion.md). Ajustes posteriores de
alcance, relaciones y ayuda compartible:
[`fase-28-ajustes-alcance.md`](fase-28-ajustes-alcance.md).
