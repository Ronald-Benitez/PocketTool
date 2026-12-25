# Respaldo y restauración de Penpot

> **Archivo histórico (Penpot retirado).** No uses este documento para diseño o paridad vigente; consulta [`AGENTS.md`](AGENTS.md) y [`design/boardlab/review/inventory.md`](../../design/boardlab/review/inventory.md).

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

### Exportación por API (procedimiento completo)

La API **solo acepta una cookie de sesión** `auth-token`; los tokens de acceso
personales (`access_token`) y el `userToken` del MCP devuelven `401`. Cuando no
haya una sesión de navegador a mano, se obtiene una así:

1. Requisitos: los flags `enable-prepl-server` y `login-with-password` del
   compose (ya vienen activos) y el puerto interno **6063** del backend.
2. Respalda el hash actual y crea una contraseña temporal con el REPL de Penpot
   (deriva el hash con su propio algoritmo, no vale un argon2 externo):

   ```bash
   docker exec penpot-penpot-postgres-1 psql -U penpot -d penpot -tA \
     -c "select password from profile;" > /tmp/penpot-password.backup

   # REPL JSON de una línea; la respuesta es {"tag":"ret","val":true,...}
   docker exec penpot-penpot-backend-1 bash -lc 'exec 3<>/dev/tcp/127.0.0.1/6063; \
     printf "%s\n" "{\"cmd\":\"update-profile\",\"params\":{\"email\":\"TU-EMAIL\",\"password\":\"TEMP-PASS\"}}" >&3; \
     IFS= read -r -t 8 line <&3; echo "$line"'
   ```

   Comandos del REPL (`app/srepl/cli.clj`): `echo`, `create-profile`,
   `update-profile`, `derive-password`, `delete-profile`, `search-profile` y
   `authenticate`. El protocolo es **JSON por línea**, no EDN, y el puerto es
   6063 (no 6060).

3. Inicia sesión y guarda la cookie:

   ```bash
   curl -s -c /tmp/penpot.cookies -o /tmp/login.json \
     -w 'http:%{http_code}\n' \
     -X POST http://localhost:9001/api/rpc/command/login-with-password \
     -H 'Content-Type: application/json' \
     --data '{"email":"TU-EMAIL","password":"TEMP-PASS"}'
   ```

4. Exporta y descarga:

   ```bash
   curl -s -b /tmp/penpot.cookies -o /tmp/export.sse \
     -X POST http://localhost:9001/api/rpc/command/export-binfile \
     -H 'Accept: text/event-stream' -H 'Content-Type: application/json' \
     --data '{"file-id":"36bdccea-6225-81d0-8009-05a5cba3683d","include-libraries":false,"embed-assets":false}'

   URL=$(grep -A1 'event: end' /tmp/export.sse | grep '^data:' \
     | sed -E 's/.*"~(uri|#uri)":"([^"]+)".*/\2/' | tail -1)
   curl -s -b /tmp/penpot.cookies -o /tmp/pockettool.penpot "$URL"
   ```

   La respuesta SSE termina en `event: end` con `{"~#uri":"http://localhost:9001/assets/by-id/..."}`.

5. Restaura la contraseña y limpia cualquier perfil temporal:

   ```bash
   OLD=$(cat /tmp/penpot-password.backup)
   docker exec penpot-penpot-postgres-1 psql -U penpot -d penpot \
     -c "update profile set password='$OLD' where email='TU-EMAIL';"
   # Si creaste un perfil de prueba, bórralo (la protección de borrado exige esto):
   docker exec penpot-penpot-postgres-1 psql -U penpot -d penpot \
     -c "SET rules.deletion_protection TO off; delete from profile where email='BOT-EMAIL';"
   rm -f /tmp/penpot.cookies /tmp/login.json /tmp/export.sse
   ```

6. Reemplaza el snapshot, valida y actualiza checksum y tabla:

   ```bash
   cp /tmp/pockettool.penpot docs/design/penpot/pockettool.penpot
   cd docs/design/penpot
   unzip -t pockettool.penpot | tail -1
   sha256sum pockettool.penpot > pockettool.penpot.sha256
   ```

Notas:

- El REPL y el login por contraseña son herramientas de desarrollo local; no se
  usan en producción ni se documentan credenciales reales en el repositorio.
- Un `argon2` generado fuera de Penpot **no** sirve para `login-with-password`;
  usa siempre `update-profile` o `create-profile` del REPL.
- Si el ZIP pesa más de ~40 MB es normal: incluye objetos y assets.
- No dejes contraseñas temporales, cookies ni perfiles de prueba al terminar.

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
