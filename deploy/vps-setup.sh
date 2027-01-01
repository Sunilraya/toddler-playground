#!/usr/bin/env bash
set -euo pipefail

DOMAIN="kids.careersprintlabs.com"
WEB_ROOT="/var/www/${DOMAIN}"
NGINX_SITE="/etc/nginx/sites-available/${DOMAIN}"

echo "==> Installing Nginx, Certbot, and rsync (if needed)..."
sudo apt-get update -y
sudo apt-get install -y nginx certbot python3-certbot-nginx rsync git

echo "==> Creating web root at ${WEB_ROOT}..."
sudo mkdir -p "${WEB_ROOT}"
sudo chown -R "${USER}:${USER}" "${WEB_ROOT}"
sudo chmod -R 755 "${WEB_ROOT}"

echo "==> Installing Nginx site configuration for ${DOMAIN}..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
sudo cp "${SCRIPT_DIR}/nginx-kids.conf" "${NGINX_SITE}"
sudo ln -sf "${NGINX_SITE}" "/etc/nginx/sites-enabled/${DOMAIN}"

echo "==> Testing and reloading Nginx..."
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl reload nginx

echo ""
echo "Setup complete! Next steps:"
echo "1. Point DNS A record for 'kids' (kids.careersprintlabs.com) to this VPS IP."
echo "2. Push your code (or run deploy) so ${WEB_ROOT}/index.html exists."
echo "3. Enable HTTPS with:"
echo "   sudo certbot --nginx -d ${DOMAIN}"
