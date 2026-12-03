# GM Garments — Production VPS, Domain & Razorpay Setup Guide

Follow these steps in order to deploy GM Garments on your Linux VPS with Docker, connect your domain with free HTTPS, and get Razorpay live payment approval.

---

## 1. Point Your Domain DNS to the VPS

At your domain registrar (Cloudflare, GoDaddy, Namecheap, Hostinger, etc.), add:

| Type | Host / Name | Value |
|------|-------------|-------|
| `A` | `@` | `YOUR_VPS_PUBLIC_IP` |
| `A` (or `CNAME`) | `www` | `YOUR_VPS_PUBLIC_IP` (or `yourdomain.com`) |

> If using Cloudflare, use **DNS only** (grey cloud) while issuing SSL, or set SSL/TLS mode to **Full (strict)**.

---

## 2. Prepare the VPS (Docker + Firewall)

SSH into your Ubuntu/Debian VPS and install Docker + Compose:

```bash
sudo apt update
sudo apt install -y ca-certificates curl ufw

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in (or run `newgrp docker`)

# Allow SSH, HTTP, and HTTPS in firewall
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

---

## 3. Configure `.env.production`

Clone/upload your project onto the VPS, then create `.env.production`:

```bash
cp .env.production.example .env.production
```

Generate strong secrets on the VPS:

```bash
openssl rand -base64 48   # Use for AUTH_SECRET
openssl rand -base64 48   # Use for OTP_SECRET
openssl rand -hex 32      # Use for CRON_SECRET
```

Edit `.env.production`:

```env
POSTGRES_USER="gm"
POSTGRES_PASSWORD="YOUR_STRONG_DB_PASSWORD"
POSTGRES_DB="gm_garments"

DATABASE_URL="postgresql://gm:YOUR_STRONG_DB_PASSWORD@postgres:5432/gm_garments?schema=public"
NEXT_PUBLIC_APP_URL="https://gmgarments.com"

AUTH_SECRET="PASTE_GENERATED_SECRET_1"
OTP_SECRET="PASTE_GENERATED_SECRET_2"
CRON_SECRET="PASTE_GENERATED_HEX_SECRET"

OTP_DEV_MODE="false"
PAUSE_OTP_SMS="false"
PAUSE_RAZORPAY="true"   # Keep true until Razorpay approves your site & gives live keys
ALLOW_DESIGN_SYSTEM="0"

SEED_ADMIN_EMAIL="owner@yourdomain.com"
SEED_ADMIN_PASSWORD="YOUR_STRONG_ADMIN_PASSWORD"
SEED_ADMIN_NAME="Store Owner"

FAST2SMS_API_KEY="YOUR_FAST2SMS_KEY"
RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET=""
```

---

## 4. Build & Start Docker Services

```bash
docker compose --env-file .env.production up -d --build
```

Run database migrations (and seed on your first deployment):

```bash
docker compose exec app npx prisma migrate deploy
# First-time setup only:
docker compose exec app npx prisma db seed
```

Verify the app is healthy locally on the VPS:

```bash
curl http://127.0.0.1:3000/api/health
# Expected: {"ok":true,"status":"healthy",...}
```

---

## 5. Connect Domain + Free HTTPS (Caddy — Recommended)

Install Caddy on the VPS:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.tar.gz' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

Edit `/etc/caddy/Caddyfile`:

```caddyfile
gmgarments.com, www.gmgarments.com {
    reverse_proxy 127.0.0.1:3000
}
```

Reload Caddy:

```bash
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

Visit `https://yourdomain.com` — SSL is now active!

---

## 6. Get Razorpay Approval & Enable Live Payments

Before submitting your website to Razorpay for review, ensure:

1. **Public Storefront Over HTTPS**: `https://yourdomain.com` loads cleanly with real products, INR (`₹`) prices, and no "test/demo" banners.
2. **5 Mandatory Policy Pages Linked in Footer**:
   - `/policies/contact` (Registered legal business name, full Tirupur address, support email & phone)
   - `/policies/terms` (Terms & Conditions)
   - `/policies/privacy` (Privacy Policy)
   - `/policies/refund` (Refund & Cancellation Policy with 5–7 business day timeline)
   - `/policies/shipping` (Shipping & Delivery Policy with dispatch & delivery timelines)
3. **KYC Consistency**: The business name and address on your website match your Razorpay KYC / GST / bank account.

### Submit & Switch to Live Keys
1. Log in to **Razorpay Dashboard → Account & Settings → Website/App Details** and submit `https://yourdomain.com`.
2. Once Razorpay approves your KYC & website, go to **Account & Settings → API Keys → Live Mode** and generate your **Live Key ID** (`rzp_live_...`) and **Live Key Secret**.
3. Update `.env.production` on your VPS:
   ```env
   RAZORPAY_KEY_ID="rzp_live_YOUR_KEY_ID"
   RAZORPAY_KEY_SECRET="YOUR_LIVE_KEY_SECRET"
   PAUSE_RAZORPAY="false"
   ```
4. Recreate the `app` container to apply the new keys:
   ```bash
   docker compose --env-file .env.production up -d --force-recreate app
   ```

---

## Useful Maintenance Commands

- **View logs**: `docker compose logs -f app`
- **Restart after code updates**: `git pull && docker compose --env-file .env.production up -d --build`
- **Backup PostgreSQL database**:
  ```bash
  docker compose exec -T postgres pg_dump -U gm gm_garments > backup_$(date +%F).sql
  ```

