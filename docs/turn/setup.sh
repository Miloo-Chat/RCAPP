#!/usr/bin/env bash
# Installs and configures coturn (open source TURN server) on Ubuntu 22.04/24.04.
# Written for an Oracle Cloud Always Free VM, but works on any Ubuntu VM with a public IP.
#
# Usage (run on the VM):
#   export TURN_SECRET="$(openssl rand -hex 32)"   # SAVE THIS, it also goes into Render
#   export TURN_REALM="turn.miloo.chat"            # your TURN hostname
#   bash setup.sh
set -euo pipefail

: "${TURN_SECRET:?Set TURN_SECRET first (openssl rand -hex 32)}"
: "${TURN_REALM:?Set TURN_REALM first (e.g. turn.miloo.chat)}"

PUBLIC_IP="$(curl -fsS https://api.ipify.org)"
PRIVATE_IP="$(hostname -I | awk '{print $1}')"
echo "Public IP: $PUBLIC_IP | Private IP: $PRIVATE_IP | Realm: $TURN_REALM"

export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -y
sudo apt-get install -y coturn iptables-persistent netfilter-persistent

# Config: only credentials signed with TURN_SECRET are accepted; relaying to private
# networks, loopback and the cloud metadata address is denied.
sudo tee /etc/turnserver.conf >/dev/null <<CONF
listening-port=3478
tls-listening-port=5349
fingerprint
use-auth-secret
static-auth-secret=${TURN_SECRET}
realm=${TURN_REALM}
server-name=${TURN_REALM}
external-ip=${PUBLIC_IP}/${PRIVATE_IP}
min-port=49152
max-port=65535
no-cli
no-multicast-peers
no-tcp-relay
stale-nonce=600
denied-peer-ip=0.0.0.0-0.255.255.255
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=100.64.0.0-100.127.255.255
denied-peer-ip=127.0.0.0-127.255.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
user-quota=12
total-quota=1200
log-file=/var/log/turnserver.log
simple-log
CONF

# Optional TLS (turns:). Only enabled when a Let's Encrypt cert for TURN_REALM exists.
CERT_SRC="/etc/letsencrypt/live/${TURN_REALM}"
if [ -f "${CERT_SRC}/fullchain.pem" ]; then
  sudo mkdir -p /etc/coturn/certs
  sudo cp "${CERT_SRC}/fullchain.pem" /etc/coturn/certs/fullchain.pem
  sudo cp "${CERT_SRC}/privkey.pem" /etc/coturn/certs/privkey.pem
  sudo chown -R turnserver:turnserver /etc/coturn/certs
  sudo chmod 600 /etc/coturn/certs/privkey.pem
  sudo tee -a /etc/turnserver.conf >/dev/null <<CONF
cert=/etc/coturn/certs/fullchain.pem
pkey=/etc/coturn/certs/privkey.pem
CONF
  # Renewal hook: copy renewed certs and restart coturn
  sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
  sudo tee /etc/letsencrypt/renewal-hooks/deploy/coturn.sh >/dev/null <<HOOK
#!/bin/sh
cp ${CERT_SRC}/fullchain.pem /etc/coturn/certs/fullchain.pem
cp ${CERT_SRC}/privkey.pem /etc/coturn/certs/privkey.pem
chown turnserver:turnserver /etc/coturn/certs/*
chmod 600 /etc/coturn/certs/privkey.pem
systemctl restart coturn
HOOK
  sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/coturn.sh
  echo "TLS enabled (turns on 5349, also reachable on 443 via redirect)."
else
  echo "No TLS cert found for ${TURN_REALM}; running without turns: (see README step 6 to add it)."
fi

# Debian/Ubuntu package switch
sudo sed -i 's/^#\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn 2>/dev/null || true

# Host firewall. Oracle's Ubuntu images ship with a REJECT rule, so insert ACCEPTs on top.
add_rule() { sudo iptables -C "$@" 2>/dev/null || sudo iptables -I "$@"; }
add_rule INPUT 1 -p udp --dport 3478 -j ACCEPT
add_rule INPUT 1 -p tcp --dport 3478 -j ACCEPT
add_rule INPUT 1 -p tcp --dport 5349 -j ACCEPT
add_rule INPUT 1 -p tcp --dport 443 -j ACCEPT
add_rule INPUT 1 -p udp --dport 49152:65535 -j ACCEPT
# Let clients on networks that only allow 443 reach the TLS listener
sudo iptables -t nat -C PREROUTING -p tcp --dport 443 -j REDIRECT --to-ports 5349 2>/dev/null \
  || sudo iptables -t nat -A PREROUTING -p tcp --dport 443 -j REDIRECT --to-ports 5349
sudo netfilter-persistent save

sudo systemctl enable coturn
sudo systemctl restart coturn
sleep 2
systemctl is-active coturn && echo "coturn is running."
echo
echo "NEXT: put these in Render env vars:"
echo "  TURN_HOST=${TURN_REALM}"
echo "  TURN_SECRET=<the secret you exported>"
echo "  TURN_TLS=1        (only if TLS is enabled)"
