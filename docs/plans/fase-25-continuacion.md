# Fase 25 — Continuación

**Cuándo leer:** al retomar el diseño en Penpot después de una pausa.
**Resumen:** estado exacto, pendientes y pasos para continuar la Fase 25 sin
repetir trabajo.
**Secciones:** Estado · Penpot · Bloques restantes · Interacciones · Entorno ·
Datos · Hallazgos · Reanudar.

## Estado

- **8 de 14 bloques** construidos en las páginas `Bright` y `Dark`.
- **55 tableros por página** (110 en total).
- **Limitación conocida:** las interacciones están asignadas a cada botón, pero
  no están conectadas a destinos ni flujos funcionales; al probar en modo
  visualización no se ejecuta ninguna acción.
- Plan vigente: [`fase-25-diseno-penpot-plan.md`](fase-25-diseno-penpot-plan.md).
- Hallazgos de la app: [`future-fixes.md`](future-fixes.md) (FF-01 a FF-16).
- La app no se modificó; solo se cargaron datos de ejemplo mediante un respaldo.

## Penpot

- Archivo `Pockettool`, páginas `Bright` y `Dark`.
- Sets de tokens: `Color · Bright` (63), `Color · Dark` (63), `Scale` (17) y
  `Typography` (11). Temas `Bright` y `Dark`; ambos incluyen escala y tipografía.
- Bloques terminados:
  - 01–11: fundamentos, kit, drawer.
  - 12–12j: Inicio y sus estados/modales.
  - 13–13l: Registros, catálogos, filtros, swipe y formularios.
  - 14–14h: Compromisos, resúmenes, fijo y financiamiento.
  - 15–15d: Personas, formulario, eliminación y estado de cuenta.
  - 16–16d: Resumen y sus 3 desgloses.
  - 17: Créditos.
  - 18–18c: Ahorros, movimiento y formulario.

## Bloques restantes

| # | Bloque | Alcance |
| --- | --- | --- |
| 9 | Compras | Lista abierta, artículos, totales, cierre y nueva lista |
| 10 | Presupuestos | Plan, líneas, plantillas y editor |
| 11 | Vehículo | Vehículo, combustible, mantenimiento y recordatorios |
| 12 | Cierre | Cierre del periodo, líneas y cobertura |
| 13 | Ayuda | Centro de ayuda, temas y búsqueda |
| 14 | Ajustes | Experiencia, idioma, respaldo, ahorros, vehículo y color |

Cada bloque debe añadirse a `Bright` y `Dark`, con sus tabs, botones y modales
internos, y registrar hallazgos en `future-fixes.md`.

## Interacciones pendientes

- **Conectar y probar todas las interacciones:** hoy están asignadas a los
  botones, pero no están enlazadas a destinos funcionales; en modo visualización
  ninguna acción se ejecuta.
- Conectar cada fila del drawer con su tablero de sección.
- Conectar los “Ver todo” de Inicio con su sección.
- Conectar acciones de secciones ya diseñadas que apuntan a bloques futuros
  (por ejemplo, “Editar plan” de Resumen → Presupuestos).
- Crear los flows `PocketTool · Bright` y `PocketTool · Dark` desde Inicio
  cuando existan las 14 secciones.
- Revisar que las tabs de cada sección naveguen dentro de su propia página.

## Entorno

- Linux, Docker con Penpot 2.18 en `http://localhost:9001` y MCP de Penpot.
- Android Studio con el AVD `Medium_Phone_API_37.0`.
- APK instalado: `com.empanada.PoketTool` versión `4.0.7`.
- Capturas de referencia en `/tmp/opencode/shots` (fuera del repositorio).
- Si el navegador suspende Penpot, enfocar la pestaña y reintentar el MCP.

## Datos

La app tiene un dataset de ejemplo cargado por importación:

- Grupo `Default Group` (noviembre 2026) y 7 registros.
- Compromisos: `Rent`, $1200, día 1.
- Financiamiento: `Laptop`, $1000 financiados, cuota $90.26, 15 %, 12 meses.
- Ahorros: `Viaje`, $500, meta $1500, movimientos inicial $400 y aporte $100.
- Personas: `Maria`, cena compartida del 50 % y pago parcial; saldo $30.
- Presupuesto: 4 líneas; planificado $1600, real $1700.
- Vehículo: `Mi carro` con 2 cargas de combustible.
- Compras: `Super semanal` con Leche, Pan y Café.
- Cierre: `Cierre de noviembre` en borrador.
- Créditos: Visa con consumo de $1450; MasterCard sin consumo.

El respaldo usado está en `/sdcard/Download/pockettool-sample.sql`. La app crea
un respaldo previo antes de cada importación en su caché.

## Hallazgos

- `future-fixes.md` contiene FF-01 a FF-16 (i18n, fechas, unidades, respaldo,
  financiamientos, registros, personas, créditos y ahorros).
- Regla vigente: todo hallazgo nuevo se registra allí antes de cerrar un bloque.
- Regla vigente: si faltan datos para ver una vista completa, se crean antes de
  diseñar.

## Reanudar

1. Abrir Docker/Penpot y el AVD; comprobar `docker ps` y `adb devices`.
2. Confirmar que el MCP de Penpot responde y que el archivo `Pockettool` está
   abierto en el plugin.
3. Leer el plan y este documento; revisar el estado de los Bloques 1–8.
4. Capturar el bloque 9 (Compras) en la app y crear datos si falta algún estado.
5. Diseñar en `Bright` y `Dark`, conectar interacciones y exportar para
   comparar contra la app.
6. Actualizar plan, `docs/phases.md`, este documento y `docs:audit` al cerrar
   cada bloque.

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
