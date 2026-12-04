#!/usr/bin/env bash
# Smoke test HTTP per un'istanza BancoDiSolidarieta.
#
# Uso:
#   BASE_URL=https://banco.example.org ./scripts/smoke-prod.sh
#
# Verifica HTTP 200 su /, /prenota e sull'health Directus.
# Variabili:
#   BASE_URL             URL base (default: http://127.0.0.1:9030)
#   SMOKE_HEALTH_PATH    default /server/health (usa /api/server/health se
#                        l'API è dietro il prefisso /api)
#   RETRIES              tentativi per endpoint (default: 5)
#   RETRY_DELAY          secondi tra i tentativi (default: 2)
#   SMOKE_INSECURE       1 per accettare certificati self-signed (solo test)

set -Eeuo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:9030}"
BASE_URL="${BASE_URL%/}"
RETRIES="${RETRIES:-5}"
RETRY_DELAY="${RETRY_DELAY:-2}"
HEALTH_PATH="${SMOKE_HEALTH_PATH:-/server/health}"
PATHS=("/" "/prenota" "$HEALTH_PATH")

[[ "$RETRIES" =~ ^[0-9]+$ ]] && (( RETRIES > 0 )) || {
  printf 'RETRIES deve essere un intero > 0\n' >&2
  exit 2
}
[[ "$RETRY_DELAY" =~ ^[0-9]+$ ]] || {
  printf 'RETRY_DELAY deve essere un intero >= 0\n' >&2
  exit 2
}
command -v curl >/dev/null 2>&1 || {
  printf 'curl non trovato\n' >&2
  exit 2
}

CURL_OPTS=(-sS --max-time 10 -o /dev/null -w '%{http_code}')
if [[ "${SMOKE_INSECURE:-0}" == "1" ]]; then
  CURL_OPTS+=(-k)
fi

failed=0
for path in "${PATHS[@]}"; do
  url="${BASE_URL}${path}"
  code="000"
  for ((attempt = 1; attempt <= RETRIES; attempt++)); do
    code="$(curl "${CURL_OPTS[@]}" "$url" || true)"
    if [[ "$code" == "200" ]]; then
      break
    fi
    if (( attempt < RETRIES )); then
      sleep "$RETRY_DELAY"
    fi
  done

  if [[ "$code" == "200" ]]; then
    printf 'OK   %s %s\n' "$code" "$url"
  else
    printf 'FAIL %s %s\n' "$code" "$url" >&2
    failed=1
  fi
done

if (( failed )); then
  printf 'Smoke test fallito.\n' >&2
  exit 1
fi

printf 'Smoke test superato.\n'
