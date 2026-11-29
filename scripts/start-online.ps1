# Puts Monetra online from this PC through a Cloudflare quick tunnel (free, HTTPS, no router change).
# Started by "Monetra en ligne.cmd". Close this window (or press Ctrl+C) to take the site offline.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$port = 3001   # 3000 is often taken by other projects on this PC

# Find cloudflared (installed with: winget install Cloudflare.cloudflared)
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) {
  $cf = @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe",
          "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $cf) { Write-Host "cloudflared is not installed. Run:  winget install Cloudflare.cloudflared" -ForegroundColor Red; pause; exit 1 }

# Is Monetra already running on this port?
$busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $busy) {
  # The site is reached over HTTPS through the tunnel: secure cookies, and the real visitor address comes from the tunnel.
  $env:PORT = "$port"; $env:HOST = '127.0.0.1'; $env:COOKIE_SECURE = '1'; $env:TRUST_PROXY = '1'
  Start-Process -FilePath 'node' -ArgumentList '--disable-warning=ExperimentalWarning', 'server.js' -WorkingDirectory $root -WindowStyle Minimized
  for ($i = 0; $i -lt 30 -and -not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 }
}
Write-Host ""
Write-Host "Monetra is running on this PC: http://localhost:$port/admin" -ForegroundColor Green
Write-Host "Opening the public address... look for the line ending in .trycloudflare.com below." -ForegroundColor Yellow
Write-Host "Keep this window open. Closing it takes the site offline." -ForegroundColor Yellow
Write-Host ""
& $cf tunnel --no-autoupdate --url "http://127.0.0.1:$port"
