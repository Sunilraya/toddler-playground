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
