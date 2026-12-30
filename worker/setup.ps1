# PUMBA HUB - setup Worker (PowerShell)
# Jalankan dari folder worker/ :  .\setup.ps1
# Butuh: Node.js + akun Cloudflare (gratis)

$ErrorActionPreference = "Stop"

Write-Host "== 1. cek wrangler ==" -ForegroundColor Cyan
npx --yes wrangler --version

Write-Host "`n== 2. login Cloudflare ==" -ForegroundColor Cyan
Write-Host "Browser akan terbuka. Klik Allow." -ForegroundColor DarkGray
npx --yes wrangler login

Write-Host "`n== 3. buat database D1 ==" -ForegroundColor Cyan
Write-Host "Kalau database 'pumba_hub' sudah ada, langkah ini boleh dilewati." -ForegroundColor DarkGray
npx --yes wrangler d1 create pumba_hub

Write-Host "`n>> Salin 'database_id' dari output di atas ke wrangler.toml (ganti GANTI_DENGAN_DATABASE_ID)" -ForegroundColor Yellow
Read-Host "Tekan Enter kalau sudah"

Write-Host "`n== 4. buat tabel + mapping game ==" -ForegroundColor Cyan
npx --yes wrangler d1 execute pumba_hub --file=./schema.sql --remote
npx --yes wrangler d1 execute pumba_hub --file=./seed.sql --remote

Write-Host "`n== 5. set secret ==" -ForegroundColor Cyan
Write-Host "ADMIN_TOKEN  : token bebas, buat login admin panel (contoh: pumba-admin-2026-xyz)" -ForegroundColor DarkGray
npx --yes wrangler secret put ADMIN_TOKEN
Write-Host "GH_TOKEN     : GitHub fine-grained PAT, read-only, repo pumba-scripts" -ForegroundColor DarkGray
npx --yes wrangler secret put GH_TOKEN

Write-Host "`n== 6. deploy ==" -ForegroundColor Cyan
npx --yes wrangler deploy

Write-Host "`n== 7. selesai ==" -ForegroundColor Green
Write-Host "1. Catat URL Worker dari output deploy (https://pumba-hub-api.xxx.workers.dev)" -ForegroundColor Yellow
Write-Host "2. Buka URL itu + /admin di browser, isi API Base + Admin Token" -ForegroundColor Yellow
Write-Host "3. Build ulang loader dengan URL Worker:" -ForegroundColor Yellow
Write-Host "   python ..\sb_scripts\pumba_publish_build.py --api https://<worker-url>" -ForegroundColor Yellow
