---
description: Crea un video vertical de la app con FableCut y verifica su reproducción
agent: general
---

Crea el video para: `$ARGUMENTS`

Por defecto: español, TikTok 9:16. Lee `docs/design/tiktok-video.md` y sigue
sus estándares, zona segura, guion y pitfalls; no investigues de nuevo.

1. FableCut: `~/Documents/projects/FableCut/FableCut`, editor en el puerto
   7777 y MCP local `mcp-server.js`. Comprueba `fablecut_status`.
2. Crea un proyecto 1080×1920@30 y usa los PNG de
   `docs/design/playstore/en|es`. Datos inventados, nunca el backup real.
3. Pistas: V1 fondos, V2 teléfonos/iconos, V3 textos, A1 música. Texto seguro:
   240 px arriba, 660 abajo, 120 lados y 300 derecha bajo `y=840`; teléfono a
   la izquierda.
4. Guion: gancho, Inicio, Registros, Resumen, Ahorros, Presupuestos, Créditos,
   Vehículo, privacidad y CTA. Cortes al ritmo de la música.
5. Música: Pixabay si no quieres crédito; NCS exige crédito. Ajusta tempo y
   busca −16 LUFS / ≤ −2 dBTP.
6. Exporta con el perfil `tiktok-compat` (H.264 Main 4.2, yuv420p, AAC). No
   uses `hq` (4:2:2 10-bit) ni H.265.
7. Verifica con `ffprobe`, `ffmpeg -v error -i file -f null -`, `ebur128` y VLC
   (`--no-avcodec-dr`; en Fedora instala `openh264`). Genera un WebM VP9 de
   vista previa.
8. Copia a `docs/design/playstore/tiktok/<idioma>/` y `play-store/video/`
   con portadas, caption y music.txt. Actualiza el README y ejecuta
   `npm run docs:audit`.

Si FableCut no exporta, arranca `server.js` con
`PATH="$HOME/.local/bin:$PATH"` para usar el ffmpeg con libx264.
