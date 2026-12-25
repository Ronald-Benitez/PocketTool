# Diseño en Penpot — Contrato y estado

> **Archivo histórico (Penpot retirado).** No uses este documento para diseño o paridad vigente; consulta [`AGENTS.md`](AGENTS.md) y [`design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md).

**Cuándo leer:** al mantener el espejo de Penpot, preparar un bloque nuevo,
auditar paridad o explicar cómo se relacionan app, diseño y fases.
**Resumen:** Penpot replica la app en dos páginas (`Bright` y `Dark`), bloque a
bloque, con tokens, componentes, overlays e interacciones. El código es la
fuente de verdad; el diseño aprobado guía al builder.
**Secciones:** Contrato · Archivo · Tokens · Estructura · Convenciones ·
Hotfixes · Componentes · Flujo · Deuda · Enlaces.

## Contrato

- **Fuente de verdad:** `app/` y `src/`; el diseño no crea campos ni reglas.
- **Doble página:** `Bright` y `Dark` contienen los mismos tableros.
- **Code-to-design:** primero se recorre la app, se lee el código y se captura;
  después se dibuja.
- **Design-to-code:** el builder implementa el diseño aprobado y demuestra
  paridad con capturas/exportes y pruebas.
- **Un bloque = una sección del drawer**, con sus tabs, botones y modales.
- **Sin glass:** la app y el espejo usan superficies sólidas; `Surface` solo
  ofrece `flat`, `outlined`, `muted` y `raised`.

## Archivo

- Archivo Penpot: `Pockettool`, id `36bdccea-6225-81d0-8009-05a5cba3683d`.
- Páginas:
  - `Bright`: id `36bdccea-6225-81d0-8009-05a5cba3683e`.
  - `Dark`: id `2b439be4-e05a-8049-8009-05c16e17fda6`.
  - `Propuestas`: id `fa27d0e4-6526-803e-8009-099f4da1564d`; propuestas
    puntuales y comparaciones antes/después.
  - `Play Store`: assets de marketing en modo claro (8 capturas y 1 banner por
    idioma, EN/ES) con datos inventados; ver
    [`playstore/README.md`](playstore/README.md).
- MCP: contenedor `penpot-mcp`, plugin abierto sobre el archivo; si la sesión se
  pierde, reabrir el plugin en el navegador.
- Entorno: Docker + Penpot 2.18, Android Studio/AVD, Node 22. APK local con
  `JAVA_HOME=/opt/android-studio/jbr`.
- Respaldo: snapshot `.penpot` en `docs/design/penpot/`; exportar, restaurar y
  validar según [`penpot-backup.md`](penpot-backup.md). `npm run design:env`
  comprueba y levanta el entorno.

## Tokens

- Sets: `Color · Bright` (63), `Color · Dark` (63), `Scale` (17) y
  `Typography` (11).
- Temas: `Bright` y `Dark`; ambos incluyen escala y tipografía.
- Colores semánticos principales: `background`, `surface`, `surfaceMuted`,
  `text`, `textMuted`, `border`, `primary`, `onPrimary`, `danger`, `success`,
  `warning`, `info`, `chipBg`, `inputBackground`.
- Tipografía: Roboto para texto y `Material Symbols Outlined` para iconos; el
  carácter del icono es el nombre (`folder`, `photo_camera`, `expand_more`).
- Radios: tarjetas 16–20, campos 10–12, pills 20, botones 12.

## Estructura

| Bloque | Sección | Tableros |
| --- | --- | --- |
| 1 | Fundamentos y kit | 01–11, drawer y overlays del kit |
| 2 | Inicio | 12–12j |
| 3 | Registros | 13–13l |
| 4 | Compromisos | 14–14j |
| 5 | Personas | 15–15e |
| 6 | Resumen | 16–16g |
| 7 | Créditos | 17 |
| 8 | Ahorros | 18–18c |
| 9 | Compras | 19–19k |
| 10 | Presupuestos | 20–20f |
| 11 | Vehículo | 21–21h |
| 12 | Cierre | 22–22f |
| 13 | Ayuda | 23–23h |
| 14 | Ajustes | 24–24d |
| 15 | Bolsas | 25–25k |
| 16 | Datos e IA | 26–26o |
| 17 | Widgets | 27–27c, 27e–27j |
| 18 | Recordatorios | 28–28r |

- Estado actual: **18/18 bloques**, **162 tableros por página**, **1412
  interacciones por página**.
- Cada página conserva un flujo: `PocketTool · Bright` y `PocketTool · Dark`,
  desde `12 · Inicio`.
- `Propuestas` contiene P01–P07 de los fixes de grupo global, registros,
  compras y ahorros.
- `Play Store` es un anexo de marketing: 16 capturas 1080×1920 y 2 banners
  1024×500, solo modo claro y sin flows de producto.

## Convenciones

- **Tableros:** `NN · Sección` para la pantalla principal; `NNb`, `NNc`… para
  tabs y estados; `NNm · Modal` para overlays.
- **Cabecera:** menú, título y pill de grupo global. No hay selector de grupo
  dentro del contenido.
- **Tabs:** barra inferior con icono y etiqueta corta; el tab activo usa
  `primary`.
- **Botones:** primario sólido; secundario outline; enlaces en `primary`.
- **Tarjetas:** `surface` + borde `border` + radio 16–20; nunca glass.
- **Estados:** vacío, carga, error y sin grupo solo cuando existan de forma
  estable en la app.
- **Datos:** ejemplos breves y realistas; no inventar cuentas, bancos ni campos.

## Hotfixes reflejados

- **Grupo global:** pill en la cabecera de todos los tableros; se retiraron los
  selectores locales de Inicio, Registros, Resumen, Presupuestos y Cierre.
- **Registros:** el alta usa el grupo activo; la edición muestra el campo
  `Grupo` y permite mover sin cambiar fecha/monto.
- **Compras:** sin selector local; `19d` muestra `Grupo activo` de solo lectura.
- **Ahorros:** el movimiento `initial` abre la serie y el gráfico.
- **Liquidaciones:** usan el grupo activo, sin selector propio.
- **Datos e IA:** fila propia en el drawer antes de Ajustes, switch en
  Experiencia y bloque `26`–`26o`. Exportar/Importar/Agente respetan los flags
  de módulo; el multi-selector de grupos es un campo, no un contexto de
  pantalla.
- **Alcance:** `26` resume grupos/entidades y `26o` filtra por año y por
  ahorros, personas, compras, fijos, financiamientos, vehículos y bolsas.
- **Drawer:** `Bolsas` enlaza `25 · Bolsas` en ambas páginas.
- **Ajustes:** pill `Diciembre 2026`; `24` alineado con `Bright` también en
  `Dark` para evitar el solape con `25`.
- **Ayuda:** `23b` comparte el tema como Markdown (`23e`); el hub enlaza `23f`
  con el flujo de ejemplo y `23g` con la ayuda completa/por bloques (`23h`).
- **Widgets:** `27`–`27c` y `27e`–`27g` muestran las tres familias y sus estados;
  `27g` centraliza estado, privacidad, pasos y ayuda. `24 · Ajustes` enlaza `27g`.
- **Recordatorios:** bloque `28`–`28r` con lista, filtros, vacío, vencidos, alta y
  edición manual, confirmación, Notificaciones (permiso, maestro, fuentes, hora y
  montos), avisos y las fuentes/avisos de tarjeta (`28h`, `28q`, `28r`). `24 ·
  Ajustes` gana la fila `Recordatorios` y el drawer su entrada; el widget vive en
  `27h`/`27i` y `27g` suma su tarjeta.
- **Fase 32:** `16e`–`16g` agregan Evolución con rango 6/12; `14i`/`14j` el pago
  de financiamiento y su error; `20f` el error de plantilla; `27j` el chip de
  recarga; `28q`/`28r` los avisos de tarjeta.

## Componentes

| App | Penpot |
| --- | --- |
| Botones, icon buttons, links | `05 · Acciones` y usos por bloque |
| Campos, selects, fechas, dinero | `06–07 · Formularios` |
| Badges, listas, tablas, resumen | `08 · Datos` y `10 · Listas` |
| Overlays, diálogos, tooltips | `09–10b` y overlays de cada bloque |
| Drawer, cabecera, tabs | `11 · Drawer` y cabeceras por sección |
| Gráficos | `16e` (Evolución), `18` (ahorros), `21b` (combustible) y tarjetas de resumen |

Si un componente cambia en `src/ui`, actualiza el kit y los usos afectados; si
solo cambia una pantalla, actualiza su bloque.

## Flujo de mantenimiento

- `/nueva-funcionalidad` orquesta planner, diseñador Penpot y builder con
  aprobaciones entre roles.
- `/paridad-diseno` audita una pantalla o bloque sin tocar la app.
- Skill `pockettool-design` contiene el procedimiento de diseño.

1. Lee `docs/design/AGENTS.md` y el bloque en `board-inventory.md`.
2. Captura la app en claro/oscuro y lee la pantalla/componentes.
3. Actualiza `Bright` y `Dark`; conecta o corrige interacciones.
4. Exporta PNG y compara contra la captura.
5. Actualiza inventario, checklist y ayuda si el texto visible cambió.
6. Registra defectos de app en la sección Hallazgos del plan de la fase vigente.
7. Ejecuta `docs:audit`; si es un bloque, actualiza el inventario y ese plan.

## Deuda conocida

- Todos los bloques están construidos; revisión de flows en curso. La pill de
  grupo abre `12c` y el cierre final usa `22f` de solo lectura.
- Prueba manual de todos los flows en modo visualización pendiente.
- La paridad se verifica por bloque; no hay captura automática app↔Penpot.
- El resultado de importación (toast, “Ver sección afectada” y “Restaurar
  respaldo previo”) no tiene tablero propio: `26i` vuelve a la tab Importar.
- El diseño de `Propuestas` no forma parte de los flows de producto.
- Fase 32/32.1: Evolución v2, mapa de valor, calendario, pago extra y widgets
  Mapa de valor/Calendario están en la app pero aún no en Penpot.

## Enlaces

- [`AGENTS.md`](AGENTS.md)
- [`board-inventory.md`](board-inventory.md)
- [`penpot-workflow.md`](penpot-workflow.md)
- [`parity-checklist.md`](parity-checklist.md)
- [`playstore/README.md`](playstore/README.md)
- [`tiktok-video.md`](tiktok-video.md)
- [`../legacy/fase-25-penpot.md`](../legacy/fase-25-penpot.md)
- [`../legacy/fase-25-penpot.md`](../legacy/fase-25-penpot.md)
- [`../legacy/fase-26-estetica.md`](../legacy/fase-26-estetica.md)
