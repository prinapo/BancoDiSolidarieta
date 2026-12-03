#!/usr/bin/env bash
# Backup BancoDiSolidarieta: pg_dump del database + archivio della cartella uploads.
#
# Uso:
#   ./scripts/backup.sh
#
# Variabili (tutte opzionali, default sicuri):
#   BACKUP_DIR       cartella dei backup             (default: <repo>/backups)
#   DB_CONTAINER     container PostgreSQL            (default: banco-db-1)
#   DB_NAME          nome database                   (default: DB_DATABASE o banco)
#   DB_USER          utente database                 (default: banco)
#   UPLOADS_DIR      cartella uploads Directus       (default: <repo>/directus/uploads)
#   RETENTION_DAYS   giorni di conservazione, 0 = off (default: 14)
#   ENV_FILE         file env da caricare            (default: <repo>/.env.prod)
#
# Non stampa mai password. I file prodotti hanno permessi 0600/0700.

set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT_DIR/.env.prod}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
DB_CONTAINER="${DB_CONTAINER:-banco-db-1}"
DB_NAME="${DB_NAME:-${DB_DATABASE:-banco}}"
DB_USER="${DB_USER:-banco}"
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT_DIR/directus/uploads}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="$BACKUP_DIR/$TIMESTAMP"

log() {
  printf '[backup] %s\n' "$*"
}

die() {
  printf '[backup] ERRORE: %s\n' "$*" >&2
  exit 1
}

[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || die "RETENTION_DAYS deve essere un intero >= 0"
[[ "$DB_NAME" =~ ^[A-Za-z0-9_]+$ ]] || die "DB_NAME contiene caratteri non validi"
[[ "$DB_USER" =~ ^[A-Za-z0-9_]+$ ]] || die "DB_USER contiene caratteri non validi"
command -v docker >/dev/null 2>&1 || die "docker non trovato"
[[ -d "$UPLOADS_DIR" ]] || die "cartella uploads non trovata: $UPLOADS_DIR"
docker inspect -f '{{.State.Running}}' "$DB_CONTAINER" 2>/dev/null | grep -q true \
  || die "container database non in esecuzione: $DB_CONTAINER"

umask 077
mkdir -p "$DEST"

log "dump database '$DB_NAME' dal container '$DB_CONTAINER'"
pg_dump_args=(pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc --no-owner --no-privileges)
if [[ -n "${DB_PASSWORD:-}" ]]; then
  # Passa la password via ambiente del processo docker, non sulla riga di comando.
  PGPASSWORD="$DB_PASSWORD" docker exec -e PGPASSWORD "$DB_CONTAINER" "${pg_dump_args[@]}" > "$DEST/db.dump"
else
  docker exec "$DB_CONTAINER" "${pg_dump_args[@]}" > "$DEST/db.dump"
fi
[[ -s "$DEST/db.dump" ]] || die "dump del database vuoto"

log "archivio uploads da '$UPLOADS_DIR'"
tar -C "$(dirname -- "$UPLOADS_DIR")" -czf "$DEST/uploads.tar.gz" "$(basename -- "$UPLOADS_DIR")"
[[ -s "$DEST/uploads.tar.gz" ]] || die "archivio uploads vuoto"

{
  printf 'timestamp=%s\n' "$TIMESTAMP"
  printf 'host=%s\n' "$(hostname)"
  printf 'db_container=%s\n' "$DB_CONTAINER"
  printf 'db_name=%s\n' "$DB_NAME"
  printf 'db_user=%s\n' "$DB_USER"
  printf 'uploads_dir=%s\n' "$UPLOADS_DIR"
  printf 'files:\n'
  (cd "$DEST" && sha256sum db.dump uploads.tar.gz)
} > "$DEST/manifest.txt"

chmod -R go-rwx "$DEST"

log "backup completato: $DEST"
du -h "$DEST/db.dump" "$DEST/uploads.tar.gz" | sed 's/^/[backup] /'

if (( RETENTION_DAYS > 0 )); then
  log "rimozione backup più vecchi di $RETENTION_DAYS giorni"
  find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*' \
    -mtime +"$RETENTION_DAYS" -print -exec rm -rf -- {} +
fi
