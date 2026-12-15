# WhatsApp avec OpenWA

OpenWA (https://github.com/rmyndharis/OpenWA, licence MIT) est une passerelle WhatsApp gratuite que Maketia héberge
sur son propre serveur. Maketia s'en sert de deux façons :

1. **Relances des acheteurs, depuis le numéro du créateur.** Chaque créateur relie son propre numéro dans Réglages
   (code QR). Ses acheteurs qui cochent la case au paiement reçoivent de sa part : un message si le paiement ne va pas
   au bout (non terminé ou échoué), et un merci après l'achat.
2. **Alertes au créateur** (vente, versement, décision), depuis un numéro de Maketia (`OPENWA_SESSION`), facultatif.

## Garde-fous

- Case décochée par défaut au paiement, visible seulement si l'acheteur donne son numéro et si le créateur a relié le sien.
- Réponse STOP (ou ARRÊT, DÉSINSCRIRE) : plus aucun message de ce créateur, confirmation envoyée une fois.
- 2 messages au plus par acheteur et par créateur en 30 jours.
- Plafond par numéro de créateur : 5 messages par jour la première semaine, puis `WA_DAILY_CAP` (20 par défaut).
- Pause de 20 à 45 secondes, jamais régulière, entre deux messages d'un même numéro.
- Pas de relance si l'acheteur a fini par acheter. Messages en file depuis plus de 3 jours abandonnés.
- L'e-mail part toujours : WhatsApp vient en plus.
- Les messages partent une fois par jour, à 10 h (heure d'Abidjan), par la tâche planifiée `/api/cron/whatsapp`.

## Le risque qui reste

Ce n'est pas l'API officielle de Meta. OpenWA relie un numéro comme WhatsApp Web, et WhatsApp peut restreindre ou
bloquer ce numéro, même avec ces garde-fous. Chaque créateur le confirme avant de relier son numéro. Conseille-leur un
numéro réservé à leurs ventes.

## Héberger OpenWA

Vercel ne peut pas le faire tourner (il faut un programme allumé en permanence avec un navigateur Chromium par numéro
relié, environ 300 à 500 Mo de mémoire chacun). Il faut un serveur (VPS) avec Docker. Compte 2 Go pour quelques
créateurs, plus si beaucoup relient leur numéro.

1. Sur le serveur : `git clone https://github.com/rmyndharis/OpenWA.git && cd OpenWA && docker compose up -d`.
2. Mets-le derrière une adresse en https (par exemple `wa.ton-domaine.com`, avec Caddy ou Nginx et Let's Encrypt).
   Maketia refuse une adresse en http.
3. Dans le tableau de bord OpenWA, crée une clé API **admin** (elle sert à créer une session par créateur).
4. Dans Vercel (ou le `.env` du serveur Maketia) : `OPENWA_URL`, `OPENWA_API_KEY`, et si tu veux `WA_DAILY_CAP`
   et `OPENWA_WEBHOOK_SECRET` (sinon le secret des liens de téléchargement sert à signer les événements).
5. Dans OpenWA : `SEND_PACING_ENABLED=true` pour une limite de plus côté passerelle.
6. Facultatif, pour les alertes au créateur depuis un numéro Maketia : crée une session, scanne le code QR, puis
   `OPENWA_SESSION` et `WHATSAPP_PROVIDER=openwa`.
