---
description: Genera capturas y banner de Google Play con la app real y Pillow
agent: general
---

Genera o actualiza las imágenes de Google Play para: `$ARGUMENTS`

Por defecto, inglés y español; solo modo claro.

1. Lee `docs/design/playstore/README.md` y `docs/design/AGENTS.md`; usa textos,
   medidas y colores aprobados. No requiere Penpot.
2. Captura la app real en el **teléfono físico** conectado con
   `pocketdeploy shot --serial <serial>` o `boardlab app-shot --serial <serial>`
   (claro y oscuro). Usa datos inventados; si solo hay emulador, úsalo como
   fallback e importa un backup ficticio.
3. Compón con Pillow 8 capturas 1080×1920 + 1 banner 1024×500 por idioma con
   marco de teléfono, textos y fondos del diseño aprobado; la privacidad va en
   todas las capturas y en la octava (“Tus datos son tuyos”).
4. Valida 1080×1920 y 1024×500 con Pillow; guarda en
   `docs/design/playstore/{en,es}` y `play-store/images`, y añade el icono
   512×512.
5. Recorta el alfa del marco del teléfono y verifica legibilidad/contraste.
6. Actualiza `docs/design/playstore/README.md` si cambian textos o assets y
   ejecuta `npm run docs:audit`. No edites `design/boardlab/` salvo que el
   cambio visual lo requiera.
7. Si una captura se reutiliza en video o redes, revisa la sección
   **Moderación** de `docs/design/tiktok-video.md`: en español evita “crédito”,
   “préstamo”, “límite” y “disponible” en titulares y no muestres
   VISA/Mastercard. Crea una copia editada solo para el video
   (`phone-creditos-tarjetas.png`); la captura de Play Store no se toca.

Si usas el emulador como fallback, termina con
`adb shell pm clear com.empanada.PoketTool`.
