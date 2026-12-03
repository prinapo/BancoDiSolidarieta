#!/usr/bin/env bash
# Ripristino distruttivo di database + uploads da un backup di scripts/backup.sh.
#
# Uso:
#   RESTORE=yes ./scripts/restore.sh backups/20261203T120000Z
#
# La conferma esplicita RESTORE=yes è obbligatoria.
# Variabili opzionali:
#   COMPOSE_FILE          (default: <repo>/docker-compose.prod.yml)
#   DB_CONTAINER          (default: banco-db-1)
#   DB_NAME / DB_USER     (default: da .env.prod, poi banco)
#   UPLOADS_DIR           (default: <repo>/directus/uploads)
#   PRE_RESTORE_BACKUP   1 per salvare lo stato attuale prima del restore (default: 1)
#   ENV_FILE              (default: <repo>/.env.prod)

set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT_DIR/.env.prod}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.prod.yml}"
DB_CONTAINER="${DB_CONTAINER:-banco-db-1}"
DB_NAME="${DB_NAME:-${DB_DATABASE:-banco}}"
DB_USER="${DB_USER:-banco}"
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT_DIR/directus/uploads}"

log() {
  printf '[restore] %s\n' "$*"
}

die() {
  printf '[restore] ERRORE: %s\n' "$*" >&2
  exit 1
}

usage() {
  cat >&2 <<EOF
Ripristino non eseguito.

Questo comando CANCELLA il database e gli upload correnti.
Per confermare:

  RESTORE=yes $0 <cartella-backup>

La cartella deve contenere db.dump e uploads.tar.gz prodotti da scripts/backup.sh.
EOF
}

if [[ "${RESTORE:-}" != "yes" ]]; then
  usage
  exit 1
fi

BACKUP_PATH="${1:-}"
[[ -n "$BACKUP_PATH" ]] || { usage; exit 1; }
if [[ -f "$BACKUP_PATH" ]]; then
  BACKUP_PATH="$(dirname -- "$BACKUP_PATH")"
fi

DB_DUMP="${DB_DUMP:-$BACKUP_PATH/db.dump}"
UPLOADS_ARCHIVE="${UPLOADS_ARCHIVE:-$BACKUP_PATH/uploads.tar.gz}"

[[ "$DB_NAME" =~ ^[A-Za-z0-9_]+$ ]] || die "DB_NAME contiene caratteri non validi"
[[ "$DB_USER" =~ ^[A-Za-z0-9_]+$ ]] || die "DB_USER contiene caratteri non validi"
[[ -n "$UPLOADS_DIR" && "$UPLOADS_DIR" != "/" ]] || die "UPLOADS_DIR non valido"
command -v docker >/dev/null 2>&1 || die "docker non trovato"
[[ -f "$DB_DUMP" ]] || die "dump database non trovato: $DB_DUMP"
[[ -f "$UPLOADS_ARCHIVE" ]] || die "archivio uploads non trovato: $UPLOADS_ARCHIVE"
[[ -f "$COMPOSE_FILE" ]] || die "compose file non trovato: $COMPOSE_FILE"

compose() {
  if [[ -f "$ENV_FILE" ]]; then
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
  else
    docker compose -f "$COMPOSE_FILE" "$@"
  fi
}

docker_db() {
  if [[ -n "${DB_PASSWORD:-}" ]]; then
    # Passa la password via ambiente del processo docker, non sulla riga di comando.
    PGPASSWORD="$DB_PASSWORD" docker exec -e PGPASSWORD "$DB_CONTAINER" "$@"
  else
    docker exec "$DB_CONTAINER" "$@"
  fi
}

wait_for_db() {
  local attempt
  for attempt in $(seq 1 30); do
    if docker_db pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  return 1
}

log "ATTENZIONE: ripristino distruttivo da $BACKUP_PATH"
log "database: $DB_NAME | uploads: $UPLOADS_DIR"

if [[ "${PRE_RESTORE_BACKUP:-1}" == "1" ]]; then
  log "backup di sicurezza dello stato attuale"
  if BACKUP_DIR="${PRE_RESTORE_BACKUP_DIR:-$ROOT_DIR/backups/pre-restore}" \
      DB_CONTAINER="$DB_CONTAINER" DB_NAME="$DB_NAME" DB_USER="$DB_USER" \
      UPLOADS_DIR="$UPLOADS_DIR" ENV_FILE="$ENV_FILE" \
      "$ROOT_DIR/scripts/backup.sh"; then
    log "backup di sicurezza completato"
  else
    log "ATTENZIONE: backup di sicurezza fallito; proseguo perché RESTORE=yes"
  fi
fi

log "avvio database"
compose up -d db
wait_for_db || die "database non pronto"

log "stop Directus e gateway"
compose stop directus >/dev/null 2>&1 || true
compose stop web >/dev/null 2>&1 || true

log "chiusura connessioni al database"
docker_db psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();" \
  >/dev/null

log "ricreazione database"
docker_db dropdb -U "$DB_USER" --if-exists "$DB_NAME"
docker_db createdb -U "$DB_USER" "$DB_NAME"

log "ripristino database"
case "$DB_DUMP" in
  *.sql)
    docker_db psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 < "$DB_DUMP"
    ;;
  *.sql.gz)
    gzip -dc "$DB_DUMP" | docker_db psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1
    ;;
  *)
    docker_db pg_restore -U "$DB_USER" -d "$DB_NAME" --no-owner --no-privileges --exit-on-error < "$DB_DUMP"
    ;;
esac

log "ripristino uploads"
TMP_UPLOADS="$(mktemp -d)"
trap 'rm -rf "$TMP_UPLOADS"' EXIT
tar -xzf "$UPLOADS_ARCHIVE" -C "$TMP_UPLOADS"
EXTRACTED_UPLOADS="$TMP_UPLOADS/$(basename -- "$UPLOADS_DIR")"
[[ -d "$EXTRACTED_UPLOADS" ]] \
  || die "l'archivio uploads non contiene $(basename -- "$UPLOADS_DIR")/"
mkdir -p "$(dirname -- "$UPLOADS_DIR")"
rm -rf "$UPLOADS_DIR"
mv "$EXTRACTED_UPLOADS" "$UPLOADS_DIR"

log "riavvio Directus e gateway"
compose up -d directus web

log "restore completato. Verifica con: BASE_URL=https://<dominio> ./scripts/smoke-prod.sh"
