#!/usr/bin/env bash
set -euo pipefail

# Alternative manual pull-and-build script if deploying directly on the VPS
REPO_URL="https://github.com/Sunilraya/toddler-playground.git"
REPO_DIR="/opt/toddler-playground"
WEB_ROOT="/var/www/kids.careersprintlabs.com"

if [ ! -d "${REPO_DIR}/.git" ]; then
  sudo mkdir -p "${REPO_DIR}"
  sudo chown -R "${USER}:${USER}" "${REPO_DIR}"
  git clone --branch main "${REPO_URL}" "${REPO_DIR}"
fi

cd "${REPO_DIR}"
git fetch origin main
git reset --hard origin/main

npm ci
npm run build

sudo mkdir -p "${REPO_DIR}/server/data"
sudo chown -R www-data:www-data "${REPO_DIR}/server/data"
if [ -f "${REPO_DIR}/server/.env" ]; then
  sudo chgrp www-data "${REPO_DIR}/server/.env" || true
  sudo chmod 640 "${REPO_DIR}/server/.env" || true
fi

sudo mkdir -p "${WEB_ROOT}"
sudo rsync -avz --delete "${REPO_DIR}/dist/" "${WEB_ROOT}/"
sudo chown -R "${USER}:www-data" "${WEB_ROOT}"
sudo chmod -R u+rwX,go+rX "${WEB_ROOT}"

if systemctl list-unit-files | grep -q '^kids-api\.service'; then
  sudo systemctl restart kids-api
  echo "Restarted kids-api service"
fi

echo "Deployed successfully to ${WEB_ROOT}"
