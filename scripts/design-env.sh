#!/usr/bin/env bash
# Comprueba y levanta el entorno de diseño, build local y emulador de PocketTool.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PENPOT_DIR="${PENPOT_DIR:-$(cd "$ROOT/../penpot" 2>/dev/null && pwd || true)}"
PENPOT_URL="${PENPOT_URL:-http://localhost:9001}"
COMPOSE_FILE="${PENPOT_DIR:+$PENPOT_DIR/docker-compose.yaml}"
APK_DIR="$ROOT/dist/apk-local"
LOG_DIR="${TMPDIR:-/tmp}/pockettool-design-env"
SNAPSHOT="$(find "$ROOT/docs/design/penpot" -maxdepth 1 -name '*.penpot' 2>/dev/null | sort | tail -n 1)"

DO_BUILD=0
DO_INSTALL=1
DO_PENPOT=1
DO_EMULATOR=1
CHECK_ONLY=0
LAUNCH_APP=1

ok() { printf '  OK   %s\n' "$1"; }
warn() { printf '  WARN %s\n' "$1"; }
fail() { printf '  FAIL %s\n' "$1"; }
section() { printf '\n[%s]\n' "$1"; }

usage() {
  cat <<'TXT'
Uso: npm run design:env [-- opciones]

  --check          Solo comprueba dependencias; no levanta nada.
  --build          Compila el APK local antes de instalar.
  --no-penpot      No levanta Penpot.
  --no-emulator    No levanta el emulador.
  --no-install     No instala el APK.
  --no-launch      No abre la app tras instalar.
  -h, --help       Muestra esta ayuda.

Variables:
  PENPOT_DIR       Ruta al stack de Penpot (por defecto ../penpot).
  PENPOT_URL       URL de Penpot (por defecto http://localhost:9001).
  POCKETTOOL_AVD   AVD a usar (por defecto el primero disponible).
  JAVA_HOME        JDK para el build (por defecto /opt/android-studio/jbr).
TXT
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --check) CHECK_ONLY=1 ;;
    --build) DO_BUILD=1 ;;
    --no-penpot) DO_PENPOT=0 ;;
    --no-emulator) DO_EMULATOR=0 ;;
    --no-install) DO_INSTALL=0 ;;
    --no-launch) LAUNCH_APP=0 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Opción desconocida: $1"; usage; exit 1 ;;
  esac
  shift
done

command_exists() { command -v "$1" >/dev/null 2>&1; }

compose() {
  if docker compose version >/dev/null 2>&1; then
    docker compose -f "$COMPOSE_FILE" "$@"
  elif command_exists docker-compose; then
    docker-compose -f "$COMPOSE_FILE" "$@"
  else
    return 127
  fi
}

check_tools() {
  section "Herramientas"
  for cmd in node npm docker adb emulator curl unzip; do
    if command_exists "$cmd"; then ok "$cmd"; else fail "$cmd no está en PATH"; fi
  done
  if docker compose version >/dev/null 2>&1 || command_exists docker-compose; then
    ok "docker compose"
  else
    fail "docker compose no está disponible"
  fi

  local java_bin=""
  if [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]]; then
    java_bin="$JAVA_HOME/bin/java"
  elif [[ -x /opt/android-studio/jbr/bin/java ]]; then
    java_bin="/opt/android-studio/jbr/bin/java"
  elif command_exists java; then
    java_bin="$(command -v java)"
  fi
  if [[ -n "$java_bin" ]]; then ok "Java ($java_bin)"; else fail "Java no encontrado"; fi

  local sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
  if [[ -d "$sdk" ]]; then ok "Android SDK ($sdk)"; else fail "Android SDK no encontrado"; fi
}

check_project() {
  section "Proyecto"
  if [[ -d "$ROOT/node_modules" ]]; then ok "node_modules"; else warn "falta node_modules; ejecuta npm install"; fi
  if [[ -f "$SNAPSHOT" ]]; then
    ok "snapshot $(basename "$SNAPSHOT")"
    if unzip -t "$SNAPSHOT" >/dev/null 2>&1; then
      ok "snapshot íntegro"
    else
      fail "snapshot corrupto"
    fi
    if [[ -f "$SNAPSHOT.sha256" ]] && (cd "$(dirname "$SNAPSHOT")" && sha256sum -c "$(basename "$SNAPSHOT").sha256" >/dev/null 2>&1); then
      ok "checksum del snapshot"
    elif [[ -f "$SNAPSHOT.sha256" ]]; then
      fail "checksum del snapshot no coincide"
    fi
  else
    fail "falta $SNAPSHOT"
  fi
  if [[ -n "$COMPOSE_FILE" && -f "$COMPOSE_FILE" ]]; then
    ok "Penpot compose ($COMPOSE_FILE)"
  else
    warn "no se encontró docker-compose.yaml; define PENPOT_DIR"
  fi
}

start_penpot() {
  section "Penpot"
  if [[ -z "$COMPOSE_FILE" || ! -f "$COMPOSE_FILE" ]]; then
    warn "Penpot omitido: no hay compose"
    return
  fi
  if compose ps --status running 2>/dev/null | grep -q .; then
    ok "stack en ejecución"
  else
    echo "  ... levantando Penpot"
    compose up -d
  fi
  for _ in $(seq 1 60); do
    if curl -fsS "$PENPOT_URL" >/dev/null 2>&1; then ok "Penpot responde en $PENPOT_URL"; break; fi
    sleep 2
  done
  if ! curl -fsS "$PENPOT_URL" >/dev/null 2>&1; then fail "Penpot no responde"; fi
  if docker ps --format '{{.Names}}' | grep -Eq 'penpot.*mcp'; then
    ok "contenedor MCP"
  else
    warn "contenedor MCP no encontrado"
  fi
}

start_emulator() {
  section "Dispositivo"
  local connected
  connected="$(adb devices | awk 'NR>1 && $2=="device" {print $1; exit}')"
  if [[ -n "$connected" ]]; then
    if [[ "$connected" == emulator-* ]]; then
      ok "emulador conectado ($connected)"
    else
      ok "teléfono conectado ($connected); no se levanta emulador"
    fi
    return
  fi
  if ! command_exists emulator; then fail "emulator no está en PATH"; return; fi
  local avd="${POCKETTOOL_AVD:-$(emulator -list-avds 2>/dev/null | head -n 1)}"
  if [[ -z "$avd" ]]; then fail "no hay AVD; crea uno en Android Studio"; return; fi
  mkdir -p "$LOG_DIR"
  echo "  ... arrancando AVD $avd"
  nohup emulator -avd "$avd" -no-snapshot-save >"$LOG_DIR/emulator.log" 2>&1 &
  adb wait-for-device
  for _ in $(seq 1 90); do
    if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]]; then
      ok "emulador listo ($avd)"
      return
    fi
    sleep 2
  done
  fail "el emulador no terminó de arrancar; revisa $LOG_DIR/emulator.log"
}

build_apk() {
  section "APK local"
  if [[ -d /opt/android-studio/jbr && -z "${JAVA_HOME:-}" ]]; then
    export JAVA_HOME=/opt/android-studio/jbr
  fi
  (cd "$ROOT" && npm run apk-local)
  ok "build terminado"
}

newest_apk() {
  local abi
  abi="$(adb shell getprop ro.product.cpu.abi 2>/dev/null | tr -d '\r')"
  local match=""
  if [[ -n "$abi" ]]; then
    match="$(find "$APK_DIR" -maxdepth 1 -name "*${abi}*.apk" -printf '%T@ %p\n' 2>/dev/null \
      | sort -nr | head -n 1 | cut -d' ' -f2-)"
  fi
  if [[ -n "$match" ]]; then
    printf '%s\n' "$match"
    return
  fi
  find "$APK_DIR" -maxdepth 1 -name '*.apk' -printf '%T@ %p\n' 2>/dev/null \
    | sort -nr | head -n 1 | cut -d' ' -f2-
}

install_apk() {
  section "Instalación"
  local apk
  apk="$(newest_apk || true)"
  if [[ -z "$apk" ]]; then
    warn "no hay APK en $APK_DIR; usa --build"
    return
  fi
  ok "APK $(basename "$apk")"
  adb install -r "$apk" >/dev/null
  ok "instalado en el dispositivo conectado"
  if [[ "$LAUNCH_APP" == "1" ]]; then
    adb shell monkey -p com.empanada.PoketTool -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true
    ok "app lanzada"
  fi
}

main() {
  check_tools
  check_project
  if [[ "$CHECK_ONLY" == "1" ]]; then
    section "Resultado"
    echo "  Verificación terminada. Usa npm run design:env para levantar el entorno."
    return
  fi
  [[ "$DO_PENPOT" == "1" ]] && start_penpot
  [[ "$DO_EMULATOR" == "1" ]] && start_emulator
  [[ "$DO_BUILD" == "1" ]] && build_apk
  [[ "$DO_INSTALL" == "1" ]] && install_apk
  section "Siguiente"
  echo "  1. Abre $PENPOT_URL y el archivo Pockettool."
  echo "  2. Abre el plugin de Penpot para reconectar el MCP."
  echo "  3. Restaura el snapshot con docs/design/penpot-backup.md si hace falta."
}

main "$@"
