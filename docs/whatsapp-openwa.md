# WhatsApp avec OpenWA

OpenWA (https://github.com/rmyndharis/OpenWA, licence MIT) est une passerelle WhatsApp gratuite que Maketia héberge
sur son propre serveur. Chaque créateur y relie **son propre numéro** dans Réglages (code QR) : ses relances partent
de son numéro, jamais de celui d'un autre.

## Ce qui part

- Paiement non terminé ou échoué : un message avec le lien pour reprendre (en plus de l'e-mail de relance).
- Après l'achat : un merci (l'accès reste envoyé par e-mail, jamais par WhatsApp).
- Seulement aux acheteurs qui ont donné leur numéro au paiement. La page de paiement le dit sous le champ numéro.

## Garde-fous

- STOP (ou ARRÊT, DÉSINSCRIRE) : plus aucun message de ce créateur, confirmation envoyée une fois.
- 2 messages au plus par acheteur et par créateur en 30 jours.
- 5 messages par jour et par numéro la première semaine, puis `WA_DAILY_CAP` (20 par défaut).
- Pause de 20 à 45 secondes entre deux messages d'un même numéro.
- Rien si l'acheteur a fini par acheter. Rien de plus de 3 jours.
- Un message n'est jamais envoyé deux fois : il est marqué avant l'envoi, et un échec n'est pas réessayé.
- Envoi une fois par jour à 10 h (tâche planifiée `/api/cron/whatsapp`).

## Plusieurs créateurs sur le même serveur

- Une session OpenWA par créateur, nommée d'après son identifiant complet et enregistrée côté serveur.
  Le navigateur ne choisit jamais la session : code QR, état, envoi et déconnexion passent par le compte connecté.
- Un message en file part seulement de la session du créateur qui a fait la vente (vérifié au moment de l'envoi).
- Une session ne peut appartenir qu'à un compte, et un numéro relié et actif qu'à un compte (index uniques en base).
  Un numéro déjà relié ailleurs est refusé et délié, et le créateur est prévenu.
- Les événements d'OpenWA (STOP, état du numéro) sont signés avec un secret propre à chaque session.
- Numéro déconnecté : relances en pause, créateur prévenu par e-mail, les e-mails aux acheteurs continuent.
- 10 essais de liaison par heure et par créateur. Les journaux ne contiennent pas de numéro complet.

## Le risque qui reste

Ce n'est pas l'API officielle de Meta. OpenWA relie un numéro comme WhatsApp Web, et WhatsApp peut restreindre ou
bloquer ce numéro, même avec ces garde-fous. Chaque créateur le confirme avant de relier son numéro.

## Installer le serveur (une commande)

1. Un serveur Ubuntu ou Debian neuf, 2 Go de mémoire, ports 80 et 443 ouverts.
2. Dans Maketia, page Lancement, « Préparer la commande d'installation ».
3. Colle la commande sur le serveur. Elle installe Docker, OpenWA et Caddy (https automatique sur une adresse
   `<ip>.sslip.io`, ou `OPENWA_DOMAIN` si tu as un domaine), crée une clé d'accès, vérifie que tout répond, puis relie
   le serveur à Maketia. La clé est gardée chiffrée dans Maketia ; rien à copier dans Vercel.

Tant que les déploiements Vercel sont protégés (pas de domaine propre), le serveur ne peut joindre Maketia que si le
contournement pour l'automatisation est activé dans Vercel (Réglages du projet, Deployment Protection,
Protection Bypass for Automation). Avec un domaine propre, rien à faire.

Réglages facultatifs : `OPENWA_URL` et `OPENWA_API_KEY` (remplacent l'appairage), `WA_DAILY_CAP`,
`OPENWA_WEBHOOK_SECRET`. Alertes au créateur depuis un numéro Maketia : `OPENWA_SESSION` et `WHATSAPP_PROVIDER=openwa`.
