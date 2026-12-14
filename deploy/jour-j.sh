#!/bin/sh
# Jour J : met Maketia en ligne sur le serveur, en une commande.
# À lancer en tant que « maketia », depuis /opt/maketia/deploy, après installer-serveur.sh :
#   sh jour-j.sh maketia.africa toi@exemple.com
# Le script remplit .env (secrets générés ici, jamais affichés), vérifie le DNS et le port 25,
# lance Docker, attend que le site réponde en HTTPS, puis lance verifier.sh.
set -eu
cd "$(dirname "$0")"

DOMAINE="${1:-}"
EMAIL="${2:-}"
if [ -z "$DOMAINE" ] || [ -z "$EMAIL" ]; then
  echo "Usage : sh jour-j.sh <domaine> <ton e-mail>   (exemple : sh jour-j.sh maketia.africa toi@exemple.com)" >&2
  exit 1
fi

secret() { openssl rand -hex 32; }
regle() { # regle CLE VALEUR : remplace la ligne CLE= dans .env (sans afficher la valeur)
  cle="$1"; val="$2"
  tmp=$(mktemp)
  awk -v k="$cle" -v v="$val" 'BEGIN{FS=OFS="="} $1==k{print k"="v; f=1; next} {print} END{if(!f) print k"="v}' .env > "$tmp"
  cat "$tmp" > .env; rm -f "$tmp"
}
vide() { ! grep -q "^$1=..*" .env; }

echo "1/5  Fichier .env"
[ -f .env ] || cp env.exemple .env
chmod 600 .env
regle DOMAINE "$DOMAINE"
regle EMAIL_ADMIN "$EMAIL"
vide OWNER_EMAIL && regle OWNER_EMAIL "$EMAIL"
regle EMAIL_FROM "Maketia <noreply@$DOMAINE>"
regle SMTP_USER "noreply@$DOMAINE"
regle UMAMI_SCRIPT_URL "https://stats.$DOMAINE/script.js"
regle STORAGE_DRIVER disk
for cle in POSTGRES_PASSWORD SESSION_SECRET DOWNLOAD_TOKEN_SECRET ENCRYPTION_KEY CRON_SECRET UMAMI_APP_SECRET SMTP_PASSWORD; do
  vide "$cle" && regle "$cle" "$(secret)"
done
echo "     Secrets générés et rangés dans .env (droits 600). Le mot de passe du compte noreply est SMTP_PASSWORD."

echo "2/5  DNS"
IP=$(curl -4 -fsS -m 10 https://api.ipify.org || hostname -I | awk '{print $1}')
for nom in "$DOMAINE" "www.$DOMAINE" "mail.$DOMAINE" "stats.$DOMAINE"; do
  vu=$(dig +short A "$nom" | tail -1)
  if [ "$vu" = "$IP" ]; then echo "     ok  $nom -> $IP"; else echo "     ATTENTION  $nom -> ${vu:-rien} (attendu $IP). Le certificat HTTPS attendra que ce soit bon."; fi
done

echo "3/5  Port 25 sortant (envoi des e-mails)"
if nc -z -w 8 gmail-smtp-in.l.google.com 25 2>/dev/null; then echo "     ok  le port 25 est ouvert"; else echo "     FERMÉ  demande l'ouverture du port 25 au support de l'hébergeur. Le site marche, mais les e-mails ne partiront pas."; fi

echo "4/5  Lancement (la première fois, la construction prend quelques minutes)"
docker compose up -d --build

echo "5/5  Attente du site en HTTPS"
i=0
until curl -fsS -m 10 "https://$DOMAINE/api/sante" >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "     Le site ne répond pas encore en HTTPS après 10 minutes. Vérifie le DNS (étape 2), puis : docker compose logs caddy app" >&2
    exit 1
  fi
  sleep 10
done
echo "     ok  https://$DOMAINE répond"
echo
sh ./verifier.sh "$DOMAINE"
