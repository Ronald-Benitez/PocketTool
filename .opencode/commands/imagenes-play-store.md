---
description: Genera capturas y banner de Google Play en Penpot
agent: general
---

Genera o actualiza las imágenes de Google Play para: `$ARGUMENTS`

Por defecto, inglés y español; solo modo claro.

1. Lee `docs/design/playstore/README.md` y `docs/design/AGENTS.md`; si existe,
   `play-store/README.md`. Usa los textos, medidas y colores aprobados;
   no los reinventes.
2. Verifica Penpot/MCP con `npm run design:env -- --check`, abre el archivo
   `Pockettool` y el plugin. Si `penpotUtils` no existe, reabre el plugin.
3. Abre o crea la página `Play Store` y actívala con `await penpot.openPage`.
   Debe tener 8 capturas 1080×1920 + 1 banner 1024×500 por idioma, con datos
   inventados; nunca el backup real del emulador.
4. Usa Roboto con `penpot.fonts.all.find(f => f.name === 'Roboto')`, no
   `findByName` (devuelve Roboto Mono). La privacidad va en todas las capturas
   y en la octava (“Tus datos son tuyos”).
5. Sube imágenes al MCP en trozos de ~70.000 caracteres con
   `page.setPluginData('psimg-*')`; `storage` no persiste. Luego concatena,
   `uploadMediaData` y crea el rectángulo con `fillImage`.
6. Exporta con `shape.export({ type: 'png' })`; recorta el alfa del marco del
   teléfono y valida 1080×1920 / 1024×500 con Pillow.
7. Copia a `docs/design/playstore/{en,es}` y `play-store/images`; añade
   el icono 512×512. Actualiza `docs/design/board-inventory.md`,
   `docs/design/playstore/README.md` y ejecuta `npm run docs:audit`.
8. Si una captura se reutiliza en un video o en redes, revisa la sección
   **Moderación** de `docs/design/tiktok-video.md`: en español evita
   “crédito”, “préstamo”, “límite” y “disponible” en titulares, y no muestres
   VISA/Mastercard. Crea una copia editada solo para el video
   (`phone-creditos-tarjetas.png`); la captura de Play Store no se toca.

Si recapturas el emulador, importa un backup ficticio y termina con
`adb shell pm clear com.empanada.PoketTool`.
