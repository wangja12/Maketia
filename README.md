# Maketia

Maketia vend des produits digitaux et des formations vidéo en francs CFA. Le créateur dépose son contenu, l'IA écrit la page de vente,
l'acheteur paie en Wave, Orange Money, MTN ou carte (via Paystack), et l'accès est livré automatiquement. La plateforme mesure ensuite
chaque page, teste plusieurs versions et propose des corrections au créateur.

## Ce qui est construit

| Pilier du blueprint | Dans le code |
| --- | --- |
| Produits téléchargeables | Stockage privé Supabase, liens de téléchargement signés qui expirent (24 h par défaut), nombre de téléchargements limité par achat |
| Formations et espace membre | Modules et leçons, envoi direct des vidéos vers Mux, lecture signée, e-mail de l'élève en surimpression mobile, suivi de progression |
| Concevoir | Pages de vente écrites par l'API Claude selon 1 à 3 angles (problème, transformation, démonstration), relues et modifiables ; offre complémentaire (order bump) |
| Déclencher | Paiement Paystack en FCFA (Mobile Money et carte), webhook signé et reconfirmé, livraison immédiate par e-mail et page d'accès |
| Routage A/B | Répartition déterministe par visiteur (50/50 ou 33/33/34), aperçu de chaque variante |
| Valider | Visites, profondeur de lecture (25/50/75/100 %), clics, paiements commencés, ventes, panier moyen, abandon au paiement, par variante et par source |
| Alerter | Alerte à chaque vente et résumé du jour par e-mail et Telegram ; décisions à prendre avec réponse « OUI code » ou « NON code » |
| Corriger | Coupure des variantes perdantes au seuil statistique (test z, 95 %, au moins 300 visites par variante) ; propositions : nouvelle accroche testée, réduction de relance, baisse du prix de l'offre complémentaire, offre de coaching |
| Sauvetage des ventes | Relance automatique par e-mail 30 minutes après un paiement non terminé, une seule fois, avec réduction de 10 % pendant 24 h si le créateur l'a acceptée |

Règle de conduite de l'optimisation : seule la coupure d'une variante perdante peut s'appliquer seule, et seulement si le créateur a activé
le pilote automatique. Tout changement de prix, de texte ou d'offre attend son OUI.

Pas encore construit : transcription et chapitres automatiques des vidéos, alertes WhatsApp, upsell en un clic après l'achat, paiement en
plusieurs fois, domaines personnalisés, tarif à la performance.

## Conformité : qui encaisse l'argent

Encaisser l'argent des acheteurs pour le compte d'autres créateurs, puis le leur reverser, est un service de paiement réservé aux
établissements agréés par la BCEAO (Instruction n° 001-01-2024, articles 9, 11 et 19). Le code applique donc trois modes, par créateur :

- `platform` : le compte Paystack de la plateforme encaisse. Réservé au propriétaire de la plateforme (`is_platform_owner`), sauf si
  `ALLOW_THIRD_PARTY_COLLECTION=true`.
- `own_account` (par défaut) : le créateur relie son propre compte Paystack ; l'argent arrive directement chez lui. Sa clé est chiffrée
  (AES-256-GCM) et n'est jamais renvoyée au navigateur.
- `subaccount` : partage automatique Paystack vers le compte secondaire du créateur, bloqué tant que `ALLOW_PAYSTACK_SUBACCOUNTS` n'est pas
  à `true` (à activer quand Paystack a confirmé la fonction en Côte d'Ivoire).

Fais valider ce schéma par un juriste avant d'ouvrir la plateforme à d'autres créateurs.

## Installer

Prérequis : Node 22.18 ou plus récent, un compte Supabase, Paystack (mode test), Mux, Resend, une clé API Claude et un bot Telegram.

```bash
npm install
cp .env.example .env.local   # puis remplis les valeurs
npm run dev
```

1. **Supabase** : crée un projet, puis exécute `supabase/migrations/0001_init.sql` dans l'éditeur SQL. Dans Authentication > URL
   Configuration, ajoute `https://ton-domaine/auth/callback` aux adresses de redirection.
2. **Toi comme propriétaire** : connecte-toi une première fois, puis dans l'éditeur SQL :
   `update profiles set is_platform_owner = true, payment_mode = 'platform' where email = 'ton@email';`
3. **Paystack** : mets la clé secrète dans `PAYSTACK_SECRET_KEY` et l'adresse du webhook sur `https://ton-domaine/api/webhooks/paystack`.
4. **Mux** : crée un jeton d'accès (Mux Video), une clé de signature (Signing Keys) et un webhook vers `https://ton-domaine/api/webhooks/mux`.
5. **Telegram** : crée un bot avec @BotFather, puis déclare le webhook :
   `curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://ton-domaine/api/webhooks/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>"`
6. **Secrets internes** : `DOWNLOAD_TOKEN_SECRET`, `ENCRYPTION_KEY` et `CRON_SECRET` se génèrent avec `openssl rand -base64 32`.
7. **Vercel** : importe le dépôt, copie les variables d'environnement, et déploie. Les tâches planifiées sont dans `vercel.json`
   (relance toutes les 15 minutes, optimisation toutes les heures, résumé à 20 h). Le plan gratuit n'autorise qu'une tâche par jour :
   le plan Pro est nécessaire pour ces fréquences.

Aucune clé ne doit être écrite dans le dépôt : il est public.

## Tester

```bash
npm test        # moteur : montants, A/B, statistiques, liens signés, signatures Paystack et Mux, relances, propositions, garde-fous IA
npm run typecheck
```

Parcours à vérifier en mode test Paystack : créer un produit, générer deux pages, publier, acheter avec la carte de test Paystack,
recevoir l'e-mail d'accès, télécharger le fichier, puis lancer `/api/cron/optimize` avec l'en-tête `Authorization: Bearer <CRON_SECRET>`.

## Organisation du code

- `src/lib/core/` : logique pure, sans dépendance, testée (`tests/core.test.ts`).
- `src/lib/services/` : Paystack, Mux, Resend, Telegram, API Claude, livraison, relances, optimisation.
- `src/app/` : pages et routes Next.js (tableau de bord créateur, page de vente publique, paiement, espace membre, webhooks, tâches planifiées).
- `supabase/migrations/` : schéma, sécurité par ligne et stockage.
