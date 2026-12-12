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

## Encaissement : le créateur donne seulement son numéro

Le créateur n'a besoin d'aucune compétence technique : dans ses réglages, il saisit son nom, son opérateur (Wave, Orange Money, MTN,
Moov) et son numéro. Maketia fait le reste.

- **Mode `subaccount` (par défaut)** : Maketia crée pour lui un compte secondaire chez Paystack, relié à son numéro Mobile Money. À chaque
  vente, Paystack (prestataire agréé) encaisse, garde la commission Maketia et verse lui-même la part du créateur sur son numéro.
  Maketia ne détient jamais l'argent des créateurs. S'active avec `ALLOW_PAYSTACK_SUBACCOUNTS=true`, une fois que Paystack a confirmé
  que les comptes secondaires avec versement Mobile Money sont ouverts pour ton compte en Côte d'Ivoire.
- **Mode `platform`** : le compte Paystack de la plateforme encaisse. Toujours permis pour le propriétaire. Pour les autres créateurs,
  seulement si `ALLOW_THIRD_PARTY_COLLECTION=true` : la plateforme reverse alors chaque lundi les gains de plus de 72 h par l'API Wave
  Payout (`WAVE_PAYOUT_API_KEY`), et marque « à faire à la main » les autres opérateurs. Encaisser puis reverser l'argent d'autrui est un
  service de paiement réservé aux établissements agréés par la BCEAO (Instruction n° 001-01-2024, articles 9, 11 et 19) : n'active ce
  mode qu'avec un agrément ou un partenariat validé par un juriste.
- **Mode `own_account` (option avancée)** : un créateur qui a déjà un compte Paystack peut y relier sa propre clé.

Tant qu'aucun mode n'est ouvert pour un créateur, son numéro est enregistré et ses pages affichent « paiement bientôt ouvert ».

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
7. **Vercel** : le projet `maketia` est relié au dépôt. Copie les variables d'environnement, puis déploie. Les tâches de `vercel.json`
   tournent une fois par jour (limite du plan gratuit). La relance toutes les 15 minutes et l'optimisation toutes les heures passent par
   GitHub Actions (`.github/workflows/taches-planifiees.yml`), gratuit sur un dépôt public : ajoute le secret `MAKETIA_CRON_SECRET` et la
   variable `MAKETIA_URL` dans les réglages du dépôt.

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
