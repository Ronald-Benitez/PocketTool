# Respaldo y restauración de Penpot

**Cuándo leer:** al cerrar una fase, mover Penpot de máquina o si hay que recrear
el entorno local.
**Resumen:** el diseño se preserva como un archivo `.penpot` versionado en el
repositorio; el entorno se levanta con `npm run design:env`.
**Secciones:** Artefacto · Exportar · Restaurar · Validar · Política · Entorno ·
Problemas.

## Artefacto

| Dato | Valor |
| --- | --- |
| Archivo | `docs/design/penpot/pockettool.penpot` |
| Tamaño | 38.1 MB |
| SHA-256 | `c87604c91a7b9b03cf18f57ac8c6d6346b1865bc4eb501cc0a8ce0aa4e65a414` |
| File ID | `36bdccea-6225-81d0-8009-05a5cba3683d` |
| Revisión | 358 |
| Penpot | 2.18.7 |
| Contenido | `Bright` (148 tableros), `Dark` (148), `Propuestas` (8), `Play Store` (56) |

El `.penpot` es un ZIP con JSON y assets. Es el único artefacto que se versiona:
conserva páginas, tableros, tokens, componentes, interacciones y flows.

No versionar:

- El volumen Docker de Postgres.
- PNG/SVG de todos los tableros.
- La base completa de Penpot con usuarios e historial.
- Archivos temporales de exportación.

## Exportar

1. Abrir `http://localhost:9001` y el archivo `Pockettool`.
2. Menú del archivo → **Export file** → formato binario `.penpot`.
3. Guardar como `docs/design/penpot/pockettool.penpot`, reemplazando el anterior.
4. Verificar el archivo (ver [Validar](#validar)) y actualizar la tabla anterior
   y `pockettool.penpot.sha256`.

No se exporta automáticamente en cada cambio: un snapshot por cierre de fase o
antes de un cambio grande. El archivo pesa ~19 MB porque incluye todos los
objetos; es normal. Solo se conserva el último en el árbol de trabajo.

### Exportación por API

Para automatizar hace falta una cookie `auth-token` de una sesión con acceso al
archivo. El comando es:

```text
POST /api/rpc/command/export-binfile
Accept: text/event-stream
Content-Type: application/json

{"file-id":"...","include-libraries":false,"embed-assets":false}
```

La respuesta es SSE y termina con `event: end` y la URL del archivo. No uses
tokens de acceso personales: el pipeline de exportación lee la cookie de sesión.

## Restaurar

1. Ejecutar `npm run design:env` para comprobar Docker, Penpot, MCP, emulador y
   APK.
2. En Penpot, crear un proyecto nuevo e **Import files** con el `.penpot`.
3. Abrir el archivo importado y comprobar:
   - páginas `Bright`, `Dark`, `Propuestas` y `Play Store`;
   - 130 tableros por página principal y 1247 interacciones;
   - flows `PocketTool · Bright` y `PocketTool · Dark` desde `12 · Inicio`.
4. Abrir el plugin de Penpot sobre el archivo importado para reconectar el MCP.
5. Si el import crea un **File ID nuevo**, actualizar
   [`overview.md`](overview.md) y `board-inventory.md` con el ID vigente.

No importes el snapshot dentro del archivo actual: duplicaría tableros y flows.
Si solo quieres recuperar un tablero, impórtalo en un proyecto temporal y copia
el tablero manualmente.

## Validar

```bash
unzip -t docs/design/penpot/pockettool.penpot
unzip -p docs/design/penpot/pockettool.penpot manifest.json | head
cd docs/design/penpot && sha256sum -c pockettool.penpot.sha256
```

Criterios:

- `unzip -t` termina con `No errors detected`.
- El manifiesto declara `penpot/2.18.7` y el archivo `Pockettool`.
- El checksum coincide con la tabla.
- Tras importar, los conteos de tableros e interacciones coinciden.

## Política

- Un snapshot por cierre de fase, cambio de máquina o antes de una migración.
- **Solo el último:** `docs/design/penpot/` contiene un único `pockettool.penpot`
  y su checksum; cada actualización reemplaza el anterior. No se guardan copias
  por fecha en el árbol.
- Git conserva las versiones antiguas en el historial. Como el repositorio vive
  en una cuenta gratuita de GitHub, evita snapshots frecuentes y reemplaza en
  lugar de acumular.
- Si el historial crece demasiado, mover los `*.penpot` a Git LFS o usar una
  rama/orphan branch solo para snapshots.
- El snapshot no sustituye el código: la app sigue siendo la fuente de verdad.

## Entorno

```bash
npm run design:env
npm run design:env -- --check
npm run design:env -- --build
```

- `design:env` comprueba Node, Docker, Penpot, MCP, ADB, emulador, Java, SDK y el
  snapshot; levanta Penpot y el emulador; instala el APK más reciente si existe.
- `--check` solo verifica, sin levantar nada.
- `--build` compila con `npm run apk-local` y luego instala.
- `--no-penpot`, `--no-emulator` y `--no-install` omiten esa parte.
- Variables: `PENPOT_DIR`, `PENPOT_URL`, `POCKETTOOL_AVD`, `JAVA_HOME`.

Después del comando, el paso manual es abrir Penpot en el navegador y el plugin
sobre `Pockettool`; el MCP no puede abrir el plugin por sí solo.

## Problemas

- **Penpot no responde:** `docker compose -f "$PENPOT_DIR/docker-compose.yaml"
  ps` y revisar `frontend`/`backend`; esperar a que `curl -f
  http://localhost:9001` responda.
- **MCP sin contenedor:** el stack debe incluir `penpot-mcp` y
  `PENPOT_FLAGS=enable-mcp`; reabrir el plugin.
- **Emulador no arranca:** `emulator -list-avds` y `POCKETTOOL_AVD=<nombre>
  npm run design:env`.
- **APK no compila:** usar el JBR de Android Studio
  (`JAVA_HOME=/opt/android-studio/jbr`) y comprobar `adb devices`.
- **Import falla:** el límite de Penpot es 1 GB; el snapshot actual de 19 MB no
  debería fallar. Verificar el ZIP antes de importar.
