# Fase 28 — Verificación y APK

**Cuándo leer:** al probar el APK de Datos e IA o revisar el estado de cierre de
la Fase 28.
**Resumen:** implementación completa, QA en emulador, verificaciones, APK para
prueba manual y pendientes no bloqueantes.
**Secciones:** Estado · QA · APK · Pendientes.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-05 · **Fase:** 28
**Plan:** [`fase-28-datos-ia-plan.md`](fase-28-datos-ia-plan.md)

## Estado

- Sección 16 “Datos e IA” con tabs Exportar, Importar y Agente; drawer antes de
  Ajustes; flag `ai` activo por defecto en los tres presets.
- Contrato, dinero/fechas, refs, export de 13 bloques, import aditivo,
  movimientos, prompts, agente y ayuda compartible.
- Tableros `26`–`26o` y `23`–`23h` en Bright/Dark; 124 tableros y 1227
  interacciones por página.
- Verificación completa en verde y APK release local generado.
- Prueba manual del APK final confirmada por el usuario (2026-12-05).

## QA en emulador

- Activar y apagar `ai` en Experiencia; la sección desaparece y vuelve sin
  perder datos.
- Exportar catálogos/grupos, copiar el JSON y volver a importarlo; la
  previsualización reutiliza catálogos y grupos.
- Importar un presupuesto externo de $350.00 y abrir Presupuestos; el gasto
  planificado aparece en el plan del grupo.
- Copiar el system prompt del agente y confirmar el estado “Up to date”.
- Abrir el tema de ayuda `aiData` y usar “Compartir ayuda” con vista previa
  Markdown.

### Simulación de IA externa (2026-12-05)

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

### Corrección de prompts (2026-12-05)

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

### Correcciones de presupuestos (2026-12-05)

- Detalle de un ítem en **Propio bruto**: `fetchLineRecords` no aplanaba
  `RecordTypes.effect`, así que el modal no reconocía gastos y mostraba $0.00.
  Ahora usa `recordEffect` y cae al efecto anidado. Verificado con Rent:
  `$1200.00`.
- Bloque de presupuesto del **Inicio**: no recibía el modo de importe y siempre
  usaba “Tu parte”. Ahora usa `useSummaryMode`. Verificado en “Compartido”:
  gasto real `$0.00` y saldo esperado `$729.00`.
- Pruebas de `recordEffect` para efecto plano, anidado y ausente.

## Hotfix — fecha del saldo inicial (Multimoney)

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

## APK

- Ruta: `dist/apk-local/PocketTool-4.0.7-datos-ia.apk`.
- Tamaño: 149 MB.
- Firma: debug de Expo (solo para probar; no para Play).
- SHA-256:
  `c176ef97466e7bc2958d6b4083b017eb4d1aef768ec154ff043e0fc824115879`.
- Instalación: `adb install -r dist/apk-local/PocketTool-4.0.7-datos-ia.apk`.
- Si hay una versión de Play/EAS con otra firma, respalda y desinstala antes.
- Incluye el system prompt con estructura por bloque, los prompts de tarea con
  marcadores, el token versionado y la conversión de presupuestos planos.

## Pendientes no bloqueantes

- Detección proactiva de registros duplicados por fecha+monto+nombre+grupo.
- Tablero de resultado de importación (toast y acciones) en Penpot.
- Recorrido manual de todos los flows de Penpot en modo visualización.
- Paridad formal app ↔ Penpot por muestreo de los tableros nuevos.

## Cierre

- Aprobada por el usuario tras probar el APK final el 2026-12-05.
