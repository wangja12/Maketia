#!/bin/sh
# Vérifie que tout marche après la mise en ligne : HTTPS, base, MCP, e-mails, DNS.
#   sh verifier.sh maketia.africa
# Chaque ligne dit ok, ou ce qui reste à faire.
set -u
D="${1:-$(grep '^DOMAINE=' "$(dirname "$0")/.env" 2>/dev/null | cut -d= -f2)}"
[ -n "$D" ] || { echo "Usage : sh verifier.sh <domaine>" >&2; exit 1; }
ok() { echo "ok      $1"; }
ko() { echo "À FAIRE $1"; }

code=$(curl -s -o /dev/null -w '%{http_code}' -m 15 "https://$D/api/sante")
[ "$code" = "200" ] && ok "site et base de données (https://$D)" || ko "le site répond $code sur /api/sante : docker compose logs app"

sante=$(curl -s -m 15 "https://$D/api/sante")
echo "$sante" | grep -q '"antivirus":true' && ok "antivirus ClamAV en marche" \
  || ko "antivirus pas encore prêt (au premier lancement il télécharge ses listes, 5 à 15 minutes) : docker compose logs antivirus"
SECRET=$(grep '^CRON_SECRET=' "$(dirname "$0")/.env" 2>/dev/null | cut -d= -f2)
if [ -n "$SECRET" ]; then
  curl -s -m 30 -H "Authorization: Bearer $SECRET" "https://$D/api/cron/analyse?test=eicar" | grep -q '"eicar_bloque":true' \
    && ok "l'antivirus bloque bien le fichier de test EICAR" || ko "l'antivirus ne bloque pas encore le fichier de test : réessaie dans 10 minutes"
fi

echo | openssl s_client -connect "$D:443" -servername "$D" 2>/dev/null | openssl x509 -noout -checkend 604800 >/dev/null 2>&1 \
  && ok "certificat HTTPS valide" || ko "certificat HTTPS absent ou bientôt expiré : docker compose logs caddy"

# Le MCP doit répondre lui-même (401 avec une fausse clé), sans page de connexion devant.
mcp=$(curl -s -m 15 -X POST -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' "https://$D/api/mcp/cle-de-test")
echo "$mcp" | grep -q '"jsonrpc"' && ok "MCP joignable par Claude et ChatGPT (https://$D/api/mcp/<clé>)" || ko "le MCP ne répond pas en JSON : vérifie que rien ne protège le site"

host=$(curl -s -m 15 "https://$D/robots.txt" | grep -i '^Host:' | tr -d '\r')
[ "$host" = "Host: https://$D" ] && ok "les liens du site utilisent https://$D" || ko "les liens utilisent « $host » : vérifie DOMAINE dans .env puis docker compose up -d --build"

nc -z -w 8 gmail-smtp-in.l.google.com 25 2>/dev/null && ok "port 25 sortant ouvert" || ko "port 25 sortant fermé : ticket au support de l'hébergeur"

IP=$(dig +short A "$D" | tail -1)
ptr=$(dig +short -x "$IP" | sed 's/\.$//')
[ "$ptr" = "mail.$D" ] && ok "reverse DNS (PTR) = mail.$D" || ko "reverse DNS = « ${ptr:-rien} », à régler sur mail.$D dans l'espace client de l'hébergeur"

dig +short MX "$D" | grep -q "mail.$D" && ok "MX" || ko "enregistrement MX vers mail.$D"
dig +short TXT "$D" | grep -q 'v=spf1' && ok "SPF" || ko "TXT SPF : v=spf1 mx -all"
dig +short TXT "_dmarc.$D" | grep -q 'v=DMARC1' && ok "DMARC" || ko "TXT _dmarc"
for s in default mail stalwart dkim s1; do
  if dig +short TXT "$s._domainkey.$D" | grep -q 'p='; then ok "DKIM ($s)"; dkim=1; break; fi
done
[ "${dkim:-0}" = 1 ] || ko "DKIM : copie l'enregistrement donné par la console du serveur de mail"

for n in www stats; do
  [ "$(dig +short A "$n.$D" | tail -1)" = "$IP" ] && ok "$n.$D" || ko "enregistrement A pour $n.$D"
done

echo
echo "À faire à la main une fois (2 minutes chacun) :"
echo "  - Google Cloud > Identifiants : ajouter https://$D/auth/google/retour"
echo "  - GeniusPay : adresse de notification https://$D/api/webhooks/geniuspay"
echo "  - Un achat test à petit prix, puis vérifier l'e-mail reçu et le téléchargement"
