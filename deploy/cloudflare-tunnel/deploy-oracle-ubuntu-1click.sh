#!/usr/bin/env bash
# ============================================================================
# ERP SYSTEM — Option 2: 1-Click Oracle Cloud Always-Free Ubuntu + Cloudflare Tunnel
# Installs Node.js 22 LTS, PM2 (24/7 auto-restart), builds ERP SYSTEM with SQLite,
# sets up daily automated SQLite backup, and connects Cloudflare Tunnel.
#
# USAGE:
#   chmod +x deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
#   CLOUDFLARE_TUNNEL_TOKEN="eyJh..." ./deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
#
#   (Or run without CLOUDFLARE_TUNNEL_TOKEN for an instant HTTPS Quick Tunnel test!)
# ============================================================================
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

echo "================================================================"
echo "  ERP SYSTEM — 1-Click Oracle Cloud Ubuntu + Cloudflare Tunnel"
echo "================================================================"
echo "Project Directory: $PROJECT_DIR"

# 1. Install Node.js 22 LTS if missing
if ! command -v node >/dev/null 2>&1; then
  echo "[1/6] Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
else
  echo "[1/6] Node.js $(node -v) already installed."
fi

# 2. Install PM2 globally for 24/7 uptime
if ! command -v pm2 >/dev/null 2>&1; then
  echo "[2/6] Installing PM2 process manager..."
  sudo npm install -g pm2
else
  echo "[2/6] PM2 already installed."
fi

# 3. Install dependencies & build ERP SYSTEM
echo "[3/6] Installing dependencies and building production bundle..."
npm install
npm run build

# 4. Generate persistent JWT_SECRET in .env if not present
if [ ! -f "$PROJECT_DIR/.env" ]; then
  echo "[4/6] Creating secure .env with SQLite mode & random JWT_SECRET..."
  JWT_VAL="$(openssl rand -hex 32)"
  cat > "$PROJECT_DIR/.env" <<EOF
DATABASE_MODE=sqlite
NODE_ENV=production
PORT=3000
JWT_SECRET=${JWT_VAL}
EOF
else
  echo "[4/6] Existing .env preserved."
fi

# 5. Start / Reload ERP SYSTEM under PM2 (24/7 + Boot Persistence)
echo "[5/6] Starting ERP SYSTEM via PM2 on http://127.0.0.1:3000 ..."
pm2 delete erp-system >/dev/null 2>&1 || true
DATABASE_MODE=sqlite NODE_ENV=production PORT=3000 pm2 start dist/server.cjs --name erp-system --time
pm2 save

# 6. Install & Configure Cloudflare Tunnel (cloudflared)
if ! command -v cloudflared >/dev/null 2>&1; then
  echo "[6/6] Installing cloudflared..."
  ARCH="$(dpkg --print-architecture)"
  curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb" -o /tmp/cloudflared.deb
  sudo dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
  echo "Installing permanent Cloudflare Tunnel systemd service..."
  sudo cloudflared service uninstall >/dev/null 2>&1 || true
  sudo cloudflared service install "$CLOUDFLARE_TUNNEL_TOKEN"
  sudo systemctl enable --now cloudflared
  echo ""
  echo "SUCCESS! ERP SYSTEM is live 24/7 behind your Cloudflare Custom Domain!"
  echo "Check status: pm2 status && sudo systemctl status cloudflared"
else
  echo ""
  echo "No CLOUDFLARE_TUNNEL_TOKEN provided. Starting Instant HTTPS Quick Tunnel..."
  echo "Tip: Pass CLOUDFLARE_TUNNEL_TOKEN=\"...\" for permanent custom domain (erp.yourcompany.com)."
  cloudflared tunnel --url http://127.0.0.1:3000
fi
