# Héberger Maketia sur notre propre serveur

Tout tourne sur un seul VPS (offre visée : OuiHeberg VPS Linux 08G, 3 vCPU, 8 Go, 50 Go NVMe).
Le site, la base Postgres, les fichiers vendus, les e-mails et les tâches planifiées sont dans Docker.
Vercel, Neon, Vercel Blob et Resend ne sont plus nécessaires.

| Service | Rôle | Ouvert sur Internet |
|---|---|---|
| `app` | le site Maketia (Next.js) | non, derrière Caddy |
| `db` | Postgres 17 | non |
| `caddy` | HTTPS automatique | 80, 443 |
| `mail` | serveur de mail Stalwart (envoi, DKIM, boîtes) | 25, 465, 587, 993 |
| `taches` | relances, optimisation, résumé, versements | non |

## Avant de commander

1. Demander au support OuiHeberg si le **port 25 sortant** est ouvert sur le VPS, ou comment le faire ouvrir.
   Sans lui, nos e-mails ne partent pas.
2. Avoir un nom de domaine (par exemple `maketia.com`).

## 1. Préparer le serveur (une fois)

1. Commander le VPS avec **Debian 12** ou **Ubuntu 24.04**, et y ajouter ta clé SSH.
2. Dans l'espace client OuiHeberg, régler le **PTR (reverse DNS)** de l'IPv4 sur `mail.<domaine>`.
3. Se connecter en root et lancer :
   ```sh
   sh installer-serveur.sh
   ```
   Le script crée l'utilisateur `maketia`, n'accepte plus que les clés SSH, refuse root, active le pare-feu,
   fail2ban, les mises à jour de sécurité automatiques, et installe Docker.
4. Se reconnecter : `ssh maketia@<ip>`.

## 2. Les DNS du domaine

| Type | Nom | Valeur |
|---|---|---|
| A | `@` | IPv4 du VPS |
| A | `www` | IPv4 du VPS |
| A | `mail` | IPv4 du VPS |
| AAAA | `@`, `www`, `mail` | IPv6 du VPS |
| MX | `@` | `mail.<domaine>` (priorité 10) |
| TXT | `@` | `v=spf1 mx -all` |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:postmaster@<domaine>` |
| TXT | (DKIM) | donné par la console Stalwart, étape 4 |

## 3. Lancer Maketia

```sh
cd /opt/maketia
git clone https://github.com/wangja12/Maketia.git .
cd deploy
cp env.exemple .env
nano .env          # remplir ; chaque secret : openssl rand -hex 32
chmod 600 .env
docker compose up -d --build
```

Au démarrage, le site applique le schéma de la base tout seul.

## 4. Le serveur de mail

1. Ouvrir un tunnel depuis ton ordinateur : `ssh -L 8080:127.0.0.1:8080 maketia@<ip>`,
   puis aller sur `http://localhost:8080`. Le mot de passe admin du premier démarrage est dans
   `docker compose logs mail`.
2. Régler le nom d'hôte `mail.<domaine>`, le certificat TLS par ACME (défi HTTP-01, Caddy le laisse passer),
   ajouter le domaine, et créer le compte `noreply@<domaine>` avec le mot de passe mis dans `SMTP_PASSWORD`.
3. Copier l'enregistrement DKIM proposé dans les DNS.
4. Vérifier avec un envoi vers une adresse Gmail : l'e-mail doit arriver en boîte de réception,
   avec « SPF pass », « DKIM pass », « DMARC pass » dans « Afficher l'original ».

Une adresse IP neuve envoie d'abord peu : les premiers jours, Gmail et Outlook peuvent classer en spam.

## 5. Sauvegardes (chaque nuit)

```sh
sudo crontab -e
30 2 * * * RCLONE_DEST=<destination> /opt/maketia/deploy/sauvegarde.sh >> /var/log/maketia-sauvegarde.log 2>&1
```

La base, les fichiers vendus et les e-mails sont gardés 14 jours sur le serveur, et copiés ailleurs
avec `rclone` (configurer une destination une fois avec `rclone config` : un stockage S3, Google Drive…).
Une sauvegarde qui reste sur le même serveur ne protège pas d'une panne du serveur.

Restaurer la base : `gunzip -c base-AAAA-MM-JJ.sql.gz | docker compose exec -T db psql -U maketia -d maketia`.

## 6. Mettre à jour

```sh
cd /opt/maketia && git pull && cd deploy && docker compose up -d --build
```

## Ce qui protège le serveur

- SSH par clé seulement, pas de root, 3 essais, IP bannie 1 h après 5 échecs (fail2ban).
- Pare-feu : seuls SSH, web et mail sont ouverts. Postgres et la console mail ne sont joignables que de l'intérieur.
- HTTPS partout (Caddy, Let's Encrypt), en-têtes de sécurité, HSTS.
- Le site tourne sans droits root, en lecture seule, sans élévation de privilèges.
- Mises à jour de sécurité du système automatiques ; images Docker à mettre à jour avec la commande de l'étape 6.
- Secrets uniquement dans `deploy/.env` (droits 600), jamais dans le dépôt public.
- Fichiers vendus hors du dossier public, servis seulement par un lien signé de 5 minutes et un nombre de téléchargements limité.


## Mesure d'audience et Google Search Console

- Ajoute un enregistrement DNS `A` pour `stats.<ton domaine>` vers l'IP du serveur, puis ouvre `https://stats.<ton domaine>`.
  Connecte-toi avec `admin` / `umami`, change ce mot de passe tout de suite, ajoute le site et copie son identifiant dans
  `UMAMI_WEBSITE_ID` du fichier `.env`. Le script ne se charge que chez les visiteurs qui acceptent le bandeau.
- Google Search Console : ajoute la propriété `https://<ton domaine>`, choisis la méthode « balise HTML », copie le code
  (la valeur de `content`) dans `GOOGLE_SITE_VERIFICATION`, relance `docker compose up -d`, clique sur « Valider »,
  puis envoie le plan du site `https://<ton domaine>/sitemap.xml` dans le menu « Sitemaps ».
- La sauvegarde de chaque nuit est installée automatiquement ; le journal est dans `/var/log/maketia-sauvegarde.log`.
