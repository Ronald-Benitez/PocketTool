---
description: Prepara el entorno local con BoardLab, PocketDeploy y dispositivo físico (emulador solo fallback)
---

Prepara el entorno de diseño, build y QA de PocketTool.

1. Ejecuta `npm run design:env -- --check` y muestra qué falta (Node, ADB, Java,
   Android SDK, `boardlab`, `pocketdeploy`, workspace y manifiesto).
2. No inventes rutas: si falta una herramienta indica el comando de
   instalación o variable (`JAVA_HOME`, Android SDK/platform-tools).
   BoardLab: <https://github.com/Ronald-Benitez/BoardLab>;
   PocketDeploy: <https://github.com/Ronald-Benitez/pocketdeploy>.
3. **Dispositivo primero:** si hay teléfono físico en `adb devices`, úsalo.
   El emulador solo se arranca como fallback si no hay dispositivo físico y
   `--no-emulator` no se pasó.
4. Si todo está correcto ejecuta `npm run design:env` para preparar dispositivo
   e instalar el APK más reciente con PocketDeploy (o ADB como fallback).
5. Si se pidió build nuevo ejecuta `npm run design:env -- --build`.
6. Para diseño usa BoardLab: `boardlab serve --port 8788`,
   `http://127.0.0.1:8788`, `boardlab validate` y `boardlab work status`.
   No se levanta Penpot ni Docker; Penpot es archivo histórico.
7. Para publicar por LAN/QR/PWA usa `pocketdeploy serve --port 8787`.

Opciones: `--check`, `--build`, `--no-emulator`, `--no-install`, `--no-launch`.
No marques el entorno como listo si no hay dispositivo ni fallback disponible o
si `boardlab validate` falla.
