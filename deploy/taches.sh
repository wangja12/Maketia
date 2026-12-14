#!/bin/sh
# Tâches planifiées de Maketia, appelées à l'intérieur de Docker (heure UTC, celle d'Abidjan).
#   relances : toutes les 15 minutes ; optimisation : chaque heure ;
#   créations sur commande (visites vidéo) : chaque minute ;
#   antivirus (fichiers en attente, puis nouvelle analyse chaque semaine) : toutes les 10 minutes ;
#   résumé du soir : 20 h ; versements : lundi 9 h.
appel() {
  curl -fsS -m "${2:-120}" -H "Authorization: Bearer $CRON_SECRET" "$BASE/api/cron/$1" >/dev/null \
    && echo "$(date -u +%FT%TZ) $1 ok" || echo "$(date -u +%FT%TZ) $1 échec"
}
sleep 60
dernier=""
while true; do
  m=$(date -u +%M); h=$(date -u +%H); j=$(date -u +%u); cle="$h$m"
  if [ "$cle" != "$dernier" ]; then
    dernier="$cle"
    case "$m" in 00|15|30|45) appel recovery ;; esac
    appel creations 290 &
    case "$m" in 02|12|22|32|42|52) appel analyse 320 & ;; esac
    [ "$m" = "05" ] && appel optimize
    [ "$h$m" = "2000" ] && appel digest
    [ "$j$h$m" = "10900" ] && appel payouts
  fi
  sleep 20
done
