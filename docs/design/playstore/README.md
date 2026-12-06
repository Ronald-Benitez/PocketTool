# Play Store — capturas y banner

**Cuándo leer:** antes de subir o cambiar las imágenes de la ficha de Google
Play, o al auditar los assets de marketing.
**Resumen:** 8 capturas y 1 banner por idioma (inglés y español), en modo claro,
con datos de demostración inventados y el mensaje de privacidad como eje.
**Secciones:** Archivos · Especificaciones · Mensaje · Textos · Datos · Penpot.

## Archivos

Paquete listo para subir: [`play-store/`](../../../play-store/) con
descripciones, capturas, banner y video.

- `en/01-home.png` … `en/08-privacy.png`
- `en/banner-1024x500.png`
- `es/01-inicio.png` … `es/08-privacidad.png`
- `es/banner-1024x500.png`

Cada captura es PNG de **1080×1920** (9:16). El banner es PNG de **1024×500**,
el tamaño exacto de la gráfica destacada de Google Play.

## Especificaciones

| Asset | Tamaño | Uso |
| --- | --- | --- |
| Capturas de teléfono | 1080×1920 | Hasta 8 por idioma en la ficha |
| Gráfica destacada | 1024×500 | Banner de la ficha |

- Fondo `#F7FBFB`, tarjetas y superficies sólidas; sin glass.
- Tipografía Roboto; iconos Material Symbols Outlined.
- Titular 76 px, subtítulo 33 px, etiqueta 24 px.
- Teléfono con marco blanco, borde `#DCE9EA`, radio 64 y sombra suave.
- El pie del teléfono queda recortado por el borde inferior de la tarjeta.

## Mensaje

El eje de la ficha es la privacidad:

- Todas las capturas llevan la etiqueta `POCKETTOOL · 100% PRIVATE` o
  `POCKETTOOL · 100% PRIVADO`.
- La captura 8 está dedicada a privacidad: los datos se quedan en el teléfono,
  no hay cuenta, no hay nube y no se comparte nada con nadie.
- Los banners usan “Your money. Nobody else's.” y “Tu dinero. Solo tuyo.”, con
  el subtítulo “100% local. Your data never leaves your phone.” / “100% local.
  Tus datos nunca salen de tu teléfono.”

## Textos

| # | English | Español |
| --- | --- | --- |
| 1 | All your money, in one place. | Todo tu dinero, en un solo lugar. |
| 2 | Every expense, tracked. | Cada gasto, registrado. |
| 3 | See where your money goes. | Mira a dónde va tu dinero. |
| 4 | Grow your savings. | Haz crecer tus ahorros. |
| 5 | Budgets that keep you on track. | Presupuestos que sí funcionan. |
| 6 | Know your credit at all times. | Conoce tu crédito siempre. |
| 7 | Your car, covered. | Tu carro, bajo control. |
| 8 | Your data stays yours. | Tus datos son tuyos. |

Los datos de las pantallas son de demostración: grupo `Demo`, entidades genéricas
(`Everyday card` / `Tarjeta diaria`, `Emergency fund` / `Fondo de emergencia`) y
montos inventados. **No se usó el backup real del emulador.** Si se regeneran las
capturas, vuelve a comprobar que no aparezcan nombres, bancos, comercios, placas,
kilometrajes ni montos reales.

## TikTok en español

- Video para TikTok:
  [`tiktok/es/pockettool-tiktok-es.mp4`](tiktok/es/pockettool-tiktok-es.mp4)
- Vista previa WebM/VP9:
  [`tiktok/es/pockettool-tiktok-es-vp9.webm`](tiktok/es/pockettool-tiktok-es-vp9.webm)
- Portadas: [`tiktok/es/cover-hook.png`](tiktok/es/cover-hook.png) y
  [`tiktok/es/cover-cta.png`](tiktok/es/cover-cta.png)
- Texto para la publicación: [`tiktok/es/caption.txt`](tiktok/es/caption.txt)
- Música y licencia: [`tiktok/es/music.txt`](tiktok/es/music.txt)
- Proyecto editable en FableCut: `PocketTool · TikTok ES`.

Especificaciones: 1080×1920 (9:16), 30 fps, H.264 Main 4.2 yuv420p + AAC-LC,
32,1 s, 4,5 MB, −16,1 LUFS y −2,1 dBTP. La vista previa es VP9/Opus en WebM,
pensada para VLC.
Zona segura usada: 240 px arriba, 660 px abajo, 120 px a los lados y 300 px
a la derecha por debajo de y=840 (plantilla In-Feed de TikTok). Todo el texto
queda dentro; el teléfono se desplaza a la izquierda para no quedar bajo la
columna de botones.

Música: pista de Pixabay bajo la **Pixabay Content License** (uso comercial,
sin atribución obligatoria). No es NCS: las pistas de NCS sí exigen crédito.

Estructura: gancho (0–3,6 s), Inicio, Registros, Resumen, Ahorros,
Presupuestos, Créditos, Vehículo, privacidad y CTA. La música se ajustó a
117,5 BPM para mantener los cortes.

## TikTok en inglés

- Video para TikTok:
  [`tiktok/en/pockettool-tiktok-en.mp4`](tiktok/en/pockettool-tiktok-en.mp4)
- Vista previa WebM/VP9:
  [`tiktok/en/pockettool-tiktok-en-vp9.webm`](tiktok/en/pockettool-tiktok-en-vp9.webm)
- Portadas: [`tiktok/en/cover-hook.png`](tiktok/en/cover-hook.png) y
  [`tiktok/en/cover-cta.png`](tiktok/en/cover-cta.png)
- Texto para la publicación: [`tiktok/en/caption.txt`](tiktok/en/caption.txt)
- Música y licencia: [`tiktok/en/music.txt`](tiktok/en/music.txt)
- Proyecto editable en FableCut: `PocketTool · TikTok EN`.

Especificaciones: 1080×1920 (9:16), 30 fps, H.264 Main 4.2 yuv420p + AAC-LC,
32,1 s, 4,4 MB, −16,1 LUFS y −2,1 dBTP. La vista previa es VP9/Opus en WebM.
Estructura: hook, Home, Records, Summary, Savings, Budgets, Credits, Vehicle,
privacy y CTA.

Fuentes consultadas (noviembre–diciembre 2026): especificaciones de In-Feed de
TikTok Ads y sus plantillas de zona segura; requisitos de subida de TikTok
Studio (MP4, 1080p, 23–60 fps, hasta 60 min); y mediciones independientes de
las plantillas de zona segura (240 px arriba, 660 px abajo, 120 px a los lados
y 300 px a la derecha desde y=840).

### Reproducción en VLC

El H.264 no se podía ver en VLC por el sistema, no por el archivo: Fedora trae
`noopenh264` (un stub sin decodificador real) y VLC intenta usarlo. Solución:

```bash
sudo dnf install openh264
```

Si VLC sigue fallando, desactiva la representación directa:

```bash
vlc --no-avcodec-dr pockettool-tiktok-es.mp4
```

o en VLC: **Herramientas → Preferencias → Entrada/Codecs → Decodificación por
hardware: Desactivar**. La vista previa VP9/WebM sí se reproduce con el VLC
actual. H.265 no se usa para TikTok: VLC en este equipo no tiene decodificador
HEVC y el formato tampoco es el recomendado por la plataforma.

## Penpot

- Página `Play Store` dentro del archivo `Pockettool`; solo modo claro.
- Tableros `PS · EN · NN · Nombre` y `PS · ES · NN · Nombre`.
- Banners `PS · EN · Banner 1024x500` y `PS · ES · Banner 1024x500`.
- La página no forma parte de los flows de producto de `Bright`/`Dark`; es un
  anexo de marketing.
