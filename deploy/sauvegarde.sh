#!/bin/sh
# Sauvegarde de la base, des statistiques et des fichiers vendus. Lancée chaque nuit à 2 h 30
# par /etc/cron.d/maketia-sauvegarde, que installer-serveur.sh met en place.
# Garde 14 jours sur le serveur, puis copie hors du serveur si RCLONE_DEST est défini
# (par exemple un stockage S3 ou un autre serveur configuré avec « rclone config »).
set -eu
cd "$(dirname "$0")"
DEST=/var/backups/maketia
JOUR=$(date -u +%Y-%m-%d)
mkdir -p "$DEST"
chmod 700 "$DEST"

docker compose exec -T db pg_dump -U maketia -d maketia --no-owner | gzip > "$DEST/base-$JOUR.sql.gz"
docker compose exec -T db pg_dump -U maketia -d umami --no-owner 2>/dev/null | gzip > "$DEST/stats-$JOUR.sql.gz" || true
docker run --rm -v maketia_fichiers:/f:ro -v "$DEST":/b alpine tar czf "/b/fichiers-$JOUR.tar.gz" -C /f .
docker run --rm -v maketia_mail:/m:ro -v "$DEST":/b alpine tar czf "/b/mail-$JOUR.tar.gz" -C /m .
chmod 600 "$DEST"/*-"$JOUR".*

find "$DEST" -type f -mtime +14 -delete

if [ -n "${RCLONE_DEST:-}" ]; then
  rclone copy "$DEST" "$RCLONE_DEST" --max-age 25h
fi
echo "$(date -u +%FT%TZ) sauvegarde terminée"
