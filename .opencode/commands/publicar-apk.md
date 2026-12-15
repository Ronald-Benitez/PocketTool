---
description: Compila, registra e instala un APK con PocketDeploy y dispositivo físico
---

Publica el build de PocketTool con **PocketDeploy**.

1. Carga la skill `pockettool-builds` y comprueba herramientas con
   `npm run design:env -- --check` (no requiere Penpot ni emulador).
2. Comprueba dispositivos: `adb devices` y `pocketdeploy devices`. Prefiere el
   **teléfono físico**; si hay varios, pide o usa `--serial`.
3. Si se pidió build nuevo: `npm run apk-local`.
4. Registra el APK en PocketDeploy:
   `pocketdeploy add dist/apk-local/<archivo>.apk --notes "..." --json`.
5. Lista y verifica metadatos: `pocketdeploy list --json`.
6. Publica por LAN/QR/PWA con `pocketdeploy serve --port 8787` y
   `pocketdeploy qr <id>` si se pidió QR.
7. Para instalar en el teléfono: `pocketdeploy install --latest --serial
   <serial> --dry-run` y luego sin `--dry-run` (añade `--auto-accept` solo si
   MIUI pide diálogo). Lanza con `pocketdeploy launch --serial <serial>`.
8. Captura/logs/QA: `pocketdeploy shot --serial <serial>`,
   `pocketdeploy logs --serial <serial> --lines 200`; para paridad de diseño usa
   `boardlab parity <boardId> --serial <serial>`.
9. Si falla: `pocketdeploy doctor --serial <serial>` y aplica el diagnóstico
   (`MIUI_USER_RESTRICTED`, firma, downgrade, espacio, timeout). No uses root.

Si no hay teléfono físico, el emulador solo es fallback para QA
(`npm run design:env` o `emulator -avd <avd>`), nunca un requisito.
