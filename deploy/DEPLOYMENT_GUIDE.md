# Deploying to `kids.careersprintlabs.com` (Hostinger VPS + GitHub)

This repository is already configured with:
- [deploy.yml](../.github/workflows/deploy.yml) — builds `dist/` on GitHub Actions and deploys to `/var/www/kids.careersprintlabs.com/` on every push to `main`.
- [nginx-kids.conf](./nginx-kids.conf) — Nginx server block for `kids.careersprintlabs.com`.
- [vps-setup.sh](./vps-setup.sh) — one-time VPS setup script for Nginx, web root permissions, and Certbot.
- [update-from-github.sh](./update-from-github.sh) — optional direct-on-VPS pull-and-build script (if you ever prefer building on the VPS instead of GitHub Actions).

---

## Step 1: Push These Deployment Files to GitHub
From your local repo (`e:\Games\toddler-playground`):
```bash
git add .github deploy
git commit -m "Add Hostinger VPS deployment configs and GitHub Actions workflow"
git push origin main
```

---

## Step 2: Point Your Subdomain DNS to the Hostinger VPS
In your DNS provider (Hostinger hPanel / Cloudflare / Namecheap, wherever `careersprintlabs.com` DNS is managed):
1. Add an **`A` record**:
   - **Type:** `A`
   - **Name / Host:** `kids`
   - **Points to / Value:** `<YOUR_HOSTINGER_VPS_PUBLIC_IP>`
   - **TTL:** Auto / 300
2. Wait 1–5 minutes and verify DNS resolves:
   ```bash
   nslookup kids.careersprintlabs.com
   ```

---

## Step 3: One-Time Setup on Your Hostinger VPS
SSH into your Hostinger VPS:
```bash
ssh <YOUR_VPS_USER>@<YOUR_VPS_IP>
```
Clone the repo temporarily (or pull the `deploy/` folder) and run `vps-setup.sh`:
```bash
git clone https://github.com/Sunilraya/toddler-playground.git /tmp/tp-setup
bash /tmp/tp-setup/deploy/vps-setup.sh
rm -rf /tmp/tp-setup
```
Make sure your VPS firewall allows HTTP (`80`) and HTTPS (`443`) (both in Hostinger VPS Firewall panel and `ufw` if enabled):
```bash
sudo ufw allow 'Nginx Full'
```

---

## Step 4: Connect GitHub -> VPS Auto-Deploy (Recommended)
1. **Create a dedicated SSH deploy key on your VPS** (as the user that will receive files):
   ```bash
   ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/gh_deploy -N ""
   cat ~/.ssh/gh_deploy.pub >> ~/.ssh/authorized_keys
   chmod 600 ~/.ssh/authorized_keys
   cat ~/.ssh/gh_deploy
   ```
   Copy the full private key output (including `-----BEGIN OPENSSH PRIVATE KEY-----` and `-----END OPENSSH PRIVATE KEY-----`).
2. In GitHub (`https://github.com/Sunilraya/toddler-playground/settings/secrets/actions`), click **New repository secret** and add:
   - `VPS_HOST`: your Hostinger VPS IP address
   - `VPS_USER`: your SSH username (e.g. `root` or `ubuntu`)
   - `VPS_SSH_KEY`: the private key copied above
   - `VPS_PORT` *(optional)*: SSH port if not `22`
3. Trigger the workflow: go to **Actions → Deploy to Hostinger VPS → Run workflow** (or push any commit to `main`).
4. Verify files landed on the VPS:
   ```bash
   ls -la /var/www/kids.careersprintlabs.com
   ```

*(Alternative without GitHub Actions: Install Node.js 22 on the VPS and run `bash deploy/update-from-github.sh` whenever you want to pull and build directly on the VPS.)*

---

## Step 5: Enable Free HTTPS with Certbot
HTTPS is strongly recommended so Fullscreen and Web Audio work reliably in every browser:
```bash
sudo certbot --nginx -d kids.careersprintlabs.com
```
Certbot automatically configures SSL certificates, redirects `http://` -> `https://`, and sets up auto-renewal.

Then open **`https://kids.careersprintlabs.com`** in your browser!

---

## Step 6: Backend API Setup (UPI Paywall, Email Activation & Developer Codes)
The paywall and admin verification portal use a zero-dependency Node.js 22+ API server (`server/index.js`) with built-in SQLite (`server/data/toddler.db`).

### 6.1 Confirm Node.js 22+ on VPS
```bash
node -v
```
If Node is below `v22.5` (or not installed at `/usr/bin/node`), install Node 22 via NodeSource:
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 6.2 Create `server/.env` on the VPS
```bash
cd /opt/toddler-playground
cp server/.env.example server/.env
```
Edit `/opt/toddler-playground/server/.env` and set real secrets:
- Generate `SESSION_SECRET` with: `openssl rand -hex 32`
- Set a strong `ADMIN_PASSWORD` (used to log in at `https://kids.careersprintlabs.com/admin`)
- Optional: set `DEV_ACCESS_CODE` to auto-seed an initial Lifetime Coupon on first boot (all coupons for +30d, +1y, and Lifetime can also be created/disabled directly in `/admin`)
- Verify `UPI_ID=9027717308@kotak`, `UPI_PAYEE_NAME="Career Sprint Labs IT Solutions Private Limited"`, `PLAN_PRICE_INR=99`, `PLAN_DURATION_DAYS=30`

Set secure permissions so `www-data` can read `.env` and write SQLite data:
```bash
sudo mkdir -p /opt/toddler-playground/server/data
sudo chown -R www-data:www-data /opt/toddler-playground/server/data
sudo chgrp www-data /opt/toddler-playground/server/.env
sudo chmod 640 /opt/toddler-playground/server/.env
```

### 6.3 Start the API Service with `systemd`
```bash
sudo cp /opt/toddler-playground/deploy/kids-api.service /etc/systemd/system/kids-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now kids-api
sudo systemctl status kids-api
```

### 6.4 Proxy `/api/` in Nginx (Without Breaking Certbot SSL)
Open `/etc/nginx/sites-available/kids.careersprintlabs.com` and inside your HTTPS `server { ... }` block (above `location /`), add:
```nginx
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
```
Then test and reload Nginx:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

Verify the live API & Admin portal:
- API health: `https://kids.careersprintlabs.com/api/health`
- Admin Portal: `https://kids.careersprintlabs.com/admin`
