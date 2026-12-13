#!/bin/sh
# Sauvegarde de la base et des fichiers vendus. À lancer chaque nuit par le cron du serveur :
#   30 2 * * * /opt/maketia/deploy/sauvegarde.sh >> /var/log/maketia-sauvegarde.log 2>&1
# Garde 14 jours sur le serveur, puis copie hors du serveur si RCLONE_DEST est défini
# (par exemple un stockage S3 ou un autre serveur configuré avec « rclone config »).
set -eu
cd "$(dirname "$0")"
DEST=/var/backups/maketia
JOUR=$(date -u +%Y-%m-%d)
mkdir -p "$DEST"
chmod 700 "$DEST"

docker compose exec -T db pg_dump -U maketia -d maketia --no-owner | gzip > "$DEST/base-$JOUR.sql.gz"
docker run --rm -v maketia_fichiers:/f:ro -v "$DEST":/b alpine tar czf "/b/fichiers-$JOUR.tar.gz" -C /f .
docker run --rm -v maketia_mail:/m:ro -v "$DEST":/b alpine tar czf "/b/mail-$JOUR.tar.gz" -C /m .
chmod 600 "$DEST"/*-"$JOUR".*

find "$DEST" -type f -mtime +14 -delete

if [ -n "${RCLONE_DEST:-}" ]; then
  rclone copy "$DEST" "$RCLONE_DEST" --max-age 25h
fi
echo "$(date -u +%FT%TZ) sauvegarde terminée"
