#!/usr/bin/env bash
# Installe la passerelle WhatsApp OpenWA de Maketia sur un serveur Ubuntu ou Debian neuf, puis la relie à Maketia.
# À lancer une seule fois, avec la commande copiée depuis Maketia (page Lancement) :
#   curl -fsSL https://<maketia>/openwa/install.sh | sudo bash -s -- <lien d'appairage>
# Ce que fait le script : installe Docker, OpenWA (image officielle) et Caddy (https automatique), crée une clé
# d'accès aléatoire qui ne quitte le serveur que vers Maketia, vérifie que tout répond, et relie le serveur à Maketia.
# On peut le relancer sans risque : il garde la clé et les numéros déjà reliés.
set -euo pipefail

PAIR_URL="${1:-}"
DIR=/opt/maketia-openwa

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nErreur : %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "lance la commande avec sudo."
case "$PAIR_URL" in
  https://*/api/openwa/pair/*) ;;
  *) die "lien d'appairage manquant. Copie la commande entière depuis Maketia, page Lancement." ;;
esac
command -v apt-get >/dev/null || die "ce script est fait pour Ubuntu ou Debian."

say "Outils de base"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y -q >/dev/null
apt-get install -y -q ca-certificates curl git openssl >/dev/null

if ! command -v docker >/dev/null; then
  say "Docker"
  curl -fsSL https://get.docker.com | sh >/dev/null
fi
docker compose version >/dev/null 2>&1 || die "Docker Compose est introuvable après l'installation de Docker."

# Oracle Cloud (offre gratuite) : son image Ubuntu bloque les ports 80 et 443 dans le pare-feu du système.
if command -v iptables >/dev/null && iptables -S INPUT 2>/dev/null | grep -q -- "-j REJECT"; then
  say "Ouverture des ports 80 et 443"
  for p in 443 80; do
    iptables -C INPUT -p tcp --dport "$p" -m state --state NEW -j ACCEPT 2>/dev/null \
      || iptables -I INPUT 1 -p tcp --dport "$p" -m state --state NEW -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null; then netfilter-persistent save >/dev/null 2>&1 || true; fi
fi

say "Adresse du serveur"
IP="$(curl -fsS4 --max-time 10 https://api.ipify.org || true)"
[ -n "${IP:-}" ] || IP="$(hostname -I | awk '{print $1}')"
[[ "$IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "adresse IP publique introuvable."
DOMAIN="${OPENWA_DOMAIN:-${IP//./-}.sslip.io}"
echo "Adresse : https://$DOMAIN"

mkdir -p "$DIR"
cd "$DIR"
if [ ! -d openwa/.git ]; then
  say "OpenWA"
  git clone -q --depth 1 https://github.com/rmyndharis/OpenWA.git openwa
fi
if [ ! -s api-key ]; then
  umask 077
  printf 'mk_%s' "$(openssl rand -hex 32)" > api-key
fi
KEY="$(cat api-key)"

cd openwa
umask 077
cat > .env <<ENV
NODE_ENV=production
TZ=Africa/Abidjan
API_MASTER_KEY=$KEY
ENGINE_TYPE=whatsapp-web.js
AUTO_START_SESSIONS=true
SEND_PACING_ENABLED=true
ENV
umask 022
cat > Caddyfile <<CADDY
$DOMAIN {
	encode gzip
	reverse_proxy openwa-api:2785
}
CADDY
cat > docker-compose.override.yml <<'YAML'
services:
  openwa-api:
    image: ghcr.io/rmyndharis/openwa:latest
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
    networks:
      - openwa-network
    depends_on:
      - openwa-api
volumes:
  caddy-data: {}
YAML

say "Démarrage (quelques minutes la première fois)"
docker compose pull -q openwa-api caddy
docker compose up -d --no-build openwa-api caddy

say "Vérification"
ok=""
for _ in $(seq 1 60); do
  if curl -fsS --max-time 5 "https://$DOMAIN/api/health/live" >/dev/null 2>&1; then ok=1; break; fi
  sleep 5
done
[ -n "$ok" ] || die "OpenWA ne répond pas sur https://$DOMAIN (ports 80 et 443 ouverts ?). Relance le script après avoir vérifié."
curl -fsS --max-time 10 -H "X-API-Key: $KEY" "https://$DOMAIN/api/sessions" >/dev/null || die "OpenWA refuse la clé d'accès."

say "Liaison avec Maketia"
code="$(curl -sS -o /tmp/maketia-pair.txt -w '%{http_code}' --max-time 30 -X POST "$PAIR_URL" \
  -H 'Content-Type: application/json' \
  --data "{\"url\":\"https://$DOMAIN\",\"apiKey\":\"$KEY\"}")" || code=000
if [ "$code" != "200" ]; then
  cat /tmp/maketia-pair.txt 2>/dev/null || true
  rm -f /tmp/maketia-pair.txt
  die "Maketia a refusé la liaison (code $code). Le lien d'appairage a peut-être expiré : génères-en un nouveau dans Maketia et relance."
fi
rm -f /tmp/maketia-pair.txt

say "C'est prêt"
echo "OpenWA tourne sur https://$DOMAIN et il est relié à Maketia."
echo "Les créateurs peuvent maintenant relier leur WhatsApp dans Réglages."
