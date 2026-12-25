# Penpot — Procedimiento de mantenimiento

> **Archivo histórico (Penpot retirado).** No uses este documento para diseño o paridad vigente; consulta [`AGENTS.md`](AGENTS.md) y [`design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md).

**Cuándo leer:** al crear o corregir tableros, conectar interacciones, comparar
con la app o retomar un bloque de diseño.
**Resumen:** flujo operativo para construir un bloque code-to-design, mantener
tokens/componentes, conectar flows y verificar paridad sin romper `Bright` ni
`Dark`.
**Secciones:** Entorno · Preparar · Construir · Interacciones · Comparar ·
Cerrar bloque · API · Comandos · Riesgos.

## Entorno

- Docker con Penpot 2.18 en `http://localhost:9001`; contenedor `penpot-mcp`.
- Abrir el archivo `Pockettool` y el plugin MCP en el navegador. Si el MCP
  responde `penpot`/`penpotUtils` como `undefined`, el plugin no está conectado.
- Android Studio con AVD `Medium_Phone_API_37.0`; `adb devices` debe mostrar
  `emulator-5554`.
- **Dispositivo primero:** ejecuta `adb devices` antes de decidir el emulador.
  Si hay un teléfono físico conectado, úsalo; el emulador es el último recurso.
- **ABI:** el teléfono suele ser `arm64-v8a`; el emulador `x86_64`. Compila e
  instala el APK que coincida (`--abi arm64-v8a` o `--abi x86_64`).
- APK local:
  `JAVA_HOME=/opt/android-studio/jbr npm run apk-local -- --no-prebuild`.
- Capturas fuera del repo: `/tmp/opencode/shots` o `/tmp/opencode`.

## Preparar

1. Identifica el bloque en [`overview.md`](overview.md) y
   [`board-inventory.md`](board-inventory.md).
2. Abre la sección en la app con datos representativos. Si falta un estado,
   créalo por UI o respaldo.
3. Captura claro y oscuro con `adb exec-out screencap -p`.
4. Lee la pantalla, tabs, botones, modales, estados vacíos y textos reales.
5. Revisa `src/ui` para reutilizar componentes y tokens.
6. Si el bloque no existe, añade su plan en `docs/plans/fase-XX-...` y actualiza
   `docs/phases.md` solo al iniciar/cerrar la fase.

## Construir

- Usa las páginas `Bright` y `Dark`; no crees archivos ni páginas por bloque.
- Nombra `NN · Sección`, `NNb · Tab`, `NNc · Modal`, `NNd · Estado`.
- Coloca los tableros en una cuadrícula libre; evita solapamientos nuevos.
- Un tab = tablero completo; un modal = overlay con el tamaño real.
- Reutiliza tokens para color, escala y tipografía. Si añades un color, actualiza
  los cuatro registros que exige `src/ui/AGENTS.md` antes de usarlo.
- Texto: Roboto. Iconos: `Material Symbols Outlined` con el nombre como carácter.
- Datos: solo columnas existentes; no inventes campos para que “quepa”.
- Cabecera estándar: menú, título y pill de grupo global. No añadas selectores
  locales de grupo.
- Para bloques nuevos, parte de un tablero similar ya existente o de los
  helpers de `storage` de la sesión MCP; no dupliques estilos a mano.

## Interacciones

- **Drawer:** cada fila navega a su sección; el overlay cierra a Inicio.
- **Tabs:** cada icono/label navega a su tablero.
- **Modales:** `open-overlay` con fondo, superficie sólida y borde; cierre con
  `close-overlay`.
- **Formularios:** abrir desde el botón, cerrar/cancelar/confirmar según la app.
- **Swipe:** se representa con un tablero de estados; Penpot no reproduce el
  gesto.
- **Flows:** uno por página, desde `12 · Inicio`. Al añadir una sección, enlaza
  su fila del drawer y los “Ver todo” existentes.
- Antes de cerrar un bloque, recorre el flow en modo visualización y registra
  cualquier enlace muerto.

## Comparar

- Exporta PNG de cada tablero tocado y contrástalo con la captura.
- Revisa jerarquía, espaciado, tamaños de texto, colores y truncamientos.
- Comprueba que `Bright` y `Dark` tengan la misma estructura y textos.
- En móvil, revisa que la pill de grupo no tape títulos largos; si pasa, acorta
  el título del tablero y anota la diferencia.
- Si un dato de la app no aparece, decide si es dato faltante o campo
  inexistente. Lo segundo no se dibuja.

## Cerrar bloque

1. Actualiza `docs/design/board-inventory.md` con tableros y estado.
2. Pasa [`parity-checklist.md`](parity-checklist.md).
3. Actualiza el plan de la fase vigente y su continuación (bloques, tableros,
   interacciones, pendientes).
4. Actualiza ayuda si cambió un texto o flujo visible.
5. Registra hallazgos en la sección Hallazgos del plan de la fase vigente.
6. Ejecuta `npm run docs:audit` y exporta los PNG finales.
7. Solo entonces marca el bloque como construido.

## API de Penpot

- **El código de Penpot siempre viaja dentro de la herramienta MCP.** En el
  runtime de Code Mode se llama
  `tools.penpot.execute_code({ code: "…" })`; nunca escribas `penpot` o
  `penpotUtils` sueltos en `execute`, porque ese runtime no los inyecta.
- Síntoma de esa confusión: `Unknown identifier 'penpotUtils'` o
  `typeof penpot === 'undefined'` **no** significan que el plugin esté caído.
  Confirma primero la ruta de la herramienta y solo después revisa el plugin.
- Un plugin desconectado falla al enviar la tarea o no responde; si
  `execute_code` devuelve datos, la conexión está bien y el error es del código.
- No reinicies contenedores por un `undefined` en Code Mode: reiniciar MCP y
  frontend obliga a recargar la pestaña y reabrir el plugin, y pierde la sesión.
- `penpotUtils.getPages()`, `getPageByName()`, `getPageById()`;
  `penpot.openPage(page)` cambia la página de forma asíncrona.
- `removeInteraction` solo funciona sobre la página activa; `addInteraction`
  funciona en segundo plano. Abre la página y verifica en una llamada aparte.
- `clone()` crea en la página actual. Al clonar textos/botones, las
  interacciones heredadas se copian: límpialas antes de conectar las nuevas.
- `createText` + `fontFamily` + `fontSize` + `growType='fixed'` + `resize`.
- Para iconos usa `Material Symbols Outlined` y el nombre del icono.
- `createBoard`, `createRectangle`, `createText` y `resize` son suficientes para
  tableros de bloque.
- Después de añadir interacciones, revisa `page.flows`: Penpot puede crear flows
  automáticos; deja solo `PocketTool · Bright`/`Dark`.
- `export_shape` sirve para PNG/SVG; si falla, vuelve a abrir la página/plugin.

## Comandos

```bash
npm run design:env -- --check
npm run design:env
docker ps
curl -s -o /dev/null -w '%{http_code}' http://localhost:9001
adb devices
adb exec-out screencap -p > /tmp/opencode/app.png
JAVA_HOME=/opt/android-studio/jbr npm run apk-local -- --no-prebuild
npm run docs:audit
```

## Riesgos

- **Plugin desconectado:** `penpot` undefined; reabrir el plugin.
- **API fuera del plugin:** escribir `penpot`/`penpotUtils` en el runtime de
  Code Mode devuelve `undefined`/`Unknown identifier`. El código va siempre en
  `tools.penpot.execute_code`; ver “API de Penpot” y no reinicies contenedores.
- **Página no activa:** clonar/borrar falla; abrir y esperar.
- **Interacciones heredadas:** duplicados o destinos viejos; limpiar y revalidar.
- **Flows automáticos:** Penpot crea varios al conectar; limpiar al final.
- **RAM:** emulador + Penpot; exportar por lotes.
- **Deriva:** si el diseño inventa campos, se rechaza; el plan debe abrir una
  fase de datos.
- **Sin respaldo:** si no hay `.penpot` reciente, no cierres la fase; ver
  [`penpot-backup.md`](penpot-backup.md).
