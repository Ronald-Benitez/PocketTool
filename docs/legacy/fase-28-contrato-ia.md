# Fase 28 — Contrato IA y matriz de pruebas

**Cuándo leer:** al implementar el formato `pockettool-ai`, sus validaciones,
los importadores por bloque o las pruebas de la Fase 28.
**Resumen:** anexo técnico del plan de Datos e IA: envoltorio JSON, convenciones,
reglas de importación por bloque, códigos de error, prompts y matriz de pruebas.
**Secciones:** Envoltorio · Convenciones · Reglas por bloque · Errores ·
Prompts · Interacciones · Implementación · Pruebas · Hallazgos · Riesgos.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-05 · **Fase:** 28
**Leer solo si:** necesitas el contrato, las reglas o las pruebas de la fase.
**Plan:** [`fase-28-datos-ia-plan.md`](fase-28-datos-ia-plan.md)

## Envoltorio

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

## Convenciones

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

## Reglas por bloque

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

## Errores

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

## Prompts

### System prompt (agente)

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

### Tareas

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

### Compatibilidad de presupuestos planos

`data.budgets` con `groupRef`, `category` y `limitAmount` se convierte en un plan
por grupo y líneas, infiere el tipo de registro y avisa con
`AI_FORMAT_NORMALIZED`. La forma canónica `budgetPlans` + `budgetLines`/`lines`
tiene prioridad.

## Interacciones

### Exportar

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

### Importar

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

### Agente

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

### Estados y errores

- Vacío, carga, error de archivo, JSON inválido, versión no soportada, límite
  excedido, error de base de datos y éxito parcial no aplica (todo o nada).
- Errores de base de datos con `mapDatabaseError` y código visible en `__DEV__`.
- Los textos largos (prompt, JSON) usan un visor con scroll y botón de copiar;
  nunca se muestran completos en una tarjeta.
- El modal de confirmación de importación incluye el backup previo y el aviso de
  que la operación no se puede deshacer sin restaurarlo.

## Implementación

### Ola 1 — Contrato y export

- [x] `src/domain/ai/contract.ts`, `normalize.ts`, `money.ts`, `dates.ts`,
      `refs.ts`, `errors.ts` y tests.
- [x] Registro de bloques y colectores de los 13 bloques.
- [x] Envoltorio, contexto, token de versión y límites.
- [x] Export JSON, paquete Markdown y plantilla vacía.
- [x] Textos es/en de bloques y errores.

### Ola 2 — Import de planificación

- [x] Parser de archivo/portapapeles/Markdown; nunca SQL.
- [x] Esquemas zod de importación para catálogos y fijos, que hoy no tienen.
- [x] Previsualización, validación de refs y conflictos.
- [x] Transacción única y backup previo.
- [x] Importadores: catálogos, grupos, personas, bolsas, compras, presupuestos,
      fijos, financiamientos (definición), ahorros (cuenta), vehículo.
- [x] Resultado, restaurar respaldo y pruebas de rollback.

### Ola 3 — Movimientos

- [x] Registros y pagos de crédito con reglas de `pockettool-records`.
- [x] Historial de ahorros, pagos de financiamientos, combustible,
      mantenimiento, compras cerradas y liquidaciones.
- [x] Cierres en borrador, rechazo de finales.
- [ ] Detección de duplicados por fecha+monto+nombre+grupo (pendiente no bloqueante; el import evita doble vínculo).

### Ola 4 — Agente y prompts

- [x] System prompt, token, estado y aviso de desactualización.
- [x] 10 prompts de tarea con contexto y plantilla.
- [x] Acciones “Exportar datos para esta tarea”.
- [x] Pruebas de generación y token.

### Ola 5 — UI, Experiencia, ayuda y verificación

- [x] `app/(ai)/`, componente de bloques, bandeja, previsualización y visor.
- [x] Flag `ai`, switch en Experiencia, ruta, drawer, `normalizeFeatures` y tests.
- [x] i18n, ayuda, `docs/database.md` si aplica y `docs/architecture/features.md`.
- [x] Compartir ayuda: Markdown, copiar/compartir y tema `aiData` con flujo.
- [x] Penpot Bright/Dark del bloque 16 y `23e`–`23f` de Ayuda; `board-inventory`.
- [x] `typecheck`, `test:db`, Jest, lint, doctor, `docs:audit` y APK.

## Pruebas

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

## Hallazgos de diseño

- **Resuelto:** `Bolsas` enlaza `25 · Bolsas` desde el drawer en ambas páginas.
- **Resuelto:** `24 · Ajustes` ya no se solapa con `25 · Bolsas` en `Dark`.
- **Resuelto:** la pill de `24 · Ajustes` muestra “Diciembre 2026” en ambas
  páginas.
- **Pendiente no bloqueante:** el resultado de importación (toast, “Ver sección
  afectada” y “Restaurar respaldo previo”) no tiene tablero propio; `26i` vuelve
  a Importar.

## Riesgos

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
