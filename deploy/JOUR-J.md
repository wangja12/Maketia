# Jour J : mettre Maketia en ligne sur ton domaine

Tout est prêt dans le code. Le jour J, tu lances deux commandes et tu fais quelques réglages chez Google et GeniusPay.
Compte environ **30 minutes de ton temps**, plus des attentes qui ne dépendent pas de toi (voir en bas).

## À faire dès maintenant (avant d'avoir le domaine)

1. **Serveur** : prends un serveur de **4 Go de mémoire au minimum** (8 Go conseillés), Ubuntu 24.04.
   L'antivirus à lui seul utilise 1,2 à 2,4 Go.
2. **Port 25** : écris au support de l'hébergeur pour demander l'ouverture du port 25 sortant
   (sans lui, les e-mails ne partent pas). C'est souvent un ticket de un à trois jours.
3. **Reverse DNS (PTR)** : demande-leur aussi, ou règle dans l'espace client, `mail.ton-domaine` pour l'adresse IP du serveur.
4. **MalwareBazaar** (facultatif, gratuit) : crée une clé sur auth.abuse.ch. Tu la colleras toi-même dans `.env`.

## Le jour J

1. **DNS**, chez le vendeur du domaine (remplace IP par celle du serveur) :

   | Type | Nom | Valeur |
   |---|---|---|
   | A | @ | IP |
   | A | www | IP |
   | A | mail | IP |
   | A | stats | IP |
   | MX | @ | mail.ton-domaine (priorité 10) |
   | TXT | @ | `v=spf1 mx -all` |
   | TXT | _dmarc | `v=DMARC1; p=quarantine; rua=mailto:postmaster@ton-domaine` |

2. **Serveur** (connecté en SSH) :

   ```sh
   curl -fsSLO https://raw.githubusercontent.com/wangja12/Maketia/feat/saas-v1/deploy/installer-serveur.sh
   sudo sh installer-serveur.sh
   sudo -iu maketia
   git clone -b feat/saas-v1 https://github.com/wangja12/Maketia.git /opt/maketia
   cd /opt/maketia/deploy
   sh jour-j.sh ton-domaine.com ton@email.com
   ```

   (Remplace `feat/saas-v1` par `main` une fois la branche fusionnée.)

   `jour-j.sh` remplit `.env` (mots de passe générés, jamais affichés), vérifie le DNS et le port 25,
   lance tout (site, base, antivirus, mail, statistiques), attend le HTTPS, puis lance `verifier.sh`.
   Chaque ligne dit **ok** ou **À FAIRE** avec la marche à suivre.

3. **Clés à coller dans `.env`** (avec `nano .env`, jamais dans une discussion) :
   GeniusPay, Google (connexion), Gemini, MalwareBazaar, pixels.
   Puis : `docker compose up -d`.

4. **Réglages extérieurs** (2 minutes chacun) :
   - Google Cloud › Identifiants : ajoute `https://ton-domaine/auth/google/retour`.
   - GeniusPay : adresse de notification `https://ton-domaine/api/webhooks/geniuspay`.
   - Console du mail (tunnel SSH vers le port 8080) : crée l'adresse `noreply@ton-domaine` avec le mot de passe `SMTP_PASSWORD` de `.env`, puis copie l'enregistrement DKIM dans ton DNS.

5. **Vérification finale** : `sh verifier.sh` doit tout dire **ok**. Puis un achat test à petit prix,
   et dans Claude : Personnaliser › Connecteurs › ajoute `https://ton-domaine/api/mcp/<ta clé>`.

## Ce qui ne tient pas en 10 minutes

- **DNS** : de quelques minutes à quelques heures pour être vu partout. Le HTTPS arrive tout seul dès que c'est bon.
- **Port 25** : dépend du support de l'hébergeur (d'où la demande dès maintenant).
- **Antivirus** : au tout premier lancement, il télécharge ses listes de virus (5 à 15 minutes).
  Pendant ce temps, les logiciels envoyés restent « en analyse », puis passent tout seuls.
- **Réputation des e-mails** : les premiers jours, quelques messages peuvent arriver en spam, le temps que Gmail connaisse le domaine.
- **Données de Vercel** : on part d'une base neuve. Pour reprendre des données de Neon, il faudra la même `ENCRYPTION_KEY`.

## Sécurité des fichiers vendus

- Les fichiers sont stockés hors du site, jamais exécutés, et sortent seulement en téléchargement.
- Chaque fichier passe à l'antivirus ClamAV à l'envoi ; un logiciel ou une archive n'est téléchargeable qu'une fois trouvé sain.
- Tous les fichiers sont réanalysés chaque semaine ; un fichier devenu suspect est mis en quarantaine et le produit retiré de la vente.
- Les signalements d'acheteurs arrivent par e-mail ; tu décides sur `https://ton-domaine/tableau-de-bord/securite`.
