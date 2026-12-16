# Services gratuits utiles à Maketia (tirés de free-for-dev)

Source : https://github.com/ripienaar/free-for-dev. Classés par valeur pour Maketia, puis par effort.
Chaque service demande un compte à ton nom : rien n'est ouvert pour toi.

| # | Service | À quoi il sert pour Maketia | État dans Maketia | Ce qu'il te faut |
|---|---------|-----------------------------|-------------------|------------------|
| 1 | Oracle Cloud, offre « Always Free » | Héberger OpenWA gratuitement : jusqu'à 4 cœurs ARM et 24 Go de mémoire | Le script `openwa/install.sh` marche dessus (ports ouverts tout seul) | Compte Oracle (carte demandée pour vérifier, non débitée), une VM Ubuntu ARM, ports 80 et 443 ouverts dans la « security list » |
| 2 | cron-job.org | Lancer les relances (e-mail et WhatsApp) toutes les heures au lieu d'une fois par jour (limite de Vercel gratuit) | Prêt : appeler `/api/cron/recovery` puis `/api/cron/whatsapp` avec l'en-tête `Authorization: Bearer <CRON_SECRET>` | Compte cron-job.org, deux tâches |
| 3 | Brevo (300 e-mails par jour) ou Resend (100 par jour) | Envoyer les e-mails : accès, reçus, relances | Déjà branché : SMTP (Brevo) ou `RESEND_API_KEY` | Compte, domaine d'envoi vérifié, puis `SMTP_*` ou `RESEND_API_KEY` et `EMAIL_FROM` |
| 4 | Sentry, GlitchTip ou Bugsink | Être prévenu d'une erreur du site avant qu'un créateur ne s'en plaigne | Branché : `SENTRY_DSN` (e-mails et numéros masqués avant l'envoi) | Compte, un projet, son DSN |
| 5 | UptimeRobot ou Better Stack | Alerte si le site ou la passerelle WhatsApp tombe | Prêt : surveiller `/api/sante` (Maketia) et `/api/health/live` (OpenWA) | Compte, deux sondes |
| 6 | healthchecks.io | Alerte si une tâche planifiée (relances, versements…) ne tourne plus ou échoue | Branché : `HC_PING_KEY` (les tâches se créent toutes seules) | Compte, une « ping key » de projet |
| 7 | Cloudflare Turnstile | Bloquer les robots au paiement, sans image à cliquer pour les vrais acheteurs | Branché : `NEXT_PUBLIC_TURNSTILE_SITE_KEY` et `TURNSTILE_SECRET_KEY` | Compte Cloudflare, un widget Turnstile |
| 9 | OpenRouter (modèles gratuits) | Si le quota gratuit de Gemini est atteint, l'IA de Maketia continue d'écrire les pages par un modèle gratuit | Branché : `OPENROUTER_API_KEY` et `OPENROUTER_MODEL` (un modèle marqué « free ») | Compte OpenRouter, une clé |
| 8 | Cloudflare (DNS, CDN) | Avec ton domaine : site plus rapide en Afrique de l'Ouest, et plus de souci de protection Vercel pour OpenWA | À faire quand le domaine est acheté | Domaine |

Regardés et laissés de côté pour l'instant : webpushr (notifications sur le navigateur : WhatsApp, Telegram et
e-mail couvrent déjà les alertes), Gumlet ou ImageKit (vidéos et images : Mux et le stockage actuel suffisent),
Backblaze B2 (copie de sauvegarde des fichiers, utile plus tard), Langfuse (suivi de l'IA, utile quand il y aura du volume),
 PostHog ou Umami (les pixels et les statistiques de Maketia suffisent),
Cloudinary (le stockage actuel suffit), OneSignal (notifications : Telegram, e-mail et WhatsApp couvrent déjà les alertes).
