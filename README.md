# Maketia

Maketia vend des produits digitaux et des formations vidéo en francs CFA. Le créateur dépose son contenu, l'IA écrit la page de vente,
l'acheteur paie en Wave, Orange Money, MTN ou carte (via Paystack), et l'accès est livré automatiquement. La plateforme mesure ensuite
chaque page, teste plusieurs versions et propose des corrections au créateur.

## Ce qui est construit

| Pilier du blueprint | Dans le code |
| --- | --- |
| Produits téléchargeables | Stockage privé Vercel Blob, liens de téléchargement signés qui expirent (24 h par défaut), nombre de téléchargements limité par achat |
| Formations et espace membre | Modules et leçons, envoi direct des vidéos vers Mux, lecture signée, e-mail de l'élève en surimpression mobile, suivi de progression |
| Concevoir | Pages de vente écrites par l'API Gemini de Google selon 1 à 3 angles (problème, transformation, démonstration), relues et modifiables ; offre complémentaire (order bump) |
| Déclencher | Paiement GeniusPay en FCFA (Wave, Orange Money, MTN, Moov et carte), Paystack en option ; webhook signé et reconfirmé, livraison immédiate par e-mail et page d'accès |
| Routage A/B | Répartition déterministe par visiteur (50/50 ou 33/33/34), aperçu de chaque variante |
| Valider | Visites, profondeur de lecture (25/50/75/100 %), clics, paiements commencés, ventes, panier moyen, abandon au paiement, par variante et par source |
| Alerter | Alerte à chaque vente et résumé du jour par e-mail et Telegram ; décisions à prendre avec réponse « OUI code » ou « NON code » |
| Corriger | Coupure des variantes perdantes au seuil statistique (test z, 95 %, au moins 300 visites par variante) ; propositions : nouvelle accroche testée, réduction de relance, baisse du prix de l'offre complémentaire, offre de coaching |
| Sauvetage des ventes | Relance automatique par e-mail 30 minutes après un paiement non terminé, une seule fois, avec réduction de 10 % pendant 24 h si le créateur l'a acceptée |

Règle de conduite de l'optimisation : seule la coupure d'une variante perdante peut s'appliquer seule, et seulement si le créateur a activé
le pilote automatique. Tout changement de prix, de texte ou d'offre attend son OUI.

Pas encore construit : transcription et chapitres automatiques des vidéos, alertes WhatsApp, upsell en un clic après l'achat, paiement en
plusieurs fois, domaines personnalisés, tarif à la performance.

## Prestataire de paiement

Par défaut, Maketia encaisse avec **GeniusPay** (Abidjan) dès que `GENIUSPAY_API_KEY` et `GENIUSPAY_SECRET_KEY` sont réglés : page de
paiement hébergée Wave, Orange Money, MTN, Moov et carte, webhook `/api/webhooks/geniuspay` signé (HMAC-SHA256) puis reconfirmé
auprès de l'API. GeniusPay n'a pas de partage automatique vers le créateur : l'argent arrive sur le compte de la plateforme. Il sert
donc au propriétaire, et aux autres créateurs seulement avec `ALLOW_THIRD_PARTY_COLLECTION=true` (cadre légal BCEAO validé), avec
versements hebdomadaires par l'API Payout de GeniusPay (`GENIUSPAY_PAYOUT_WALLET_ID`). GeniusPay se présente comme un service
d'intégration technique, pas comme un établissement de paiement agréé : à faire valider par un juriste. Paystack reste disponible
avec `PAYMENT_PROVIDER=paystack`.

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

Prérequis : Node 22.18 ou plus récent, un projet Vercel avec une base Neon et un stockage Blob, GeniusPay (clés sandbox), Mux, Resend, une clé API Gemini (Google AI Studio) et un bot Telegram.

```bash
npm install
cp .env.example .env.local   # puis remplis les valeurs
npm run dev
```

1. **Base Neon** : dans Vercel, onglet Storage du projet, crée une base Neon (offre gratuite) et relie-la au projet. Vercel remplit
   `DATABASE_URL`. Le schéma (`db/schema.sql`) s'applique tout seul à chaque déploiement ; en local, `npm run db:migrate`.
2. **Stockage des fichiers** : dans le même onglet, un stockage Blob privé relié au projet remplit `BLOB_READ_WRITE_TOKEN`.
3. **Connexion et propriétaire** : `SESSION_SECRET` se génère avec `openssl rand -base64 32`. Mets ton adresse dans `OWNER_EMAIL` :
   à ta première connexion, ton compte devient le propriétaire de la plateforme. La connexion se fait par un lien envoyé par e-mail
   (Resend), valable 15 minutes, sans mot de passe, ou avec Google.
   Pour Google : dans Google Cloud Console, crée un ID client OAuth de type « Application Web », ajoute l'URI de redirection
   `https://ton-domaine/auth/google/retour`, puis mets `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` dans Vercel.
4. **Paystack** : mets la clé secrète dans `PAYSTACK_SECRET_KEY` et l'adresse du webhook sur `https://ton-domaine/api/webhooks/paystack`.
5. **Mux** : crée un jeton d'accès (Mux Video), une clé de signature (Signing Keys) et un webhook vers `https://ton-domaine/api/webhooks/mux`.
6. **Telegram** : crée un bot avec @BotFather, puis déclare le webhook :
   `curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://ton-domaine/api/webhooks/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>"`
7. **Secrets internes** : `DOWNLOAD_TOKEN_SECRET`, `ENCRYPTION_KEY` et `CRON_SECRET` se génèrent avec `openssl rand -base64 32`.
8. **Vercel** : le projet `maketia` est relié au dépôt. Copie les variables d'environnement, puis déploie. Les tâches de `vercel.json`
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
- `src/lib/services/` : GeniusPay, Paystack, Mux, Resend, Telegram, API Gemini, livraison, relances, optimisation.
- `src/app/` : pages et routes Next.js (tableau de bord créateur, page de vente publique, paiement, espace membre, webhooks, tâches planifiées).
- `src/lib/db/` : accès à Neon ; `src/lib/auth/` : connexion par lien e-mail et session signée.
- `db/schema.sql` : schéma de la base, rejoué à chaque déploiement par `scripts/migrate.mjs`.

La base n'a pas de sécurité par ligne : chaque requête qui touche aux données d'un créateur ou d'un acheteur filtre elle-même sur la
personne connectée (identifiant du créateur, ou adresse e-mail vérifiée de l'acheteur).

## Héberger sur notre propre serveur

Le même code tourne aussi hors de Vercel, sur un VPS : Postgres dans Docker, fichiers sur le disque,
e-mails par notre serveur de mail. Le guide pas à pas et les réglages de sécurité sont dans
[deploy/LISEZMOI.md](deploy/LISEZMOI.md).
