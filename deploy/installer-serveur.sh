#!/bin/sh
# Prépare un VPS Debian 12 ou Ubuntu 24.04 neuf pour Maketia, avec les réglages de sécurité.
# À lancer UNE fois, en root, APRÈS avoir ajouté ta clé SSH (sinon tu ne pourras plus te connecter) :
#   sh installer-serveur.sh
set -eu

UTILISATEUR=maketia

if [ ! -s /root/.ssh/authorized_keys ]; then
  echo "Aucune clé SSH dans /root/.ssh/authorized_keys. Ajoute ta clé avant de lancer ce script." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get -y upgrade
apt-get -y install ca-certificates curl gnupg ufw fail2ban unattended-upgrades sudo rclone dnsutils openssl netcat-openbsd

# 1. Un utilisateur à part, avec la même clé SSH que root.
if ! id "$UTILISATEUR" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$UTILISATEUR"
  usermod -aG sudo "$UTILISATEUR"
  echo "$UTILISATEUR ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/90-$UTILISATEUR
  chmod 440 /etc/sudoers.d/90-$UTILISATEUR
fi
install -d -m 700 -o "$UTILISATEUR" -g "$UTILISATEUR" /home/$UTILISATEUR/.ssh
install -m 600 -o "$UTILISATEUR" -g "$UTILISATEUR" /root/.ssh/authorized_keys /home/$UTILISATEUR/.ssh/authorized_keys

# 2. SSH : clés uniquement, pas de connexion root.
cat > /etc/ssh/sshd_config.d/99-maketia.conf <<'CONF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
X11Forwarding no
AllowUsers maketia
CONF
systemctl restart ssh 2>/dev/null || systemctl restart sshd

# 3. Pare-feu : SSH, web et mail seulement.
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw allow 25/tcp
ufw allow 465/tcp
ufw allow 587/tcp
ufw allow 993/tcp
ufw --force enable

# 4. Blocage des IP qui essaient de deviner l'accès SSH.
cat > /etc/fail2ban/jail.d/maketia.conf <<'CONF'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
CONF
systemctl enable --now fail2ban
systemctl restart fail2ban

# 5. Mises à jour de sécurité automatiques.
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF

# 6. Docker, depuis le dépôt officiel de Docker.
. /etc/os-release
install -m 0755 -d /etc/apt/keyrings
curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker "$UTILISATEUR"
cat > /etc/docker/daemon.json <<'CONF'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" }, "live-restore": true }
CONF
systemctl restart docker

# 7. Un peu de mémoire d'échange pour les constructions.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi

mkdir -p /opt/maketia && chown "$UTILISATEUR":"$UTILISATEUR" /opt/maketia

# 8. Sauvegarde automatique chaque nuit à 2 h 30 (base, fichiers vendus, e-mails), gardée 14 jours.
#    Pour une copie hors du serveur, ajoute RCLONE_DEST=<destination> au début de la ligne ci-dessous.
cat > /etc/cron.d/maketia-sauvegarde <<'CONF'
30 2 * * * root /opt/maketia/deploy/sauvegarde.sh >> /var/log/maketia-sauvegarde.log 2>&1
CONF
chmod 644 /etc/cron.d/maketia-sauvegarde
echo "Serveur prêt. Reconnecte-toi avec : ssh $UTILISATEUR@<ip du serveur>"
