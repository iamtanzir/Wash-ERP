<#
===============================================================================
  ERP SYSTEM — Option 2: 1-Click Factory PC (Windows) + Cloudflare Tunnel
  - Runs full Node.js + Local SQLite ERP on Port 3000 (Offline-First!)
  - Exposes securely worldwide via HTTPS Cloudflare Tunnel (Zero Port Forward!)
===============================================================================
  HOW TO RUN:
    1. Right-click -> "Run with PowerShell"
       (or open PowerShell in project root:
        powershell -ExecutionPolicy Bypass -File .\deploy\cloudflare-tunnel\deploy-windows-1click.ps1)
    2. Optional permanent Custom Domain mode:
       Set $env:CLOUDFLARE_TUNNEL_TOKEN="your-zero-trust-tunnel-token" before running.
       If omitted, it launches an instant free HTTPS Quick Tunnel (*.trycloudflare.com)!
#>

$ErrorActionPreference = "Stop"
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $ProjectRoot

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  ERP SYSTEM — 1-Click Windows PC + Cloudflare Tunnel Deploy" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "Project Directory: $ProjectRoot" -ForegroundColor Yellow

# 1. Verify Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Node.js 20+ is required. Install from https://nodejs.org/" -ForegroundColor Red
    exit 1
}

# 2. Install dependencies & build production bundle
if (-not (Test-Path (Join-Path $ProjectRoot "node_modules"))) {
    Write-Host "[1/4] Installing npm dependencies..." -ForegroundColor Green
    npm install
} else {
    Write-Host "[1/4] Dependencies already installed." -ForegroundColor Green
}

Write-Host "[2/4] Building ERP SYSTEM production bundle..." -ForegroundColor Green
npm run build

# 3. Ensure cloudflared is installed
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Host "[3/4] Installing Cloudflare Tunnel (cloudflared) via winget..." -ForegroundColor Yellow
    if (Get-Command winget -ErrorAction SilentlyContinue) {
        winget install --id Cloudflare.cloudflared --accept-source-agreements --accept-package-agreements
        $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    } else {
        Write-Host "Please install cloudflared from: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[3/4] cloudflared detected." -ForegroundColor Green
}

# 4. Start ERP SYSTEM Backend (Local SQLite mode on Port 3000)
$env:DATABASE_MODE = "sqlite"
$env:NODE_ENV = "production"
$env:PORT = "3000"

Write-Host "[4/4] Starting ERP SYSTEM Server on http://127.0.0.1:3000 ..." -ForegroundColor Green
$erpProcess = Start-Process -FilePath "node" -ArgumentList "dist/server.cjs" -WorkingDirectory $ProjectRoot -PassThru -WindowStyle Minimized

Start-Sleep -Seconds 3

try {
    if ($env:CLOUDFLARE_TUNNEL_TOKEN) {
        Write-Host ""
        Write-Host "Launching Permanent Custom Domain Cloudflare Tunnel..." -ForegroundColor Cyan
        & cloudflared tunnel --no-autoupdate run --token $env:CLOUDFLARE_TUNNEL_TOKEN
    } else {
        Write-Host ""
        Write-Host "Launching Instant Free HTTPS Quick Tunnel (copy the https://*.trycloudflare.com URL below)..." -ForegroundColor Cyan
        Write-Host "Tip: For a permanent custom domain (erp.yourcompany.com), set CLOUDFLARE_TUNNEL_TOKEN." -ForegroundColor Yellow
        & cloudflared tunnel --url http://127.0.0.1:3000
    }
} finally {
    if ($erpProcess -and -not $erpProcess.HasExited) {
        Write-Host "Stopping ERP SYSTEM local server..." -ForegroundColor Yellow
        Stop-Process -Id $erpProcess.Id -Force -ErrorAction SilentlyContinue
    }
}
