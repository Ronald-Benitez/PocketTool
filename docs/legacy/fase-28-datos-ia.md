# Fase 28 — Datos e IA: export/import por bloques y agente

**Relacionado:** [Anterior: Fase 27](fase-27-bolsas.md) · [Siguiente: Fase 29](fase-29-widgets.md) · [Índice](README.md) · [Estado](../phases.md) · [Diseño](../design/overview.md)

**Resumen:** sección “Datos e IA” que exporta datos por bloques en JSON legible por IA, importa resultados validados sin borrar nada, genera plantillas y prompts por tarea y produce un system prompt de agente con los catálogos actuales. Todo es local (archivos, portapapeles y compartir del sistema). Esta página reúne el plan, el contrato técnico, el diseño de tableros, los ajustes de alcance y la verificación con APK.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-05.
**Leer solo si:** necesitas el plan, el contrato `pockettool-ai`, los tableros, los ajustes de alcance o la QA/APK de la Fase 28.
**Secciones:** Parte 1 — Plan · Parte 2 — Contrato IA y matriz de pruebas · Parte 3 — Diseño de tableros · Parte 4 — Ajustes de alcance y relaciones · Parte 5 — Verificación y APK.

## Parte 1 — Plan

### Decisión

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

### Alcance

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

### Bloques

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
  exacto está en [Parte 2 › Reglas por bloque](#reglas-por-bloque).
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

### Contrato (resumen)

El contrato completo, el ejemplo JSON, las convenciones de dinero/fechas/refs,
las reglas por bloque, los códigos de error y la matriz de pruebas viven en
[Parte 2](#parte-2-contrato-ia-y-matriz-de-pruebas).

- Envoltorio `pockettool-ai` v1 con `kind`, `blocks`, `scope`, `context` y
  `data`; `context` es informativo y `data` es lo importable.
- Dinero como string decimal, fechas ISO, meses 1–12, refs locales y catálogos
  por nombre. Sin IDs ni timestamps internos.
- Import aditivo: reutiliza por nombre, crea faltantes y solo fusiona líneas de
  presupuesto. Nunca borra.
- Límites de 5 MB, 10.000 entidades y errores con ruta.

### Arquitectura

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

### Interacciones

#### Navegación

- Drawer: nueva entrada **“Datos e IA”** justo antes de Ajustes, después de
  Ayuda; icono `auto-awesome` o `smart-toy`. Título de sección en `headers.ai`.
- La cabecera mantiene la pill de grupo global; el grupo activo se usa como
  selección inicial del export.
- Tabs inferiores: **Exportar** (`index`), **Importar** (`import`), **Agente**
  (`agent`). La tab bar usa iconos y etiquetas cortas como el resto.

#### Flujos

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

Detalle de textos, campos y estados: [Parte 2](#parte-2-contrato-ia-y-matriz-de-pruebas), sección Interacciones.

### Experiencia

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

### Ayuda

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

### Diseño

**Bloque 16 “Datos e IA”**, tableros `26`–`26o` en `Bright`/`Dark`, 1227
interacciones por página, switch en `24 · Ajustes` y fila del drawer antes. La
ayuda compartible suma `23e`–`23h` al bloque 13. Detalle:
[Parte 3](#parte-3-diseño-de-tableros). Pendiente: flow/paridad.

### Implementación

Cinco olas dentro de la fase 28: contrato y export; import de planificación;
movimientos; agente y prompts; UI, flag de Experiencia, ayuda y verificación.
Checklist detallado: [Parte 2](#parte-2-contrato-ia-y-matriz-de-pruebas), sección Implementación.

Puntos obligatorios: validación zod propia para catálogos y fijos (hoy no
tienen esquema), una única transacción por archivo, sin SQL de entrada,
`normalizeFeatures`/ruta/ayuda para `ai`, aviso de responsabilidad y
`npm run typecheck`, `test:db`, Jest, lint, doctor, `docs:audit` y APK al final.

La matriz de pruebas está en la [Parte 2](#parte-2-contrato-ia-y-matriz-de-pruebas).

### Criterios de aceptación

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

### Riesgos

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

Más riesgos y mitigaciones: sección [Riesgos](#riesgos) de la Parte 1 y [Parte 2](#parte-2-contrato-ia-y-matriz-de-pruebas).

### Decisiones abiertas

1. **Ubicación:** sección propia en el drawer, antes de Ajustes, con flag `ai`
   en Experiencia (decidido).
2. **Entrega:** todo en la fase 28, en olas internas (decidido).
3. **Activación:** `ai` activo por defecto en los tres presets (recomendado)
   frente a solo en Equilibrado/Completo. El switch permite apagarlo.
4. **Notas:** incluirlas por defecto con opción de excluirlas (recomendado)
   frente a excluirlas siempre.
5. **Idioma de prompts:** generar en el idioma activo y ofrecer copia en es/en
   (recomendado) frente a solo español.

### Estado de ejecución

En verificación manual desde el 2026-12-05. QA, APK y pendientes:
[Parte 5](#parte-5-verificación-y-apk). Ajustes posteriores de
alcance, relaciones y ayuda compartible:
[Parte 4](#parte-4-ajustes-de-alcance-y-relaciones).


---

## Parte 2 — Contrato IA y matriz de pruebas

### Envoltorio

```json
{
  "format": "pockettool-ai",
  "formatVersion": 1,
  "kind": "data",
  "createdAt": "2026-12-04T18:00:00.000Z",
  "appVersion": "4.0.7",
  "schemaVersion": 31,
  "locale": "es",
  "currency": "USD",
  "promptToken": "ai1-8f3c2a19",
  "blocks": ["catalogs", "groups", "budgets"],
  "scope": { "groups": ["g1"], "includeNotes": true },
  "context": {
    "groups": [
      { "ref": "g1", "name": "Diciembre 2026", "year": 2026, "month": 12,
        "periodStart": "2026-12-01", "periodEnd": "2026-12-31" }
    ],
    "catalogs": {
      "recordTypes": [{ "name": "Gasto", "effect": "-" }],
      "categories": ["Comida", "Transporte"],
      "paymentMethods": [{ "name": "Efectivo", "type": "Efectivo" }],
      "paymentTypes": ["Efectivo", "Tarjeta"]
    },
    "people": []
  },
  "data": {
    "budgetPlans": [{
      "ref": "bp1",
      "groupRef": "g1",
      "name": "Diciembre 2026",
      "alertThresholdPercent": 80,
      "lines": [{
        "category": "Comida",
        "recordType": "Gasto",
        "planned": "350.00",
        "priority": 2,
        "notes": null
      }]
    }]
  }
}
```

- `kind`: `data` (intercambio), `template` (vacío con ejemplos) o `agent`
  (solo prompt; el agente se comparte como Markdown).
- `context` es informativo para la IA; el importador solo usa `data` y resuelve
  referencias contra la base actual. Si `context` trae un grupo que no existe y
  el bloque lo necesita, se puede crear con “crear grupos faltantes”.
- `promptToken` identifica la versión de catálogos usada al exportar. Si no
  coincide con el actual, la previsualización avisa antes de importar.
- `template` solo aparece en `kind: "template"` y contiene un ejemplo mínimo por
  bloque con `_help` en lenguaje natural.
- El paquete Markdown para IA añade instrucciones, contexto, el JSON y el
  contrato de salida; el importador extrae el primer bloque ```json.

### Convenciones

- **Dinero:** string decimal con dos decimales y punto (`"1250.00"`); también se
  acepta número. Se convierte a centavos con redondeo y se rechazan negativos
  donde el campo no los permita. El símbolo y la moneda no se guardan por fila.
- **Fechas:** `"YYYY-MM-DD"` en hora local. Se importan como medianoche local;
  los periodos guardan inicio 00:00 y fin 23:59:59.999 del último día.
- **Meses:** 1–12 en el contrato; se convierten a 0-based al escribir en la base.
- **Referencias:** `ref` es un string único dentro del archivo (`g1`, `bp1`,
  `bl1`). Nunca se guarda en SQLite. Si una referencia falta, el importador
  resuelve por nombre; si tampoco existe, error de ruta.
- **Nombres:** catálogos, grupos y personas se comparan sin distinguir
  mayúsculas y con espacios recortados. La importación no renombra existentes.
- **Campos desconocidos:** se aceptan pero se ignoran con una advertencia; nunca
  rompen la importación.
- **Límites:** 5 MB por archivo, 10.000 entidades y 50 niveles de anidación. Se
  valida antes de parsear para evitar bloquear la app.
- **IDs:** el export no incluye `id`, `created_at`, `updated_at` ni `deleted_at`.
  La importación nunca escribe IDs internos.
- **Idempotencia:** reimportar el mismo archivo puede duplicar registros y
  movimientos; la UI lo advierte. Se detectan duplicados probables por
  fecha+monto+nombre+grupo, sin bloquear por defecto.
- **Responsabilidad:** el prompt y la UI aclaran que lo compartido con una IA
  externa es responsabilidad del usuario, que la app no envía datos, que el
  servicio externo queda fuera de su control y que la salida puede ser errónea
  o no ser asesoría financiera.

### Reglas por bloque

| Bloque | Coincide por | Si existe | Si falta |
| --- | --- | --- | --- |
| Catálogos | Nombre normalizado | Reutiliza; no renombra | Crea si “crear catálogos” está activo |
| Grupos | Nombre + año + mes | Reutiliza | Crea si “crear grupos” está activo |
| Personas | Nombre normalizado | Reutiliza | Crea |
| Presupuestos | Grupo (un plan por grupo) | Fusiona líneas por alcance+categoría/tipo/fijo | Crea plan y líneas |
| Compras | — | — | Crea lista abierta nueva |
| Fijos | Nombre normalizado | Reutiliza | Crea |
| Financiamientos | Nombre + entidad | Reutiliza | Crea definición y pagos |
| Ahorros | Nombre normalizado | Reutiliza | Crea cuenta y movimientos |
| Vehículo | Nombre o placa | Reutiliza | Crea vehículo/recordatorio |
| Bolsas | Nombre normalizado | Agrega valores | Crea bolsa |
| Registros | Fecha+monto+nombre+grupo | Advierte duplicado | Crea con reglas de Registros |
| Compartidos | Referencia de registro/persona | Reemplaza reparto solo si se confirma | Crea participantes/liquidación |
| Cierres | Grupo + periodo | Rechaza si ya hay cierre final | Crea borrador |

- **Visibilidad por feature:** `budgets`→`budget`, `shopping`→`shopping`,
  `fixeds`→`fixeds`, `financings`→`financings`, `savings`→`savings`,
  `vehicle`→`vehicle`, `closings`→`closing`, `people`→`people`,
  `shared`→`shared`. `catalogs`, `groups`, `records` y `bags` son núcleo.
  Los bloques y prompts de una sección oculta no se muestran; un archivo que
  traiga uno se rechaza con “activa la sección para importarlo”.
- El import **no actualiza** catálogos, grupos, personas, fijos, financiamientos,
  ahorros, vehículos ni bolsas existentes. Solo crea faltantes y agrega hijos.
- Presupuestos es la única excepción de actualización: `saveLine` ya fusiona por
  categoría/tipo/fijo; las líneas no incluidas se conservan.
- Cierres: un cierre final nunca se toca. Un borrador existente se rechaza salvo
  que el usuario elija “reemplazar borrador” en la previsualización.
- Compras: una lista cerrada solo se importa con su registro vinculado; si no,
  se importa abierta.
- Registros: si el JSON trae un registro vinculado, se respetan las reglas de
  `pockettool-records`; `mode` puede ser `create`, `link` u `omit`.

### Errores

- `AI_FORMAT_INVALID`: no es JSON o falta el envoltorio.
- `AI_VERSION_UNSUPPORTED`: `formatVersion` o `schemaVersion` futuro.
- `AI_BLOCK_UNKNOWN`: bloque no registrado.
- `AI_REF_MISSING`: una referencia no existe y no se puede resolver por nombre.
- `AI_REF_DUPLICATE`: dos entidades comparten `ref`.
- `AI_REQUIRED`: falta un campo obligatorio.
- `AI_AMOUNT_INVALID`: dinero no numérico, negativo o fuera de rango.
- `AI_DATE_INVALID`: fecha inexistente o formato incorrecto.
- `AI_LIMIT_EXCEEDED`: archivo o entidades por encima del límite.
- `AI_IMPORT_FAILED`: error de base de datos durante la transacción.

Cada error lleva `path` (`data.budgetPlans[0].lines[2].planned`), `message` y,
si aplica, `block`. La UI traduce el código y muestra el detalle real en
`__DEV__`. Los errores de SQLite se envuelven con `mapDatabaseError` y
`DatabaseMappedError`.

### Prompts

#### System prompt (agente)

1. Rol: asistente de datos de PocketTool.
2. Contexto: fecha, idioma, moneda, grupos, catálogos, personas y reglas.
3. Contrato: solo el JSON `pockettool-ai` del bloque pedido.
4. Estructura: sobre y forma de `data` de cada bloque con marcadores `<...>`,
   para copiar solo el system prompt y seguir conversando.
5. Reglas: nombres exactos, sin IDs inventados, dinero string, fechas ISO,
   preguntar si falta información y usar los datos de la conversación.
6. Decisiones: supuestos, rangos y aviso de no asesoría.
7. Privacidad: el usuario decide qué comparte; revisar la salida.
8. Actualización: recopiar si cambian catálogos, grupos o la estructura.
9. `promptToken` y fecha.

#### Tareas

| ID | Tarea | Bloques recomendados | Salida |
| --- | --- | --- | --- |
| `budget` | Crear presupuesto de un grupo | `groups`, `catalogs`, `budgets` | `budgetPlans` + `lines` |
| `budgetFromActuals` | Analizar gastos y proponer presupuesto | `records`, `groups`, `catalogs` | `budgetPlans` + `lines` |
| `shoppingFromInvoice` | Factura/foto → lista de compras | `catalogs`, `shopping` | `shoppingLists` + `items` |
| `recordsFromInvoice` | Factura/texto → registros | `groups`, `catalogs`, `records` | `records` |
| `savingsPlan` | Plan de ahorro y metas | `catalogs`, `savings` | `savings` |
| `commitmentDecision` | ¿Puedo asumir un fijo o financiamiento? | `budgets`, `fixeds`, `financings`, `records`, `groups` | análisis + propuesta |
| `debtPlan` | Ordenar deudas y planificar pagos | `fixeds`, `financings`, `budgets`, `records` | `financings` + plan |
| `vehicleDecision` | Reparar, cambiar o vender el vehículo | `vehicle`, `fixeds`, `financings`, `records`, `budgets` | análisis + propuesta |
| `vehicleFromInvoice` | Combustible/mantenimiento | `vehicle`, `catalogs` | `vehicleFuel`, `vehicleMaintenance` |
| `catalogs` | Catálogos iniciales | `catalogs` | `catalogs` |
| `closingReview` | Revisar cierre | `closings`, `records` | `closings` |
| `peopleReconcile` | Conciliar personas | `people`, `shared`, `records` | `personSettlements` |

Cada tarea incluye objetivo, contexto y la estructura de `data` con marcadores
`<...>`. Indica usar los datos reales de la conversación y devolver solo el JSON,
preguntando si falta un dato. Las tareas de decisión agregan supuestos, rangos y
el aviso de que no es asesoría financiera.

#### Compatibilidad de presupuestos planos

`data.budgets` con `groupRef`, `category` y `limitAmount` se convierte en un plan
por grupo y líneas, infiere el tipo de registro y avisa con
`AI_FORMAT_NORMALIZED`. La forma canónica `budgetPlans` + `budgetLines`/`lines`
tiene prioridad.

### Interacciones

#### Exportar

1. Aviso superior: “Todo se genera en tu teléfono; nada se envía a un servidor.
   Lo que compartas con una IA externa es tu responsabilidad”.
2. Selector de bloques agrupado por “Esencial”, “Planificación”, “Movimientos” y
   “Herramientas”; cada uno muestra qué incluye y si es exportable/importable.
3. Selector de grupos (multi-selección) cuando el bloque lo admite; “Todos” por
   defecto. Para bloques globales se oculta.
4. Opciones: incluir notas, incluir contexto de catálogos, formato (JSON,
   paquete Markdown para IA, plantilla vacía) y prompt de tarea asociado.
5. Vista previa: bloques, entidades y recuento; aviso de tamaño y privacidad.
6. Acciones: “Compartir”, “Guardar en el dispositivo” y “Copiar al portapapeles”.
   Se reutiliza el patrón de archivos del backup.
7. Si no hay datos, estado vacío con acceso a la importación y a la ayuda.

#### Importar

1. Entrada: “Pegar JSON”, “Elegir archivo” y “Pegar desde el portapapeles”.
   Acepta `.json`, `.md` y `.txt`; extrae el primer bloque ```json o el primer
   objeto JSON válido.
2. Validación inmediata con estados: leyendo, inválido, válido con advertencias
   y válido.
3. Previsualización: resumen por bloque (“3 categorías nuevas, 2 presupuestos,
   12 líneas”), grupos/catálogos que se reutilizan y los que se crearán, errores
   con ruta (`data.budgetPlans[0].lines[2].planned`), advertencias (desconocidos,
   notas, token de catálogos distinto) y conflictos (duplicados, cierre final).
4. Opciones: crear catálogos faltantes, crear grupos faltantes, incluir notas,
   reemplazar borrador de cierre.
5. Botón “Importar” deshabilitado si hay errores. Confirmación final con el
   resumen y el aviso de backup previo.
6. Resultado: toast, resumen y acciones “Ver sección afectada” y “Restaurar
   respaldo previo”. Si falla, mensaje con código y ruta; nada se escribió.

#### Agente

- Tarjeta superior con el *system prompt*: estado “Actualizado” o
  “Desactualizado”, fecha de última copia y botones “Copiar”, “Compartir”, “Ver
  vista previa” y “Actualizar y copiar”.
- Avisos permanentes: reingresar el prompt tras cambiar catálogos, grupos o
  personas; y recordatorio de responsabilidad al compartir con una IA externa.
- Lista de tareas con el prompt listo:
  1. Crear un presupuesto para un grupo.
  2. Analizar gastos y proponer un presupuesto.
  3. Convertir una factura o foto en lista de compras.
  4. Crear registros desde una factura o texto.
  5. Diseñar un plan de ahorro.
  6. Evaluar si conviene asumir un fijo o financiamiento.
  7. Ordenar deudas y planificar pagos de compromisos.
  8. Analizar el costo real del vehículo y decidir reparar, cambiar o vender.
  9. Registrar combustible o mantenimiento desde una factura.
  10. Crear catálogos iniciales.
  11. Revisar el cierre del periodo.
  12. Conciliar personas y liquidaciones.
- Cada tarea muestra: para qué sirve, bloques que conviene exportar, prompt,
  plantilla de salida y botón “Copiar prompt”. Si requiere datos, ofrece
  “Exportar datos para esta tarea” con los bloques preseleccionados.
- El prompt incluye la instrucción de devolver **solo** el JSON del contrato,
  usar nombres exactos de catálogos y pedir aclaraciones si falta información.

#### Estados y errores

- Vacío, carga, error de archivo, JSON inválido, versión no soportada, límite
  excedido, error de base de datos y éxito parcial no aplica (todo o nada).
- Errores de base de datos con `mapDatabaseError` y código visible en `__DEV__`.
- Los textos largos (prompt, JSON) usan un visor con scroll y botón de copiar;
  nunca se muestran completos en una tarjeta.
- El modal de confirmación de importación incluye el backup previo y el aviso de
  que la operación no se puede deshacer sin restaurarlo.

### Implementación

#### Ola 1 — Contrato y export

- [x] `src/domain/ai/contract.ts`, `normalize.ts`, `money.ts`, `dates.ts`,
      `refs.ts`, `errors.ts` y tests.
- [x] Registro de bloques y colectores de los 13 bloques.
- [x] Envoltorio, contexto, token de versión y límites.
- [x] Export JSON, paquete Markdown y plantilla vacía.
- [x] Textos es/en de bloques y errores.

#### Ola 2 — Import de planificación

- [x] Parser de archivo/portapapeles/Markdown; nunca SQL.
- [x] Esquemas zod de importación para catálogos y fijos, que hoy no tienen.
- [x] Previsualización, validación de refs y conflictos.
- [x] Transacción única y backup previo.
- [x] Importadores: catálogos, grupos, personas, bolsas, compras, presupuestos,
      fijos, financiamientos (definición), ahorros (cuenta), vehículo.
- [x] Resultado, restaurar respaldo y pruebas de rollback.

#### Ola 3 — Movimientos

- [x] Registros y pagos de crédito con reglas de `pockettool-records`.
- [x] Historial de ahorros, pagos de financiamientos, combustible,
      mantenimiento, compras cerradas y liquidaciones.
- [x] Cierres en borrador, rechazo de finales.
- [ ] Detección de duplicados por fecha+monto+nombre+grupo (pendiente no bloqueante; el import evita doble vínculo).

#### Ola 4 — Agente y prompts

- [x] System prompt, token, estado y aviso de desactualización.
- [x] 10 prompts de tarea con contexto y plantilla.
- [x] Acciones “Exportar datos para esta tarea”.
- [x] Pruebas de generación y token.

#### Ola 5 — UI, Experiencia, ayuda y verificación

- [x] `app/(ai)/`, componente de bloques, bandeja, previsualización y visor.
- [x] Flag `ai`, switch en Experiencia, ruta, drawer, `normalizeFeatures` y tests.
- [x] i18n, ayuda, `docs/database.md` si aplica y `docs/architecture/features.md`.
- [x] Compartir ayuda: Markdown, copiar/compartir y tema `aiData` con flujo.
- [x] Penpot Bright/Dark del bloque 16 y `23e`–`23f` de Ayuda; `board-inventory`.
- [x] `typecheck`, `test:db`, Jest, lint, doctor, `docs:audit` y APK.

### Pruebas

- **Contrato:** envoltorio válido/inválido, versión, `kind`, bloques
  desconocidos, campos desconocidos, límites y JSON dentro de Markdown.
- **Dinero/fechas:** string/número, dos decimales, redondeo, negativos, fechas
  inválidas, 29 de febrero, zona local, mes 1–12 ↔ 0-based y periodos.
- **Refs:** duplicadas, faltantes, resolución por nombre, nombres con mayúsculas
  y espacios, refs cruzadas entre bloques.
- **Export:** cada bloque con datos, vacío, filtro por grupo, notas excluidas,
  contexto completo, sin IDs internos, token estable.
- **Import:** cada bloque, reutilización por nombre, creación de faltantes,
  fusión de líneas de presupuesto, listas abiertas, bolsas con valores, rollback
  ante error, backup previo.
- **Movimientos:** registros crear/vincular/omitir, monto/fecha, exclusión de ya
  vinculados, historial de ahorros, pagos, vehículo, cierre final rechazado.
- **Prompts:** system prompt con catálogos, token cambia al crear una categoría,
  tareas incluyen bloques requeridos y no exponen IDs internos; las tareas de
  Compromisos y Vehículo incluyen supuestos y aviso de no asesoría.
- **Feature:** `ai` en presets, `normalizeFeatures`, `disableFeature`, drawer,
  ruta y ayuda; apagarlo no borra datos. Los bloques y prompts se filtran por
  los flags de módulo y un import con bloque oculto se rechaza.
- **UI:** estados vacío/carga/error/válido, copiar/compartir, importar
  deshabilitado con errores, i18n es/en, modo oscuro y aviso de responsabilidad.
- **Ayuda compartible:** Markdown con título, resumen, secciones y pregunta guía;
  copiar y compartir; tema `aiData` con el flujo de ejemplo; el texto no incluye
  datos financieros.
- **Acción de ayuda:** botón visible en detalle y hub, sin romper búsqueda,
  categorías, feature gates ni el layout de `23`–`23d`.
- **QA manual:** exportar un grupo → pedir presupuesto a una IA → importar →
  abrir Presupuestos; pegar una lista de compras generada desde una factura →
  importar → abrir Compras; crear una categoría → ver aviso de prompt
  desactualizado → actualizar y copiar.

### Hallazgos de diseño

- **Resuelto:** `Bolsas` enlaza `25 · Bolsas` desde el drawer en ambas páginas.
- **Resuelto:** `24 · Ajustes` ya no se solapa con `25 · Bolsas` en `Dark`.
- **Resuelto:** la pill de `24 · Ajustes` muestra “Diciembre 2026” en ambas
  páginas.
- **Pendiente no bloqueante:** el resultado de importación (toast, “Ver sección
  afectada” y “Restaurar respaldo previo”) no tiene tablero propio; `26i` vuelve
  a Importar.

### Riesgos

- **Formato demasiado grande para la IA:** bloques, contexto resumido,
  plantillas y prompts que piden solo lo necesario.
- **Alucinaciones de catálogos o refs:** validación estricta, nombres exactos y
  previsualización; la IA puede pedir aclaraciones.
- **Duplicados al reimportar:** import aditivo; se avisa y se detectan
  duplicados probables, sin borrar automáticamente.
- **Decisiones financieras:** la IA puede sonar asertiva; el aviso de
  responsabilidad, los supuestos explícitos y la revisión humana son
  obligatorios. No se presenta como asesoría financiera.
- **Dinero flotante:** se acepta string/número, se redondea a centavos y se
  prueban bordes; el contrato recomienda string.
- **Fechas y zonas horarias:** todo date-only se interpreta en hora local; se
  documenta y se prueba el cambio de mes.
- **Prompt obsoleto:** el token y el aviso lo hacen visible, pero el usuario
  puede ignorarlo; la ayuda insiste y el prompt lo recuerda.
- **Crecimiento del drawer:** “Datos e IA” es una sección más; si molesta, se
  puede agrupar en Herramientas en una fase posterior.
- **Importar movimientos es delicado:** reutiliza las reglas de Registros, con
  pruebas de transacción y vínculos.
- **Catálogos sin zod:** `PaymentTypes`, `Categories`, `RecordTypes` y `Fixed`
  no tienen esquema de validación; el import debe agregar uno propio.
- **Operaciones no transaccionales:** varios métodos de repositorio no abren
  transacción; el importador debe envolver todo el archivo y no confiar en
  cada método.
- **Tablas sin soft delete:** `VehicleSettings` y `VehicleExpenseLinks` se
  borran físicamente; el import debe tratarlas con cuidado.


---

## Parte 3 — Diseño de tableros

### Tableros

**Bloque 16 “Datos e IA”**, tableros `26`–`26o` en `Bright` y `Dark`; el bloque
13 de Ayuda suma `23e`–`23h`.

| Tablero | Contenido |
| --- | --- |
| `26 · Datos e IA · Exportar` | Aviso, bloques, alcance compacto, opciones y CTA. |
| `26o · Exportar · Alcance` | Año, grupos ordenados y filtros por entidad. |
| `26b · Exportar · Bloques` | Lista con checkboxes, chips y estado. |
| `26c · Exportar · Vista previa` | Recuento, tamaño y acciones. |
| `26d · Exportar · Compartir` | Archivo listo y aviso. |
| `26e · Importar` | Vacío, archivo y pista. |
| `26f · Importar · Validando` | Carga con pasos. |
| `26g · Importar · Errores` | Errores por ruta y corregir. |
| `26h · Importar · Previsualización` | Resumen y conflictos. |
| `26i · Importar · Confirmar` | Backup previo y todo o nada. |
| `26j · Agente` | Prompt, tareas y CTAs. |
| `26k · Agente · Vista previa` | Prompt, token y copiar. |
| `26l · Agente · Desactualizado` | Tokens viejo/nuevo y actualizar. |
| `26m · Agente · Compromisos` | Fijos y deudas. |
| `26n · Agente · Vehículo` | Costo y decisión. |
| `23e · Ayuda · Compartir` | Acción “Compartir ayuda”, copiar/compartir y aviso. |
| `23f · Ayuda · Flujo IA` | Tema `aiData` con el flujo de ejemplo de 5 pasos. |
| `23g · Ayuda · Compartir todo` | Opciones ayuda completa, por bloques o con IA. |
| `23h · Ayuda · Compartir bloques` | Categorías, preview Markdown y CTA. |

`26o`, `23g` y `23h` están construidos en `Bright` y `Dark` (2026-12-05). Suman
63 interacciones por página (1227 totales).

### Datos

- Grupo “Diciembre 2026”; categorías “Comida” y “Transporte”; presupuesto de
  $1,250.00; lista “Supermercado” con 4 ítems; token `ai1-8f3c2a19`; aviso
  “Catálogos actualizados el 4 dic 2026”.
- Alcance: grupos “Diciembre 2026” y “Noviembre 2026”; entidades “Ahorro Viaje”,
  “Supermercado”, “Alquiler”, “Auto”, “Corolla” y bolsa “Diciembre”. Vacío =
  todas.
- Las tareas de Compromisos y Vehículo muestran supuestos y el aviso de que no
  son asesoría financiera.
- El switch `Datos e IA` vive en `24 · Ajustes` y la fila del drawer va antes de
  Ajustes.

### Interacciones

- Drawer → `26`; tabs → `26e` y `26j`; `26` → `26b` → `26c` → `26d`;
  `26` → `26o` (Alcance) → `26`; `26e` → `26f` → `26g`/`26h` → `26i`;
  `26j` → `26k`, `26l`, `26m`, `26n`.
- Ayuda: hub `23` → `23f` y `23g`; `23b` → `23e`; `23g` → `23h` y `23e`;
  `23f` → `26` y `23e`; `23h` → `23`. `23e` cierra al detalle o al flujo que
  la abrió. Flows `PocketTool · Bright` y `PocketTool · Dark` desde
  `12 · Inicio`.
- “Compartir ayuda” y “Copiar” generan Markdown con título, resumen, secciones y
  pregunta guía; no incluyen datos financieros y muestran el aviso de
  responsabilidad.
- Flujo de ejemplo: activar `ai` en Experiencia → Exportar grupo/bloques → pedir
  presupuesto o lista a la IA → Importar JSON → revisar previsualización →
  actualizar el prompt del agente si cambian catálogos.

### Tokens

Superficies `flat`/`outlined`; avisos con `warning`/`info`; estados con
`success`/`danger`; chips con `chipBg` y `border`. Sin glass. La pill de grupo
sigue en la cabecera; el multi-selector de grupos es un campo.

### Hallazgos

- `Bolsas` enlaza `25 · Bolsas` desde el drawer; `24 · Ajustes` ya no se solapa y
  su pill muestra “Diciembre 2026”.
- Pendiente no bloqueante: el resultado de importación (toast y acciones “Ver
  sección afectada”/“Restaurar respaldo previo”) no tiene tablero propio.
- Hallazgo preexistente: `23b · Ayuda · Tema` y `22f · Cierre · Finalizado`
  comparten x y se solapan; no se movió para no alterar el layout aprobado.


---

## Parte 4 — Ajustes de alcance y relaciones

### Cambios

- El selector de grupos de Exportar replica el selector global: año, lista
  ordenada y selección múltiple; los años no se mezclan.
- Se pueden acotar los bloques por entidad: ahorros, personas, compras, fijos,
  financiamientos, vehículos y bolsas. Vacío significa “todas”.
- El contexto exportado incluye nombres y refs de grupos, catálogos, personas,
  fijos, ahorros, listas de compras, financiamientos, vehículos y bolsas. Las
  filas hijas usan `*Ref` para enlazar con ellos.
- El system prompt explica que `*Ref` y el contexto permiten relacionar cada
  fila con su grupo, ahorro, lista, financiamiento, vehículo o bolsa.
- La ayuda se puede compartir completa o por categorías, además de un tema
  concreto.

### Datos

- `AiContext` añade `savings`, `shoppingLists`, `financings`, `vehicles` y
  `bags` con `ref`, `name` y metadatos mínimos.
- `AiExportOptions` acepta refs de `savings`, `people`, `shoppingLists`,
  `fixeds`, `financings`, `vehicles` y `bags`.
- Los hijos se filtran con el padre incluido: historial por ahorro, artículos
  por lista, pagos/ajustes por financiamiento, combustible/mantenimiento/
  recordatorios por vehículo y valores por bolsa.
- El contexto se filtra por la selección, pero el token del agente sigue
  calculándose con los catálogos/grupos/personas completos.
- Los grupos del contexto se ordenan por año y mes descendentes.

### Interfaz

- `AiGroupSelector`: campo con resumen, modal por año, “Seleccionar año”,
  “Limpiar” y checkboxes.
- Sección “Alcance” en Exportar: grupos y selectores de entidades según los
  bloques activos. No muestra selectores de módulos ocultos.
- Ayuda: “Compartir ayuda completa” y “Compartir por bloques” generan Markdown
  con todos los temas o con las categorías elegidas.

### Ayuda

- Se actualiza el tema `aiData` para explicar los filtros y las relaciones.
- La ayuda compartible incluye una pregunta guía distinta para colecciones
  (“usa esta ayuda oficial…”) y no incluye datos financieros.

### Pruebas

- DB: filtrar ahorros/historial, personas, listas/artículos y bolsas/valores;
  comprobar contexto y orden de grupos.
- Ayuda: Markdown de colección con varios temas y aviso de responsabilidad.
- QA: selector de grupos por año, filtros de entidades, exportación de una
  selección y ayuda completa/por bloques.

### Estado

Implementado el 2026-12-05; pendiente QA visual y prueba manual del APK.


---

## Parte 5 — Verificación y APK

### Estado

- Sección 16 “Datos e IA” con tabs Exportar, Importar y Agente; drawer antes de
  Ajustes; flag `ai` activo por defecto en los tres presets.
- Contrato, dinero/fechas, refs, export de 13 bloques, import aditivo,
  movimientos, prompts, agente y ayuda compartible.
- Tableros `26`–`26o` y `23`–`23h` en Bright/Dark; 124 tableros y 1227
  interacciones por página.
- Verificación completa en verde y APK release local generado.
- Prueba manual del APK final confirmada por el usuario (2026-12-05).

### QA en emulador

- Activar y apagar `ai` en Experiencia; la sección desaparece y vuelve sin
  perder datos.
- Exportar catálogos/grupos, copiar el JSON y volver a importarlo; la
  previsualización reutiliza catálogos y grupos.
- Importar un presupuesto externo de $350.00 y abrir Presupuestos; el gasto
  planificado aparece en el plan del grupo.
- Copiar el system prompt del agente y confirmar el estado “Up to date”.
- Abrir el tema de ayuda `aiData` y usar “Compartir ayuda” con vista previa
  Markdown.

#### Simulación de IA externa (2026-12-05)

- Export real del emulador (`Groups:1`, noviembre 2026) entregado a un agente
  externo junto con el system prompt y la ayuda `aiData`.
- Presupuesto inferido de los registros: ingreso $1000, gasto planificado
  $1620, neto −$620, real −$650 y variación −$30. Importado en la app: 4 líneas
  nuevas y 2 entidades reutilizadas (plan y línea de Groceries fusionada).
- Lista desde factura ficticia: 4 ítems importados en una lista abierta.
- Ahorro propuesto: “Fondo de emergencia” con $500.00 y meta de $3000 (17%).
- Las tres importaciones crearon backup SQL previo y respetaron la
  previsualización (crear/reutilizar).
- Se corrigió la advertencia de movimientos sin registro vinculado: ahora usa
  `AI_LINK_SKIPPED` y una sección “Advertencias” separada de los errores, en
  lugar de mostrar “el archivo no es válido”.
- Pruebas añadidas en `src/db/ai/__tests__/db.test.ts`: presupuesto inferido,
  lista desde factura, plan de ahorro, orden de grupos por año y advertencia
  `AI_LINK_SKIPPED`; en `src/domain/ai/__tests__/prompts.test.ts`: nombres y
  refs de entidades relacionadas.

#### Corrección de prompts (2026-12-05)

- Hallazgo del usuario: con solo el **system prompt** la IA no conocía la
  estructura JSON de presupuestos; al copiar el prompt de la tarea, sus datos de
  ejemplo podían sustituir la conversación real.
- El system prompt ahora incluye la estructura de `data` de **cada bloque
  disponible**, con marcadores `<...>` en vez de datos ficticios.
- Los prompts de tarea usan la misma estructura con marcadores y una regla
  explícita: si la conversación ya tiene datos reales, se usan esos.
- Compatibilidad: `data.budgets` plano (`groupRef`, `category`, `limitAmount`)
  se convierte en un plan con líneas (`AI_FORMAT_NORMALIZED`), infiere el tipo de
  registro desde fijos/efecto y deja el plan listo para revisar.
- El token del prompt incluye la versión de la estructura (`AI_PROMPT_VERSION`),
  así que tras actualizar la app el agente muestra “desactualizado” y pide
  recopiar el system prompt.
- Prueba de regresión con el presupuesto real de 12 líneas y $724.00.
- Pruebas: 515 en total.

#### Correcciones de presupuestos (2026-12-05)

- Detalle de un ítem en **Propio bruto**: `fetchLineRecords` no aplanaba
  `RecordTypes.effect`, así que el modal no reconocía gastos y mostraba $0.00.
  Ahora usa `recordEffect` y cae al efecto anidado. Verificado con Rent:
  `$1200.00`.
- Bloque de presupuesto del **Inicio**: no recibía el modo de importe y siempre
  usaba “Tu parte”. Ahora usa `useSummaryMode`. Verificado en “Compartido”:
  gasto real `$0.00` y saldo esperado `$729.00`.
- Pruebas de `recordEffect` para efecto plano, anidado y ausente.

### Hotfix — fecha del saldo inicial (Multimoney)

- Síntoma: un “Balance inicial” de un backup ya creado conserva una fecha
  incorrecta y distorsiona el gráfico de ahorros.
- Alcance: solo el movimiento `initial` permite editar su fecha. Monto, persona,
  nota, registro vinculado y el resto de movimientos siguen de solo lectura.
- Al guardar se actualizan `change_date` y el periodo derivado; no cambia el
  monto ni recalcula totales.
- La lista de movimientos ordena por fecha como el gráfico; el inicial solo gana
  cuando hay empate, así que al corregir la fecha deja de aparecer primero.
- Cada fila muestra el monto del movimiento y, en texto pequeño, el saldo
  resultante de ese movimiento.
- Implementado en `updateInitialMovementDate`, `SavingMovementDetails`, la
  pantalla de Ahorros y `sortSavingMovements`; cubierto por
  `canEditSavingMovementDate` y las pruebas de orden.

### APK

- Ruta: `dist/apk-local/PocketTool-4.0.7-datos-ia.apk`.
- Tamaño: 149 MB.
- Firma: debug de Expo (solo para probar; no para Play).
- SHA-256:
  `c176ef97466e7bc2958d6b4083b017eb4d1aef768ec154ff043e0fc824115879`.
- Instalación: `adb install -r dist/apk-local/PocketTool-4.0.7-datos-ia.apk`.
- Si hay una versión de Play/EAS con otra firma, respalda y desinstala antes.
- Incluye el system prompt con estructura por bloque, los prompts de tarea con
  marcadores, el token versionado y la conversión de presupuestos planos.

### Pendientes no bloqueantes

- Detección proactiva de registros duplicados por fecha+monto+nombre+grupo.
- Tablero de resultado de importación (toast y acciones) en Penpot.
- Recorrido manual de todos los flows de Penpot en modo visualización.
- Paridad formal app ↔ Penpot por muestreo de los tableros nuevos.

### Cierre

- Aprobada por el usuario tras probar el APK final el 2026-12-05.

