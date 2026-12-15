---
description: Crea un video vertical de la app con FableCut y verifica su reproducción
agent: general
---

Crea el video para: `$ARGUMENTS`

Por defecto: español, TikTok 9:16. Lee `docs/design/tiktok-video.md` (estándares,
zona segura, guion, Moderación y pitfalls) antes de empezar.

1. FableCut: `~/Documents/projects/FableCut/FableCut`, editor en 7777 y MCP
   `mcp-server.js`. Comprueba `fablecut_status`.
2. Proyecto 1080×1920@30 con PNG de `docs/design/playstore/en|es`; datos
   ficticios, nunca datos reales del usuario. V1 fondos, V2 teléfonos, V3 textos, A1
   música. Texto dentro de 120…780 bajo y=840; teléfono a la izquierda.
3. Moderación: en español evita “crédito”, “límite”, “disponible”, “préstamo”,
   “Gratis”, “sin rastreo” y “nada se comparte”; sin VISA/Mastercard. Usa
   “Tus tarjetas, bajo control” y “App de finanzas personales. No es un
   préstamo.” Si la captura de créditos los muestra, edita una copia solo para
   el video. Música distinta por idioma.
4. Guion: gancho, Inicio, Registros, Resumen, Ahorros, Presupuestos, Tarjetas,
   Vehículo, privacidad y CTA; cortes al ritmo.
5. Música: Pixabay sin crédito; CC BY/NCS con crédito en el caption. Ajusta
   tempo y busca −16 LUFS / ≤ −2 dBTP.
6. Exporta con `tiktok-compat` (H.264 Main 4.2, yuv420p, AAC); no uses `hq`
   ni H.265.
7. Verifica con `ffprobe`, `ffmpeg -v error -i file -f null -`, `ebur128` y VLC
   (`--no-avcodec-dr`); genera WebM VP9.
8. Copia a `docs/design/playstore/tiktok/<idioma>/` y `play-store/video/` con
   portadas, caption (crédito si aplica) y music.txt; actualiza el README y
   `npm run docs:audit`.
9. Si TikTok lo elimina: no resubas el mismo archivo; apela tras mirar Estado
   de la cuenta en Soporte.

Si FableCut no exporta, arranca `server.js` con
`PATH="$HOME/.local/bin:$PATH"`.
