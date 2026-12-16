# Recordatorios y notificaciones locales

**Cuándo leer:** al agregar una fuente de recordatorios, tocar la programación
local, el widget de recordatorios o la pantalla de Notificaciones.
**Resumen:** PocketTool programa notificaciones locales con el teléfono, sin
servidor. Un registro de fuentes produce avisos; el planificador reconcilia y
el widget muestra los próximos.
**Secciones:** Modelo · Fuentes · Ajustes · Programación · Datos · UI · Widget ·
Agregar una fuente · Pruebas.

## Modelo

- **Fuente (`ReminderSourceId`):** `fixed`, `financing`, `cardCut`,
  `cardPayment`, `vehicle`, `manual`. Cada una produce `ReminderItem` con clave
  estable, título, cuerpo, fecha, enlace y canal.
- **Ítem:** la unidad que se programa. La clave incluye fuente, entidad,
  variante (`primary`/`early`) y fecha.
- **Plan:** lista ordenada y limitada por ventana y cupo.
- **Agenda:** mapa `key → { id, signature }` en AsyncStorage. Solo se cancelan
  identificadores de ese mapa; nunca notificaciones ajenas a PocketTool.

## Fuentes

| Fuente | Fecha | Supresión |
| --- | --- | --- |
| `fixed` | Ocurrencia mensual de `fixed_day` a la hora configurada | Mes ya registrado con `fixed_id` |
| `financing` | Cuota mensual no pagada (`first_payment_date` + pagos) | No aplica; avanza con pagos |
| `cardCut` | Ocurrencia mensual de `closing_date` de tarjetas | No aplica |
| `cardPayment` | Ocurrencia mensual de `payment_date` de tarjetas | No aplica; se apaga la fuente |
| `vehicle` | `next_due_date` dentro de la ventana | No aplica; el servicio actualiza la fecha |
| `manual` | `due_at` del recordatorio | El usuario completa o elimina |

Días 29–31 se ajustan al último día del mes. Las fechas pasadas no se programan.
Las tarjetas se detectan con `isCreditCardPaymentMethod`; si no hay
`payment_date`, solo se genera corte. Los avisos de vehículo usan fechas, no
kilómetros.

## Ajustes

`remindersSettings` (AsyncStorage, incluido en el respaldo):

```ts
{
  version: 1,
  enabled: false,
  hour: 9,
  minute: 0,
  showAmounts: true,
  sources: {
    fixed: { enabled: true, daysBefore: 0 },
    financing: { enabled: true, daysBefore: 0 },
    cardCut: { enabled: true, daysBefore: 0 },
    cardPayment: { enabled: true, daysBefore: 0 },
    vehicle: { enabled: true, daysBefore: 0 },
    manual: { enabled: true, daysBefore: 0 },
  },
}
```

- **Maestro:** apaga todo y cancela la agenda propia.
- **Por fuente:** apaga solo esa fuente.
- **Días antes:** 0, 1, 2, 3 o 7; aplica a fuentes automáticas.
- **Montos:** preferencia de texto; no cambia qué se programa.
- JSON inválido o incompleto cae a los valores por defecto.

## Programación

- Trigger `DATE` de `expo-notifications`; canal por fuente en Android.
- Ventana rodante de 45 días y máximo 56 pendientes (límite iOS: 64).
- Prioridad al recortar: aviso del día sobre pre-aviso; luego la fecha más
  cercana.
- Se sincroniza al arrancar, al volver a primer plano, tras escribir datos y al
  cambiar ajustes o idioma (con debounce).
- Sin permiso, con el maestro apagado o con el flag `reminders` apagado no se
  programa nada y se cancelan las notificaciones propias.
- Editar una tarjeta emite `notifyDataChanged()` y reprograma sin reiniciar.
- Alarmas inexactas (`bestEffort`): sin `SCHEDULE_EXACT_ALARM`.

## Datos

- `Reminders` (`reminders`): `title`, `notes`, `due_at`, `completed_at`,
  auditoría y soft delete. Índice `idx_reminders_due` sobre pendientes.
- Migración `0032`; `SCHEMA_VERSION` 32. No mueve dinero ni crea `Records`.

## UI

- `app/(reminders)/index.tsx` y `app/reminders.tsx` (deep link del widget).
- `src/components/reminders/RemindersScreen.tsx`: grupos Hoy/Mañana/Semana,
  filtros por fuente en una fila horizontal desplazable con conteo (incluye
  financiamientos, corte y pago de tarjeta), configuración de notificaciones
  arriba y alta/edición manual; la pantalla completa hace scroll.
- `src/components/reminders/ReminderForm.tsx`: título, nota, fecha y hora.
- `app/(settings)/reminders.tsx`: permiso, maestro, hora, fuentes, montos,
  próximos y prueba.
- Flag `reminders`: si se apaga, se ocultan la sección y sus ajustes y se
  cancelan sus notificaciones.

## Widget

- `widgets.reminders` en el snapshot: `state`, `items[]` (3),
  `notificationsEnabled`, `footer`, `updated` y `links`.
- Kotlin `RemindersWidget` (Glance, 4×2) muestra fecha, título y símbolo de
  fuente; abre `/(reminders)`.
- Estados: `ready`, `module_off`, `empty`; con notificaciones apagadas muestra
  el pie “Notificaciones apagadas”.

## Agregar una fuente

1. Agrega el ID a `ReminderSourceId` y su entrada en `ReminderSettings.sources`.
2. Crea una función pura en `src/domain/reminders/sources.ts` que devuelva
   `ReminderItem[]` con clave estable y canal.
3. Carga sus datos en `src/reminders/sync.tsx` respetando el flag del módulo.
4. Suma su interruptor, textos bilingües y prueba.
5. Refleja el bloque en BoardLab y actualiza este documento.

## Pruebas

- `src/domain/reminders/__tests__/occurrences.test.ts`
- `src/domain/reminders/__tests__/plan.test.ts`
- `src/domain/reminders/__tests__/sources.test.ts`
- `src/reminders/__tests__/settings.test.ts`
- QA manual con APK: permiso, aviso de prueba, tap, completar manual, apagar
  fuente, reinicio del teléfono y cambio de idioma.
