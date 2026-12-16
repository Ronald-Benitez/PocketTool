---
name: pockettool-builds
description: Publica builds de PocketTool con PocketDeploy, instala y lanza en dispositivo físico, captura pantalla/logs y diagnostica ADB/MIUI. Úsala para compilar/registrar APK, QA en dispositivo, QR/PWA LAN o problemas de instalación.
---

# PocketTool Builds y dispositivos

## Herramientas

- **PocketDeploy:** <https://github.com/Ronald-Benitez/pocketdeploy> · CLI
  `pocketdeploy` / `pocketdeploy-mcp`; estado local en
  `.devtools/local/pocketdeploy/` (fuera de Git). Repo conectado por
  `.devtools/project.json`.
- **BoardLab:** capturas/paridad de diseño (`boardlab app-shot`, `boardlab
  parity`). El emulador es **solo fallback** si no hay teléfono físico.

## Publicar un APK local

1. Comprueba que el teléfono físico esté conectado: `adb devices` /
   `pocketdeploy devices`. Si hay varios, elige `--serial`.
2. Compila el APK local (si se pidió build nuevo): `npm run apk-local`.
3. Registra el APK:
   `pocketdeploy add dist/apk-local/<archivo>.apk --notes "..."`.
   Es idempotente por SHA-256 y lee metadatos de `aapt`/`apksigner` si existen.
4. Lista/verifica: `pocketdeploy list --json`.
5. Para publicar por LAN/QR/PWA: `pocketdeploy serve --port 8787` y muestra la
   URL/QR de `pocketdeploy qr <id>`. La página móvil `/m` es PWA instalable y
   descarga sin cachear APK/API.
6. Para instalar por USB: `pocketdeploy install --latest --serial <serial>`
   (usa `--dry-run` para previsualizar; `--auto-accept` solo si MIUI muestra
   diálogo). Luego `pocketdeploy launch --serial <serial>`.
7. QA/captura/logs: `pocketdeploy shot --serial <serial>`,
   `pocketdeploy logs --serial <serial> --lines 200`.
8. Si falla la instalación: `pocketdeploy doctor --serial <serial>` y revisa el
   diagnóstico/verificación (`MIUI_USER_RESTRICTED`, firma, downgrade, espacio,
   timeout, versión no verificada).

## Reglas y fallback

- Un dispositivo a la vez por defecto; no instales en varios sin confirmación.
- No uses root, Device Owner ni saltos de permisos; MIUI puede pedir confirmación.
- Si no hay teléfono físico y el QA es imprescindible, arranca el emulador como
  fallback (`npm run design:env` o `emulator -avd <avd>`), nunca como requisito.
- MCP opcional: `pocketdeploy mcp` expone builds, dispositivos, instalación,
  captura, logs y doctor.
- No borres builds/archivos sin `--force` o confirmación (`prune`).

## Referencias

- `dist/pocketdeploy/AGENTS.md` (si está generado)
- `README.md` sección Builds y dispositivos con PocketDeploy
- `docs/design/AGENTS.md`
