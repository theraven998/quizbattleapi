#!/usr/bin/env bash
# Abre un tunel localtunnel reintentando hasta obtener el subdominio deseado.
# Mata tuneles viejos y asegura que el backend este escuchando antes de tunelear.
#
# Uso:
#   ./scripts/tunnel.sh
#   PORT=4000 SUBDOMAIN=atonik-test MAX_RETRIES=15 ./scripts/tunnel.sh
set -euo pipefail

PORT="${PORT:-4000}"
SUBDOMAIN="${SUBDOMAIN:-atonik-test}"
MAX_RETRIES="${MAX_RETRIES:-15}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

log() { printf '\033[36m[tunnel]\033[0m %s\n' "$*"; }

port_listening() { lsof -i :"$PORT" -sTCP:LISTEN >/dev/null 2>&1; }

# 1. Matar cualquier localtunnel viejo apuntando a este puerto.
kill_old_tunnels() {
  if pkill -f "localtunnel.*--port[ =]?${PORT}" 2>/dev/null; then
    log "tuneles localtunnel viejos terminados"
    sleep 1
  fi
}

# 2. Asegurar que el backend escucha en PORT; si no, arrancarlo.
ensure_backend() {
  if port_listening; then
    log "backend ya escucha en :$PORT"
    return
  fi
  log "puerto $PORT libre -> arrancando 'npm run dev' en background (log: /tmp/quiz-backend.log)"
  ( cd "$ROOT" && npm run dev >/tmp/quiz-backend.log 2>&1 & )
  for _ in $(seq 1 30); do
    port_listening && { log "backend arriba en :$PORT"; return; }
    sleep 1
  done
  log "WARN: backend no respondio en 30s. Revisa /tmp/quiz-backend.log"
}

# 3. Abrir el tunel reintentando hasta clavar el subdominio.
open_tunnel() {
  local want="https://${SUBDOMAIN}.loca.lt"
  local attempt out pid url
  for attempt in $(seq 1 "$MAX_RETRIES"); do
    log "intento $attempt/$MAX_RETRIES pidiendo '$SUBDOMAIN'..."
    out="$(mktemp)"
    npx --yes localtunnel --port "$PORT" --subdomain "$SUBDOMAIN" >"$out" 2>&1 &
    pid=$!
    url=""
    for _ in $(seq 1 15); do
      url="$(grep -oE 'https://[a-z0-9-]+\.loca\.lt' "$out" | head -n1 || true)"
      [ -n "$url" ] && break
      kill -0 "$pid" 2>/dev/null || break
      sleep 1
    done
    if [ "$url" = "$want" ]; then
      log "LOGRADO -> $url  (Ctrl-C para cerrar)"
      rm -f "$out"
      wait "$pid"      # mantener el tunel vivo en foreground
      return 0
    fi
    log "no disponible (dio: ${url:-nada}); reintentando..."
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    rm -f "$out"
    sleep 2
  done
  log "ERROR: no se consiguio '$SUBDOMAIN' tras $MAX_RETRIES intentos."
  log "El subdominio loca.lt es global; quiza este ocupado. Sube MAX_RETRIES o cambia SUBDOMAIN."
  return 1
}

kill_old_tunnels
ensure_backend
open_tunnel
