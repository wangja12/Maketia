# Alertes WhatsApp avec OpenWA

OpenWA (https://github.com/rmyndharis/OpenWA, licence MIT) est une passerelle WhatsApp gratuite que tu héberges
toi-même. Maketia s'en sert seulement pour prévenir un créateur qui l'a demandé (vente, versement, décision à prendre),
sur son propre numéro. Elle n'écrit jamais aux acheteurs : leurs relances restent par e-mail.

## À savoir avant

- Ce n'est pas l'API officielle de Meta. OpenWA relie un numéro comme WhatsApp Web, et WhatsApp peut restreindre ou
  bloquer ce numéro. Utilise un numéro dédié à Maketia, jamais ton numéro personnel ni celui de ton entreprise.
- Les e-mails et Telegram continuent de partir : WhatsApp n'est qu'un canal en plus.
- Pour un envoi officiel plus tard, il suffit de régler les variables Meta : Maketia les prend en priorité.

## Héberger OpenWA

Vercel ne peut pas le faire tourner (il faut un programme allumé en permanence avec un navigateur Chromium).
Il faut un petit serveur (VPS) avec Docker, environ 1 Go de mémoire libre.

1. Sur le serveur : `git clone https://github.com/rmyndharis/OpenWA.git && cd OpenWA && docker compose up -d`.
2. Mets le serveur derrière une adresse en https (par exemple `wa.ton-domaine.com` avec Caddy ou Nginx et Let's Encrypt).
   Maketia refuse une adresse en http, car la clé partirait en clair.
3. Ouvre le tableau de bord OpenWA, crée une session (par exemple `maketia`) et scanne le code QR avec le téléphone
   du numéro dédié.
4. Crée une clé API « operator » limitée à cette session.
5. Dans Vercel (ou le `.env` du serveur Maketia) : `OPENWA_URL`, `OPENWA_API_KEY`, `OPENWA_SESSION`,
   et `WHATSAPP_PROVIDER=openwa` si tu veux forcer OpenWA.
6. Dans OpenWA, active `SEND_PACING_ENABLED=true` pour limiter le nombre de messages par jour.

Ensuite, dans Réglages, chaque créateur peut cocher « Recevoir mes ventes et décisions sur WhatsApp ».
