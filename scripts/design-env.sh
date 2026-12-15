#!/usr/bin/env bash
# Prepara el entorno de PocketTool: BoardLab, PocketDeploy, dispositivo y APK.
# Teléfono físico primero; el emulador es solo fallback. Sin Penpot/Docker.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APK_DIR="$ROOT/dist/apk-local"
LOG_DIR="${TMPDIR:-/tmp}/pockettool-design-env"

DO_BUILD=0
DO_INSTALL=1
DO_EMULATOR=1
CHECK_ONLY=0
LAUNCH_APP=1
SERIAL=""

ok() { printf '  OK   %s\n' "$1"; }
warn() { printf '  WARN %s\n' "$1"; }
fail() { printf '  FAIL %s\n' "$1"; }
section() { printf '\n[%s]\n' "$1"; }

usage() {
  cat <<'TXT'
Uso: npm run design:env [-- opciones]

  --check          Solo comprueba herramientas; no levanta nada.
  --build          Compila el APK local antes de instalar.
  --no-emulator    No arrancar el emulador como fallback.
  --no-install     No instala el APK.
  --no-launch      No abre la app tras instalar.
  --serial <id>    Dispositivo explícito.
  -h, --help       Muestra esta ayuda.

Variables: POCKETTOOL_AVD, JAVA_HOME, ANDROID_HOME/ANDROID_SDK_ROOT.
El teléfono físico es lo primero; el emulador solo se usa si no hay ninguno.
TXT
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --check) CHECK_ONLY=1 ;;
    --build) DO_BUILD=1 ;;
    --no-emulator) DO_EMULATOR=0 ;;
    --no-install) DO_INSTALL=0 ;;
    --no-launch) LAUNCH_APP=0 ;;
    --no-penpot) warn "--no-penpot es obsoleto: Penpot ya no es dependencia" ;;
    --serial) SERIAL="${2:-}"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Opción desconocida: $1"; usage; exit 1 ;;
  esac
  shift
done

command_exists() { command -v "$1" >/dev/null 2>&1; }

check_tools() {
  section "Herramientas"
  for cmd in node npm adb java; do
    if command_exists "$cmd"; then ok "$cmd"; else fail "$cmd no está en PATH"; fi
  done
  local sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
  if [[ -d "$sdk" ]]; then ok "Android SDK ($sdk)"; else warn "Android SDK no encontrado"; fi
  if command_exists boardlab; then ok "boardlab $(boardlab --version 2>/dev/null || true)"
  else warn "boardlab no está en PATH; ver https://github.com/Ronald-Benitez/BoardLab"; fi
  if command_exists pocketdeploy; then ok "pocketdeploy"
  else warn "pocketdeploy no está en PATH; ver https://github.com/Ronald-Benitez/pocketdeploy"; fi
}

check_project() {
  section "Proyecto"
  if [[ -d "$ROOT/node_modules" ]]; then ok "node_modules"; else warn "falta node_modules; ejecuta npm install"; fi
  if [[ -f "$ROOT/.devtools/project.json" ]]; then ok ".devtools/project.json"
  else fail "falta .devtools/project.json; ejecuta pocketdeploy project init"; fi
  if [[ -f "$ROOT/design/boardlab/workspace.json" ]]; then ok "workspace BoardLab"; else fail "falta design/boardlab/workspace.json"; fi
  if command_exists boardlab; then
    if (cd "$ROOT" && boardlab validate >/dev/null 2>&1); then ok "boardlab validate"; else fail "boardlab validate"; fi
  fi
}

device_serial() {
  if [[ -n "$SERIAL" ]]; then printf '%s\n' "$SERIAL"; return; fi
  adb devices | awk 'NR>1 && $2=="device" {print $1; exit}'
}

ensure_device() {
  section "Dispositivo"
  local serial
  serial="$(device_serial || true)"
  if [[ -n "$serial" ]]; then
    if [[ "$serial" == emulator-* ]]; then warn "emulador conectado como fallback ($serial)"
    else ok "teléfono físico conectado ($serial)"; fi
    SERIAL="$serial"
    return
  fi
  if [[ "$DO_EMULATOR" != "1" ]]; then
    fail "no hay dispositivo y --no-emulator está activo; conecta un teléfono por USB"
    return 1
  fi
  if ! command_exists emulator; then
    fail "no hay teléfono físico y emulator no está en PATH; conecta un teléfono por USB"
    return 1
  fi
  local avd="${POCKETTOOL_AVD:-$(emulator -list-avds 2>/dev/null | head -n 1)}"
  if [[ -z "$avd" ]]; then fail "no hay teléfono ni AVD; conecta un teléfono o crea un AVD"; return 1; fi
  mkdir -p "$LOG_DIR"
  warn "sin teléfono físico: arrancando emulador como fallback ($avd)"
  nohup emulator -avd "$avd" -no-snapshot-save >"$LOG_DIR/emulator.log" 2>&1 &
  adb wait-for-device
  for _ in $(seq 1 90); do
    if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]]; then
      SERIAL="$(device_serial || true)"; ok "emulador listo ($avd)"; return
    fi
    sleep 2
  done
  fail "el emulador no arrancó; revisa $LOG_DIR/emulator.log"; return 1
}

build_apk() {
  section "APK local"
  if [[ -d /opt/android-studio/jbr && -z "${JAVA_HOME:-}" ]]; then export JAVA_HOME=/opt/android-studio/jbr; fi
  (cd "$ROOT" && npm run apk-local)
  ok "build terminado"
}

newest_apk() {
  local abi match
  abi="$(adb -s "$SERIAL" shell getprop ro.product.cpu.abi 2>/dev/null | tr -d '\r')"
  if [[ -n "$abi" ]]; then
    match="$(find "$APK_DIR" -maxdepth 1 -name "*${abi}*.apk" -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n 1 | cut -d' ' -f2-)"
  fi
  if [[ -n "$match" ]]; then printf '%s\n' "$match"; return; fi
  find "$APK_DIR" -maxdepth 1 -name '*.apk' -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n 1 | cut -d' ' -f2-
}

install_apk() {
  section "Instalación"
  local apk
  apk="$(newest_apk || true)"
  if [[ -z "$apk" ]]; then warn "no hay APK en $APK_DIR; usa --build"; return; fi
  ok "APK $(basename "$apk")"
  if command_exists pocketdeploy; then
    (cd "$ROOT" && pocketdeploy add "$apk" >/dev/null 2>&1 || true)
    if (cd "$ROOT" && pocketdeploy install --latest --serial "$SERIAL"); then
      ok "instalado con PocketDeploy en $SERIAL"
      if [[ "$LAUNCH_APP" == "1" ]]; then
        (cd "$ROOT" && pocketdeploy launch --serial "$SERIAL" >/dev/null 2>&1) && ok "app lanzada" || true
      fi
      return
    fi
    warn "PocketDeploy install falló; probando adb install -r"
  fi
  adb -s "$SERIAL" install -r "$apk" >/dev/null
  ok "instalado con adb en $SERIAL"
  if [[ "$LAUNCH_APP" == "1" ]]; then
    local pkg
    pkg="$(node -e "const m=require(process.argv[1]); const p=m.builds?.packages?.[0]?.package; if(p) console.log(p)" "$ROOT/.devtools/project.json" 2>/dev/null || true)"
    if [[ -n "$pkg" ]]; then adb -s "$SERIAL" shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true; ok "app lanzada"; fi
  fi
}

main() {
  check_tools
  check_project
  if [[ "$CHECK_ONLY" == "1" ]]; then
    section "Resultado"
    echo "  Verificación terminada. Usa npm run design:env para preparar dispositivo e instalar."
    return
  fi
  ensure_device
  [[ "$DO_BUILD" == "1" ]] && build_apk
  [[ "$DO_INSTALL" == "1" ]] && install_apk
  section "Siguiente"
  echo "  1. BoardLab: boardlab serve --port 8788 → http://127.0.0.1:8788"
  echo "  2. Propuestas: boardlab work status / boardlab work diff"
  echo "  3. PocketDeploy: pocketdeploy serve --port 8787 (QR/PWA)"
}

main "$@"
