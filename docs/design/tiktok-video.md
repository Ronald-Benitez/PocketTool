# Video vertical de la app

**Cuándo leer:** al crear o actualizar un video de presentación para TikTok,
Reels o Shorts, o al cambiar el export de FableCut.
**Resumen:** estándares de TikTok 2026, zona segura, guion, flujo FableCut,
música sin crédito, export H.264 compatible, verificación en VLC y entrega.
**Secciones:** Estándares · Zona segura · Guion · FableCut · Música · Export ·
Verificación · Entrega · Pitfalls.

## Estándares

- Lienzo **1080×1920** (9:16), **30 fps**.
- Master **MP4 H.264 Main 4.2, yuv420p 8-bit, AAC-LC 48 kHz estéreo**.
- Duración **28–34 s**; TikTok acepta hasta 60 min, pero un promo corto retiene.
- Loudness **−16 LUFS**, true peak **≤ −2 dBTP**.
- H.265 no se usa para TikTok: es menos compatible y VLC en Fedora no lo decodifica.
- No uses el perfil `hq` de FableCut (4:2:2 10-bit): no es compatible con VLC,
  móviles ni TikTok.

## Zona segura

Plantilla In-Feed de TikTok Ads, 1080×1920:

- 240 px arriba.
- 660 px abajo.
- 120 px a cada lado.
- 300 px a la derecha por debajo de `y=840`.

Todo texto importante va dentro de `x=120…780` debajo de `y=840`. El teléfono
se desplaza a la izquierda para no quedar bajo avatar, likes, comentarios y
compartir. El tercio inferior queda libre para usuario, caption y música.

## Guion

1. Gancho (3–4 s): “Deja de adivinar en qué se va tu dinero.”
2. Inicio / Home.
3. Registros / Records.
4. Resumen / Summary.
5. Ahorros / Savings.
6. Presupuestos / Budgets.
7. Tarjetas / Cards. En español, evita “crédito”, “límite”, “disponible” y
   “préstamo” en el titular: el clasificador puede leerlo como oferta de
   crédito. Usa “Tus tarjetas, bajo control”.
8. Vehículo / Vehicle.
9. Privacidad (3–4 s): “Tus datos son tuyos”, 100 % local, sin cuentas y sin
   nube. Evita los absolutos “sin rastreo” y “nada se comparte”.
10. CTA (3–4 s): “Disponible en Google Play” y “No es un préstamo”; no uses
    “Gratis” en el texto en pantalla.

Cada función dura 2,5–4 s. Los cortes deben caer en la rejilla de la música.
La privacidad es el mensaje principal: el usuario es dueño de sus datos.

## FableCut

- Ruta: `~/Documents/projects/FableCut/FableCut`
- MCP: `node .../mcp-server.js`; editor en `http://localhost:7777`.
- Crea un proyecto nuevo 1080×1920@30 y ábrelo.
- Importa los PNG de `docs/design/playstore/en` o `es`.
- Pistas: V1 fondos, V2 teléfonos/iconos, V3 textos, A1 música.
- Texto: `kind:"text"`, Roboto/Inter, peso 800–900, `word-pop` o `rise-mask`.
- Teléfono: escala 0.62, `x=-90`, `y=250`; entrada con escala 0.55→0.62.
- Transiciones `fade` 0.2–0.3 s; no tapes el texto.
- Privacidad: fondo teal, titular grande, 3 bullets con check, footer.
- CTA: icono, nombre, tagline y pill “Disponible en Google Play”.
- Añade marcadores en los cortes para editar después.

## Moderación

Un video idéntico puede pasar en inglés y caer en español: el clasificador y
el mercado son distintos. En español, finanzas + tarjetas + montos + “gratis”
se parecen demasiado a una oferta de préstamo. Antes de exportar:

- **Vocabulario prohibido en titulares:** “crédito”, “préstamo”, “límite”,
  “disponible”, “gana dinero”, “haz crecer tu dinero”.
- **Sin marcas de tarjetas** (VISA, Mastercard) ni nombres de bancos reales;
  usa “Banco Demo” y una tarjeta sin logo.
- **Sin “Gratis”** en pantalla ni en el caption; usa “Disponible en Google
  Play”.
- **Sin claims absolutos:** “sin rastreo”, “nada se comparte”, “100 %
  privado”. Basta “sin cuentas y sin nube”.
- **Añade el contexto:** “App de finanzas personales. No es un préstamo.”
- **Música distinta por idioma** (o al menos distinta de un corte eliminado):
  el audio idéntico facilita que lo lean como duplicado.
- **No subas el mismo montaje traducido**: cambia gancho, orden o música.
- Si eliminan un video, **apela antes de volver a subirlo**; resubir el mismo
  archivo puede leerse como evasión. La categoría exacta aparece en
  **Perfil → Configuración y privacidad → Soporte → Estado de la cuenta**.

## Música

- **Sin crédito:** Pixabay Content License. No es NCS: NCS exige crédito.
- **Openverse/Jamendo:** si la licencia es CC BY, acredita canción, artista y
  enlace en el caption y en `music.txt`. Evita CC BY-SA si no quieres compartir
  igual.
- **NCS:** se puede usar, pero hay que acreditar canción, artista y enlace.
- Usa una pista distinta por idioma para no reutilizar el audio de un video
  eliminado.
- Descarga con `fablecut_import_media` desde una URL directa.
- Ajusta el tempo si hace falta:

```bash
ffmpeg -i track.mp3 -filter:a "atempo=117.5/123" -c:a aac -b:a 256k track-1175.m4a
```

- Volumen objetivo: −16 LUFS, sin pasar de −2 dBTP.
- Fundido de entrada 1–1,5 s; salida 2–3 s.

## Export

Perfil `tiktok-compat` en `encoding-profiles.json`:

```json
"-c:v","libx264","-profile:v","main","-level:v","4.2",
"-preset","medium","-crf","20","-pix_fmt","yuv420p",
"-g","60","-keyint_min","30","-sc_threshold","0",
"-c:a","aac","-b:a","192k","-ar","48000","-ac","2",
"-movflags","+faststart","-shortest"
```

```text
fablecut_export { profile: "tiktok-compat", name: "pockettool-tiktok-es" }
```

El ffmpeg del sistema puede no tener `libx264`. En este equipo hay un binario
estático en `~/.local/bin/ffmpeg`. Si FableCut falla, arranca el servidor con:

```bash
cd ~/Documents/projects/FableCut/FableCut
PATH="$HOME/.local/bin:$PATH" nohup node server.js > /tmp/fablecut.log 2>&1 &
```

## Verificación

```bash
ffprobe -v error -show_entries stream=codec_name,profile,level,width,height,pix_fmt,r_frame_rate \
  -show_entries format=duration -of default=noprint_wrappers=1 file.mp4
ffmpeg -v error -i file.mp4 -f null -
ffmpeg -i file.mp4 -filter_complex ebur128=peak=true -f null -
```

Criterios: 1080×1920, 30 fps, H.264, AAC, ~32 s, −16 LUFS, TP ≥ −2 dBTP.

### VLC en Fedora

VLC puede fallar con H.264 por el stub `noopenh264`; no es el archivo:

```bash
sudo dnf install openh264
vlc --no-avcodec-dr file.mp4
```

H.265 no se usa para TikTok. Si VLC no tiene HEVC, no es un fallo del video.

### Vista previa universal

```bash
ffmpeg -i file.mp4 -c:v libvpx-vp9 -b:v 0 -crf 34 -row-mt 1 \
  -c:a libopus -b:a 128k preview.webm
```

El WebM VP9 sí se reproduce en el VLC actual.

## Entrega

Copia a:

- `docs/design/playstore/tiktok/<idioma>/`
- `play-store/video/`

Incluye MP4 H.264, preview VP9, portadas 1080×1920, `caption.txt` y
`music.txt` (track, autor, fuente, licencia y crédito). Si la licencia es
CC BY, el crédito va también en el caption. Actualiza
`docs/design/playstore/README.md` y ejecuta `npm run docs:audit`.

## Pitfalls

- `storage` del plugin Penpot no persiste; usa `page.setPluginData`.
- El MCP rechaza cuerpos de más de ~100 KB: sube base64 por trozos.
- `penpot.fonts.findByName('Roboto')` devuelve Roboto Mono; usa `fonts.all.find`.
- El export del marco incluye sombra/transparencia; recorta el alfa.
- FableCut `updateClip` fusiona `props` key-by-key; no reemplaza todo.
- Sin ffmpeg con `libx264`, FableCut falla al exportar.
- TikTok cubre arriba, abajo y la derecha; no pongas texto ahí.
- Datos siempre inventados; nunca el backup real del emulador.
- La misma pieza puede pasar en un idioma y caer en otro: revisa el guion con
  la lista de Moderación antes de exportar.
- No reutilices el audio de un video eliminado ni subas el mismo montaje
  traducido; cambia pista y estructura.
- Si editas una captura para el video, guarda una copia aparte
  (`phone-*.png` en FableCut); no toques la captura de Play Store.
