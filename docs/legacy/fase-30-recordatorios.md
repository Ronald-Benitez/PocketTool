# Fase 30 — Recordatorios y notificaciones locales

**Relacionado:** [Anterior: Fase 29](fase-29-widgets.md) · [Siguiente: Fase 31](fase-31-combustible.md) · [Índice](README.md) · [Estado](../phases.md) · [Recordatorios](../architecture/reminders.md)

**Cuándo leer:** al planear, diseñar, implementar o verificar recordatorios
manuales, notificaciones locales o el widget de próximos recordatorios.
**Resumen:** notificaciones locales para compromisos, financiamientos y vehículo;
sección **Recordatorios** con recordatorios manuales; widget Android de próximos
por fecha; motor extensible para futuras secciones.
**Secciones:** Decisión · Alcance · Datos · Programación · Interacciones ·
Widget · Diseño · Ayuda · Documentación · Pruebas · Criterios · Riesgos ·
Hallazgos · Verificación · Avance.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-07
**Leer solo si:** necesitas el detalle de implementación, decisiones o QA de
la Fase 30. Para el estado vigente usa `../phases.md`.

## Secciones

- Decisión · línea 17
- Alcance · línea 56
- Datos · línea 91
- Programación · línea 187
- Interacciones · línea 205
- Widget · línea 255
- Diseño · línea 270
- Ayuda · línea 293
- Documentación · línea 306
- Pruebas · línea 317
- Criterios de aceptación · línea 337
- Riesgos · línea 361
- Hallazgos · línea 376
- Verificación · línea 402
- Avance · línea 419

--- · **Inicio:** 2026-12-06 · **Cierre:** 2026-12-07
**Fase:** 30 · **Plataformas:** Android e iOS; widget solo Android
**Dependencias nuevas:** `expo-notifications` (SDK 58, `~58.1.11`), migración
`0032`, widget Glance adicional en `pocket-widgets`

## Decisión

- Notificaciones **locales**, programadas por el teléfono. Sin push, backend ni
  cuenta. La arquitectura es un **registro de fuentes** (`ReminderSource`):
  sumar créditos/tarjetas, ahorros, presupuesto o cierre será un adaptador, sus
  textos y su entrada de ajustes, sin reescribir la programación.
- Fuentes automáticas: **compromisos y gastos fijos** (`Fixed`),
  **financiamientos** y **recordatorios de vehículo** por fecha.
- Los **recordatorios manuales** son una entidad propia (título, nota, fecha y
  hora, completado) que alimenta el mismo motor.
- Nueva sección de drawer **Recordatorios** con próximos (automáticos y
  manuales), alta/edición manual y acceso a la configuración.
- Nuevo flag de experiencia `reminders` (módulo), activo por defecto en los tres
  presets y ocultable como cualquier otro. Si se apaga, la sección se oculta y
  se cancelan sus notificaciones.
- **Migración `0032`** solo para `Reminders` (manuales). Los ajustes y el mapa de
  notificaciones programadas van en AsyncStorage.
- El permiso se pide **solo desde Ajustes → Notificaciones**, nunca al arrancar.
- Control en tres niveles: **permiso del sistema**, **interruptor maestro** y
  **un interruptor por fuente** (fijos, financiamientos, vehículo, manuales).
  Apagar cualquiera cancela lo programado de ese alcance; ocultar montos es una
  preferencia aparte que solo cambia el texto.
- Alarmas **inexactas** (`delivery: 'bestEffort'`) en la v1: sin
  `SCHEDULE_EXACT_ALARM` ni la política de Google Play para alarmas exactas. El
  sistema puede entregar con minutos de retraso.
- El bloque de IA para recordatorios manuales queda como deuda documentada: el
  respaldo completo sí incluye la tabla.

### Partes de la fase

| Parte | Entregable | Depende de |
| --- | --- | --- |
| A | Motor, ajustes de notificaciones y permiso | — |
| B | Sección Recordatorios: tabla, repositorio, CRUD y lista | A |
| C | Widget Android “Recordatorios” con próximos por fecha | A |

Se implementan en orden A → B → C dentro de la misma fase; ninguna parte se
declara terminada sin sus pruebas.

## Alcance

### Incluye

- `Ajustes → Notificaciones`: permiso, interruptor maestro, hora global
  (09:00 por defecto), interruptor y días antes por fuente, privacidad de
  montos, vista previa y notificación de prueba.
- Sección `Recordatorios`: lista cronológica de todas las fuentes, filtros,
  alta/edición/completar/eliminar manuales, estados vacío/vencidos/error y
  acceso a Notificaciones.
- Recordatorios automáticos por fecha:
  - `Fixed`: día mensual (`fixed_day`, ajustado al último día del mes).
  - `Financings`: próxima cuota no pagada de financiamientos activos.
  - `VehicleReminders`: `next_due_date` o `last_service_date + interval_months`.
- Pre-aviso opcional además del aviso del día.
- Supresión de recordatorios ya resueltos (ver Datos).
- Widget Android 4×2 “Recordatorios” con los próximos por fecha.
- Deep links desde notificación y widget a la sección correspondiente.
- Registro extensible, ayuda bilingüe, diseño Bright/Dark y documentación.

### No incluye

- Push remoto, servidor, cuentas o sincronización entre dispositivos.
- Alarmas exactas, tareas en segundo plano o reprogramación sin abrir la app.
- Repetición de recordatorios manuales (diaria, semanal o mensual); la v1 es de
  una sola fecha. El modelo se puede extender después.
- Recordatorios por kilometraje: el odómetro solo cambia cuando la app registra
  datos; el estado sigue visible en Vehículo.
- Recordatorios por ítem (cada fijo o vehículo con su interruptor); la v1
  configura por fuente.
- Crear un `Record` desde un recordatorio manual.
- Bloque de IA para recordatorios manuales (deuda documentada).
- Créditos/tarjetas, ahorros, presupuesto o cierre como fuentes automáticas
  (quedan preparados por el registro).

## Datos

### Tabla `Reminders` (manuales)

| Columna | Tipo | Regla |
| --- | --- | --- |
| `id` | INTEGER | PK autoincrement |
| `title` | TEXT | Obligatorio, 1–120 caracteres |
| `notes` | TEXT | Opcional, hasta 1000 caracteres |
| `due_at` | INTEGER | Timestamp ms; fecha y hora local |
| `completed_at` | INTEGER | `null` = pendiente; valor = completado |
| `created_at`, `updated_at` | INTEGER | Auditoría estándar |
| `deleted_at` | INTEGER | Soft delete |

Índice `idx_reminders_due` sobre `due_at` con
`deleted_at IS NULL AND completed_at IS NULL`. Sin `group_id`: es personal y
global. No mueve dinero, así que no crea `Records`.

### Fuentes

| Fuente | Datos | Fecha del aviso | Supresión |
| --- | --- | --- | --- |
| `fixed` | `Fixed`: nombre, monto, día, tipo | Próxima ocurrencia mensual de `fixed_day` a la hora elegida | Si hay un `Record` con `fixed_id` en el mismo mes de la ocurrencia |
| `financing` | `Financings` activos con pagos y ajustes | Próxima cuota no pagada: `first_payment_date` + cuotas pagadas; si falta, `payment_day` | Si hay un `FinancingPayment` en el mismo mes de la cuota |
| `vehicle` | `VehicleReminders` activos, con `Vehicles` | `next_due_date` o `last_service_date + interval_months` | No aplica: el servicio actualiza `next_due_date` |
| `manual` | `Reminders` pendientes | `due_at` | No aplica: el usuario completa o elimina |

Reglas:

- Días 29–31 se ajustan al último día del mes.
- Fechas pasadas no generan notificaciones nuevas; la lista las muestra como
  vencidas.
- Monto 0 o desconocido se omite. Si “Mostrar montos” está apagado, el texto solo
  nombra el compromiso.
- Si un módulo está apagado (`fixeds`, `financings`, `vehicle`), su adaptador no
  produce ítems y se cancelan sus notificaciones.
- Los manuales usan su hora; la hora global aplica a las fuentes automáticas y
  al pre-aviso.

### Registro extensible

```ts
type ReminderSourceId =
  | 'fixed' | 'financing' | 'vehicle' | 'manual';
  // futuras: 'creditCard' | 'saving' | 'budget' | 'closing'

type ReminderItem = {
  key: string; source: ReminderSourceId; title: string; body: string;
  date: number; url: string; channelId: string;
};

type ReminderSource = {
  id: ReminderSourceId;
  enabled: (ctx: ReminderContext) => boolean;
  build: (ctx: ReminderContext) => ReminderItem[];
};
```

`ReminderContext` expone `now`, `language`, `settings` y los datos cargados por
el orquestador. Un adaptador no programa notificaciones ni toca AsyncStorage:
solo devuelve ítems; el planificador decide.

### Ajustes (AsyncStorage)

```ts
// reminderSettings
{
  version: 1,
  enabled: false,
  time: { hour: 9, minute: 0 },
  showAmounts: true,
  sources: {
    fixed: { enabled: true, daysBefore: 0 },
    financing: { enabled: true, daysBefore: 0 },
    vehicle: { enabled: true, daysBefore: 0 },
    manual: { enabled: true, daysBefore: 0 },
  },
}
```

- `reminderSchedule`: mapa `key → { id, signature }` de notificaciones propias.
  `signature` incluye fecha, título, cuerpo y URL para reprogramar si cambió el
  contenido (monto, idioma, hora).
- JSON inválido o claves faltantes caen a los valores por defecto sin romper el
  arranque. El respaldo actual exporta todas las claves de AsyncStorage.
- El plan vigente se comparte en memoria con el store `reminderPlan` para que la
  sección y el widget no dupliquen cálculos.

### Identidad y reconciliación

Nunca se cancelan notificaciones ajenas: solo identificadores del mapa propio.
En cada sincronización: construir la lista deseada, cancelar claves que ya no se
quieren, reprogramar `signature` distinta, programar claves ausentes y olvidar
identificadores ya entregados. La clave estable evita duplicados aunque la
sincronización corra varias veces.

## Programación

- `expo-notifications` con triggers `DATE`
  (`SchedulableTriggerInputTypes.DATE`).
- Ventana rodante de **45 días** y máximo **56 pendientes** (margen bajo el
  límite de 64 de iOS). Prioridad: aviso del día antes que pre-aviso y, dentro de
  cada tipo, la fecha más próxima.
- Re-sincronización al arrancar, al volver a primer plano (`AppState`), tras
  escribir datos (`subscribeDataChanged`) y al guardar ajustes o cambiar idioma,
  agrupada con debounce.
- Canales Android por fuente (`commitments`, `vehicle`, `manual`, `general`)
  creados antes de pedir el permiso de Android 13; permiten silenciar categorías.
- `setNotificationHandler` para mostrar en primer plano; al tocar,
  `addNotificationResponseReceivedListener` y `getLastNotificationResponse()` en
  arranque en frío, navegando al `url` cuando el router está listo.
- Sin permiso o con el maestro apagado: no se programa nada y se cancelan las
  notificaciones propias pendientes.

## Interacciones

### Drawer y sección Recordatorios

- Entrada `Recordatorios` (campana) gobernada por `reminders`, después de
  Compromisos. `app/(reminders)/_layout.tsx` usa `StackBase`; la pantalla no crea
  un `Stack` interno.
- Lista de lo más próximo, agrupada Hoy · Mañana · Esta semana · Después. Cada
  fila: fecha/hora, título, distintivo de fuente y monto si aplica. Las
  automáticas abren su sección; las manuales abren edición con completar y
  eliminar por swipe/confirmación.
- Filtros: Todos · Manuales · Compromisos · Vehículo. Acción
  “+ Nuevo recordatorio” y enlace a `Ajustes → Notificaciones`.

### Formulario manual

- Título obligatorio, nota opcional, `DateField` y hora con `SelectField` de
  intervalos de 15 minutos (sin componente nuevo).
- Valida título y fecha futura. Un vencido se completa, reprograma o elimina; no
  se guarda una fecha pasada nueva.
- Guardar usa el repositorio y refresca lista y plan.

### Pantalla Notificaciones (Ajustes)

1. **Estado:** permiso (sin pedir / concedido / denegado) e interruptor maestro.
2. **Horario:** selector de hora global.
3. **Fuentes:** tarjeta por fuente con interruptor, días antes y descripción.
4. **Privacidad:** “Mostrar montos en la notificación”.
5. **Próximos:** hasta 8 avisos con icono, título y fecha; vacío y botón de
   prueba.
6. **Ayuda:** enlace al tema.

### Textos de notificación (ejemplos)

- Compromiso: “Renta” · “Vence hoy · $850.00”.
- Pre-aviso: “Renta” · “Vence en 3 días · $850.00”.
- Financiamiento: “Cuota Toyota” · “Cuota 5 de 24 · $320.00”.
- Vehículo: “Cambio de aceite” · “Toyota Corolla · Vence en 7 días”.
- Manual: “Llamar al banco” · “Hoy 16:30 · Nota corta”.

### Estados

- Permiso sin pedir: explicación y “Permitir”.
- Denegado: “Abre los ajustes del sistema” si no se puede volver a pedir.
- Maestro apagado: fuentes y vista previa atenuadas o contraídas.
- Sin próximos: vacío con enlace a la sección.
- Módulo apagado: la fuente no se muestra.
- Cargando/error de datos: estados discretos con reintento.
- Manual vencido: fila destacada y acciones completar/reprogramar/eliminar.

## Widget

- Cuarto widget Glance en `pocket-widgets`: “Recordatorios”, 4×2.
- Próximos 3 ordenados por fecha: fecha corta, título y punto de color por
  fuente. Tocar abre la sección.
- Snapshot: `widgets.reminders` con `state`, `items[]`,
  `notificationsEnabled`, `emptyLabel`, `updated` y `links`.
- Estados: `ready`, `module_off` (flag apagado), `empty` y `stale`. Si las
  notificaciones están apagadas, muestra los próximos con “Notificaciones
  apagadas”.
- Ajustes → Widgets agrega la tarjeta descriptiva; comparte `textScale` e idioma
  y no muestra montos.
- `WidgetSync` lee `reminderPlan` y lo publica; al cambiar el plan se republica
  el snapshot.

## Diseño

Entregables del rol Designer en Penpot (Bright y Dark):

- `24 · Ajustes`: sección Notificaciones y conexión al bloque nuevo.
- Drawer: entrada Recordatorios conectada a `28`.
- Bloque 18 “Recordatorios”, tableros `28`–`28p`:
  - `28 · Recordatorios`; `28b · Filtros`; `28c · Vacío`; `28d · Vencidos`;
  - `28e · Nuevo recordatorio`; `28f · Editar recordatorio`;
  - `28g · Confirmar eliminación`;
  - `28h · Notificaciones`; `28i · Sin permiso`; `28j · Permiso denegado`;
  - `28k · Maestro apagado`; `28l · Hora` (overlay);
  - `28m · Notificación · Compromiso`; `28n · Notificación · Vehículo`;
  - `28o · Notificación · Manual`; `28p · Notificación · Prueba`.
- Bloque 17 Widgets: `27h · Widget · Recordatorios`,
  `27i · Widget · Recordatorios vacío` y `27g` actualizado con la tarjeta.
- Conexiones: drawer → `28`, Ajustes → `28h`, `+` → `28e`, fila manual → `28f`,
  swipe → `28g`, hora → `28l`, `27h` → `28`.
- Tokens existentes, superficies sólidas, sin glass. El grupo global no aplica:
  la pantalla no crea ni edita registros financieros.
- Actualizar `board-inventory.md`, conteos de `overview.md` y el checklist de
  paridad.

## Ayuda

- Nuevo tema `reminders` en `src/help/registry.ts` y `src/help/types.ts`:
  manuales, próximos automáticos, notificaciones, permiso y privacidad.
- Textos bilingües en `src/lang/messages/help.ts`: qué es, cómo funciona, pasos,
  ejemplo ficticio, consejos y advertencia (permiso, entrega aproximada,
  privacidad en pantalla bloqueada, sin recordatorios por km).
- Enlazar `reminders` desde `fixeds`, `vehicleReminders` y `widgets`; actualizar
  `widgets` con el cuarto widget.
- Claves de sección y notificaciones en `src/lang/messages/reminders.ts`
  (inglés y español co-localizados).
- Novedad in-app y notas de Play al cerrar con `pockettool-release`.

## Documentación

- Nuevo `docs/architecture/reminders.md`: fuentes, registro, programación,
  permisos, privacidad, límites, widget y cómo agregar una fuente.
- Actualizar `docs/README.md`, `docs/architecture/features.md` (flag y sección),
  `docs/architecture/widgets.md` (cuarto widget),
  `docs/architecture/dependencies/hooks-stores.md` (store de ajustes y plan),
  `docs/architecture/dependencies/screens.md` y `docs/database.md` (tabla y
  migración `0032`).
- Actualizar `docs/phases.md` al iniciar y al cerrar.

## Pruebas

- `src/domain/reminders/__tests__/occurrences.test.ts`: ocurrencia mensual, día
  31, cruce de mes/año, pre-aviso, DST, fechas pasadas y límites de ventana.
- `src/domain/reminders/__tests__/plan.test.ts`: claves estables, deduplicación,
  prioridad/cupo y supresión de pagados.
- `src/reminders/__tests__/settings.test.ts`: defaults, JSON inválido, merge y
  persistencia con AsyncStorage simulado.
- `src/reminders/__tests__/reconcile.test.ts`: cancelar, reprogramar, conservar y
  no tocar identificadores ajenos.
- `src/reminders/__tests__/sources.test.ts`: adaptadores con datos ficticios,
  módulos apagados y fuente manual.
- `src/db/__tests__/reminders.test.ts`: CRUD, soft delete y `completed_at`.
- `src/features/__tests__/*`: flag `reminders` en presets, dependencias y rutas.
- La paridad de claves inglés/español la valida `MessageShape` con typecheck.
- QA manual en emulador/APK: permiso; aviso de prueba en 2 minutos; abrir desde
  la notificación; CRUD manual; negar permiso; apagar fuente; borrar un fijo;
  reiniciar; cambiar idioma; widget con 3 ítems, vacío y módulo apagado; sin
  notificaciones duplicadas.

## Criterios de aceptación

- [ ] Se puede activar Recordatorios, conceder permiso, elegir hora y fuentes, y
      ver la vista previa.
- [ ] Llegan notificaciones de fijo, financiamiento, vehículo y manual en la
      hora configurada (sujetas a la entrega inexacta del sistema).
- [ ] Tocar una notificación abre la sección o el recordatorio correcto.
- [ ] Maestro y fuentes se apagan por separado; apagar cualquiera elimina lo
      programado de ese alcance en la siguiente sincronización y persiste.
- [ ] Ocultar montos cambia solo el texto, no qué se programa.
- [ ] Se crean, editan, completan y eliminan manuales; el cambio se refleja en
      lista, plan y notificaciones.
- [ ] Apagar maestro/fuente, borrar el ítem o apagar el módulo elimina las
      notificaciones propias pendientes en la siguiente sincronización.
- [ ] No se programa nada sin permiso ni con el maestro apagado.
- [ ] Cambiar idioma, monto u hora reprograma los textos pendientes.
- [ ] No se cancela ninguna notificación ajena a PocketTool.
- [ ] Los ajustes sobreviven a exportar/importar respaldo.
- [ ] El widget muestra los próximos 3 por fecha y abre la sección; cubre
      vacío, módulo apagado y notificaciones apagadas.
- [ ] `typecheck`, `test:db`, Jest, lint, `doctor`, `docs:audit` y `expo export`
      en verde.
- [ ] APK instalado y probado; paridad Bright/Dark verificada en Penpot.

## Riesgos

- **Tamaño:** motor + sección + widget. Se mitiga con partes A/B/C y pruebas por
  parte; si el diseño crece, se abre una fase hija para el widget.
- **Entrega inexacta:** Doze o batería puede retrasar. Se documenta; una alarma
  exacta sería otra fase con su política.
- **Ventana rodante:** si no se abre la app en 45 días, los avisos se agotan;
  coherente con una app que no corre en segundo plano.
- **Límite de iOS:** 64 pendientes; cupo 56 y prioridad.
- **Datos desactualizados:** el texto se fija al programar; se reprograma al
  volver a la app.
- **Arranque en frío:** la navegación desde la notificación debe esperar al
  router para no perder el deep link.
- **Widget nativo:** requiere prebuild y APK; no se valida en Expo Go.

## Hallazgos

- H-01: `docs/phases.md` está en el límite de 6 KB. Al abrir la fase se condensa
  el resultado de la Fase 27, ya archivado en `docs/legacy/`.
- H-02: no existe un icono monocromo de notificación; el build debe agregar un
  PNG 96×96 blanco con transparencia.
- H-03: no hay un campo de hora reutilizable en `src/ui/forms`; la v1 usa un
  `SelectField` de intervalos de 15 minutos y evita tocar el kit de UI.
- H-04: se confundió el runtime de Code Mode con el del plugin de Penpot: llamar
  `penpot` suelto devuelve `undefined` y parece un plugin caído. Regla y
  diagnóstico en `docs/design/penpot-workflow.md` y en la skill
  `pockettool-design`.
- H-05: los widgets usaban `strings.xml`, que sigue el idioma del sistema y no
  el de la app. Se corrigió con el bloque `text` del snapshot y respaldo nativo.
- H-06: el widget podía mostrar datos viejos o vacíos porque el aviso nativo
  corría antes de guardar el snapshot. Ahora se guarda y después se publica, y
  se añadió recarga desde el propio widget (`refresh=1`).
- H-07: arranque en blanco con `database is locked` porque la migración usaba
  una transacción exclusiva en una segunda conexión con WAL. Se cambió a
  transacción en la misma conexión, con `busy_timeout` y reintento.
- H-08: el formulario manual bloqueaba la UI porque su efecto dependía del
  repositorio (identidad nueva por render) y se reejecutaba sin fin. Se usa una
  referencia estable y deps mínimas.
- H-09: al crear un recordatorio, zod `.strict()` rechazaba `id: undefined`.
  El repositorio separa `id` antes de validar; hay prueba de regresión.

## Verificación

```sh
npm run db:generate
npm run typecheck
npm run test:db
npm test
npm run lint
npm run doctor
npm run docs:audit
npx expo export
npm run apk-local -- --clean --abi x86_64
```

Además: instalar el APK, recorrer los criterios, comparar pantallas y widget con
Penpot Bright/Dark y actualizar el inventario de tableros.

## Avance

- [x] Planner: plan creado y fase abierta.
- [x] Designer: bloque 18 `28`–`28p` en Bright y Dark, drawer, `24 · Ajustes`,
  `27h`/`27i`, tarjeta en `27g` y 1337 interacciones por página.
  Inventario en `docs/design/board-inventory.md`.
- [x] Builder: parte A (motor y notificaciones).
- [x] Builder: parte B (sección y recordatorios manuales).
- [x] Builder: parte C (widget Android).
- [x] Verifier: `typecheck`, 556 tests, `test:db`, lint 0 errores, `doctor`
  20/20, `docs:audit` y APK vc78 en emulador.
- [x] QA en emulador: alta, edición, completar, permiso concedido, maestro,
  notificación de prueba publicada y alarma a las 22:00.
- [x] Validado en teléfono físico con APK arm64 vc79.
- [x] Cierre: plan archivado y `docs/phases.md` actualizado.
