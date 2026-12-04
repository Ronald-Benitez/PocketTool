---
description: Verifica y levanta Penpot, emulador, build local y APK
---

Prepara el entorno completo de diseño y QA.

1. Ejecuta `npm run design:env -- --check` y muestra qué falta.
2. Si hay fallos, no inventes rutas: indica el comando o variable
   (`PENPOT_DIR`, `POCKETTOOL_AVD`, `JAVA_HOME`) que debe corregirse.
3. Si todo está correcto, ejecuta `npm run design:env` para levantar Penpot y el
   emulador e instalar el APK más reciente.
4. Si se pidió un build nuevo, ejecuta `npm run design:env -- --build`.
5. Al terminar, recuerda abrir `http://localhost:9001`, el archivo `Pockettool` y
   el plugin de Penpot para reconectar el MCP.
6. Para restaurar el diseño, sigue `docs/design/penpot-backup.md`.

Opciones: `--check`, `--build`, `--no-penpot`, `--no-emulator`, `--no-install`,
`--no-launch`. No marques el entorno como listo si el snapshot no pasa
`unzip -t` o si el emulador no responde a `adb devices`.
