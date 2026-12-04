# Fase 26 — Estética limpia y correcciones pendientes

**Cuándo leer:** al iniciar la limpieza visual posterior al espejo de Penpot o al
tomar cualquiera de los hallazgos de `future-fixes.md`.
**Resumen:** fase de cierre entre el diseño y la app: elimina el glass, adopta
superficies sólidas y resuelve los hallazgos de uso, i18n, fechas, respaldos y
errores de base de datos detectados durante la Fase 25.
**Secciones:** Estado · Decisión · Alcance · Correcciones · Orden · Datos ·
Diseño · Pruebas · Criterios · Riesgos · No objetivos.

**Estado:** ⏸️ En espera · **Inicio:** — · **Fase:** 26
**Base:** `future-fixes.md` (FF-01 a FF-19) y `futuro-borrador.md`.
**Continuación:** [`fase-26-continuacion.md`](fase-26-continuacion.md).

## Estado

La Fase 25 termina con el espejo de Penpot en superficies sólidas, pero la app
todavía conserva `Surface variant='glass'` y varios defectos de uso. Esta fase
convierte esa paridad visual en código y cierra los hallazgos pendientes.

No empezar hasta que la Fase 25 esté cerrada o el usuario lo autorice. El
hallazgo **FF-18** ya quedó corregido como preparación: `mapDatabaseError` lee el
`cause` del ORM y `SettlementForm` muestra el código real.

## Decisión

- **Eliminar el glass de la app.** No se mantiene como variante opcional: el
  sistema visual usa superficies sólidas, borde de 1 px y tokens semánticos.
- **Estética limpia:** un hero como máximo, 2–5 secciones, dos niveles de
  superficie y sin sombras duras ni translucidos.
- **Sin cambios de producto:** se corrigen textos, formatos, errores y layout;
  no se agregan campos, cuentas ni flujos nuevos.
- **Penpot sigue siendo espejo:** el diseño ya es sólido; si un tablero discrepa,
  se actualiza el tablero, no se reintroduce glass.

## Alcance

1. **Sistema visual limpio (FF-12).**
   - `SectionCard` deja de usar `glass` por defecto.
   - Sustituir `variant='glass'` en Registros, tabla de registros y galería.
   - Retirar `glass` de `Surface`, `shadows.glass` y `GLASS_ALPHA`, o dejarlo
     como alias deprecado sin uso; la decisión final se toma al implementar.
   - Actualizar `visual-identity.md`, `architecture/ui.md`, `src/ui/AGENTS.md`,
     pruebas de `Surface` y cualquier captura de paridad.
2. **Personas (FF-13, FF-18, FF-19).**
   - Mantener el mapeo de errores de base de datos y el límite de notas.
   - Reorganizar “Movimientos / Registrar pago / Editar / Eliminar” para que no
     se desborden en 411 dp.
   - Separar compras y pagos en la tarjeta y mostrar la reconciliación del saldo.
   - Verificar dos compras con pagadores distintos: $100 del usuario al 50 % y
     $50 de la otra persona al 50 % deben dejar $25 a favor, no $0.
   - Reproducir el caso con un pago de $50: si existe un “Pago”, el saldo $0 es
     correcto; la UI debe hacerlo evidente.
3. **i18n y formatos (FF-01, FF-02, FF-03, FF-04, FF-17).**
   - Placeholder traducido en `SelectField`.
   - Títulos de crear/editar registro sin “item” hardcodeado.
   - Fechas con el idioma de la app, no el locale del dispositivo.
   - Unidades inválidas normalizadas.
   - Plurales de artículos y marcados.
4. **Respaldos (FF-05, FF-06).**
   - Guardar el `.sql` en el dispositivo, no solo compartir.
   - Botón para reiniciar la app tras importar.
   - Reparar el orden del ahorro inicial al importar un respaldo antiguo.
5. **Pulido de pantallas (FF-07 a FF-11, FF-14 a FF-16).**
   - Título de financiamientos, fechas de Registros, chip de crédito.
   - Etiquetas visibles en Respaldo, límites del seed, resumen de crédito,
     “sin límite” en Créditos y `kind` desconocido en Ahorros.
6. **Pendientes de `futuro-borrador.md`.**
   - Botón manual de refresco solo si el foco no cubre un flujo real.
   - Revisar `GroupSelector` al borrar el último grupo.
   - Reparación de `SavingsHistory` al restaurar respaldos previos.

## Correcciones

| ID | Prioridad | Resultado esperado |
| --- | --- | --- |
| FF-12 | P1 | Cero glass en la app; superficies sólidas y paridad con Penpot. |
| FF-18 | P1 | Error de pago con código traducido, nunca “No se pudo completar”. |
| FF-19 | P1 | Compras y pagos separados; saldo reconciliado con dos pagadores. |
| FF-01 | P1 | Selectores sin “Select an option” en español. |
| FF-02 | P1 | Modales con títulos traducidos, sin “Crear item”. |
| FF-03 | P1 | Fechas formateadas con el idioma de la app. |
| FF-04 | P1 | Unidades inválidas no muestran claves crudas. |
| FF-17 | P3 | Plurales correctos en listas de compras. |
| FF-13 | P3 | Acciones de Personas alineadas en una o dos filas. |
| FF-05/06 | P2 | Respaldo guardable y reinicio tras importar. |
| FF-07/08/09/10/11 | P2/P3 | Ajustes de títulos, fechas, chips, etiquetas y seed. |
| FF-14/15/16 | P2 | Resumen de crédito, límite cero y `kind` desconocido. |

## Orden

1. **Hito 0 — Error de Personas:** FF-18 ya corregido; agregar prueba y validar
   con un pago real en el emulador.
2. **Hito 1 — Glass fuera:** sistema visual, SectionCard, Registros, galería,
   pruebas y documentación.
3. **Hito 2 — i18n y formatos:** FF-01, FF-02, FF-03, FF-04 y FF-17.
4. **Hito 3 — Respaldos:** FF-05, FF-06 y reparación de ahorros al importar.
5. **Hito 4 — Pulido:** FF-07 a FF-11 y FF-13 a FF-16.
6. **Hito 5 — Cierre:** APK, capturas claro/oscuro, ayuda, Penpot y fase.

## Datos

- No se agregan campos ni tablas.
- Si FF-04 o FF-16 requieren normalizar datos, se hace con migración y prueba
  `test:db`; nunca con valores inventados en la UI.
- Los importes siguen en centavos y las fechas en Unix ms.

## Diseño

- El espejo de Penpot ya usa superficies sólidas; no se crean tableros nuevos.
- Cada pantalla tocada actualiza `board-inventory.md` si cambia su estructura.
- La paridad se valida con `parity-checklist.md` y capturas en `Bright`/`Dark`.

## Pruebas

- Unitarias: `mapDatabaseError` con causa anidada, plurales, fechas, unidades y
  `Surface` sin glass.
- `test:db` para cualquier migración de normalización.
- Manual: pago de Personas, respaldo/importación, Registros, Compras, Créditos y
  Ahorros en claro y oscuro.
- `npm run typecheck`, `npm test`, `npm run test:db`, `npm run lint`,
  `npm run docs:audit` y APK local instalado.

## Criterios

1. `rg "variant='glass'|shadows\\.glass"` no encuentra usos en `app/` ni `src/`.
2. Un fallo de pago muestra `dbErrors.<code>` y el detalle en `__DEV__`.
3. No quedan “Select an option”, “Crear item” ni fechas con locale incorrecto.
4. Respaldos se pueden guardar y la app ofrece reiniciar tras importar.
5. Los FF P1 y P2 están resueltos o diferidos con justificación escrita.
6. `docs:audit` en verde y la ayuda actualizada si cambió un flujo visible.

## Riesgos

- **Regresión visual:** el glass está en `SectionCard`; cambiar el default afecta
  muchas pantallas. Revisar Inicio, Registros, Resúmenes y Ajustes primero.
- **Tokens:** retirar `glass` puede romper pruebas o galería; hacerlo en un solo
  cambio con `rg` y typecheck.
- **Fechas:** usar `useLanguage` y `Intl`, no el locale del sistema.
- **Respaldo:** no confiar en migraciones ya ejecutadas; reparar al importar.
- **Alcance:** si un hallazgo exige un campo nuevo, abrir decisión y fase aparte.

## No objetivos

- Nuevas funciones, módulos o cambios de navegación.
- Rediseñar la identidad visual más allá de eliminar glass y unificar superficies.
- Cambiar la lógica de negocio de presupuestos, créditos o compras.
