# PUMBA HUB - setup Worker (PowerShell)
# Jalankan dari folder worker/:   .\setup.ps1
# Butuh: Node.js + akun Cloudflare (gratis)
#
# Yang dilakukan script ini:
#   1. login Cloudflare (browser kebuka, klik Allow)
#   2. buat database D1 kalau belum ada, lalu tulis database_id ke wrangler.toml
#   3. buat tabel + mapping game
#   4. set 3 secret (ADMIN_PATH, ADMIN_TOKEN, GH_TOKEN)
#   5. deploy -> print URL Worker

$ErrorActionPreference = "Stop"
$DB_NAME = "pumba_hub"

function Step($n, $text) {
    Write-Host ""
    Write-Host ("== {0}. {1} ==" -f $n, $text) -ForegroundColor Cyan
}

function Fail($msg) {
    Write-Host ""
    Write-Host "GAGAL: $msg" -ForegroundColor Red
    exit 1
}

# ---------- 0. cek folder & node ----------
if (-not (Test-Path ".\wrangler.toml")) {
    Fail "wrangler.toml tidak ada. Jalankan script ini dari folder worker/."
}
try {
    $nodeVer = node --version
} catch {
    Fail "Node.js belum terinstall. Install dulu dari https://nodejs.org (pilih LTS), lalu buka PowerShell baru."
}
Write-Host "Node.js: $nodeVer"

Step 1 "cek wrangler"
$wv = (npx --yes wrangler --version 2>&1 | Select-Object -Last 1)
Write-Host "wrangler: $wv"

# ---------- 2. login ----------
Step 2 "login Cloudflare"
$who = (npx --yes wrangler whoami 2>&1 | Out-String)
if ($who -match "not authenticated" -or $who -match "You are not authenticated") {
    Write-Host "Browser akan terbuka. Klik Allow." -ForegroundColor DarkGray
    npx --yes wrangler login
} else {
    Write-Host "Sudah login." -ForegroundColor DarkGray
}

# ---------- 3. database ----------
Step 3 "database D1"
$dbId = $null
$listRaw = (npx --yes wrangler d1 list --json 2>$null | Out-String)
if ($listRaw) {
    try {
        $list = $listRaw | ConvertFrom-Json
        foreach ($row in $list) {
            if ($row.name -eq $DB_NAME -or $row.database_name -eq $DB_NAME) {
                $dbId = $row.uuid
                if (-not $dbId) { $dbId = $row.id }
            }
        }
    } catch { }
}
if ($dbId) {
    Write-Host "Database '$DB_NAME' sudah ada: $dbId" -ForegroundColor DarkGray
} else {
    Write-Host "Membuat database '$DB_NAME'..."
    $createOut = (npx --yes wrangler d1 create $DB_NAME 2>&1 | Out-String)
    Write-Host $createOut
    $m = [regex]::Match($createOut, 'database_id\s*=\s*"([^"]+)"')
    if ($m.Success) {
        $dbId = $m.Groups[1].Value
    } else {
        $m2 = [regex]::Match($createOut, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
        if ($m2.Success) { $dbId = $m2.Value }
    }
}
if (-not $dbId) {
    Fail "Tidak bisa membaca database_id. Jalankan 'npx wrangler d1 create $DB_NAME' manual, lalu salin database_id ke wrangler.toml."
}

$toml = Get-Content ".\wrangler.toml" -Raw
if ($toml -match 'database_id\s*=\s*"[^"]*"') {
    $toml = [regex]::Replace($toml, 'database_id\s*=\s*"[^"]*"', ('database_id = "' + $dbId + '"'))
} else {
    $toml = $toml -replace '(?m)^binding\s*=\s*"DB"', ('binding = "DB"')
}
Set-Content -Path ".\wrangler.toml" -Value $toml -Encoding utf8 -NoNewline
Write-Host "wrangler.toml diupdate: database_id = $dbId" -ForegroundColor Green

# ---------- 4. tabel ----------
Step 4 "buat tabel + mapping game"
npx --yes wrangler d1 execute $DB_NAME --file=./schema.sql --remote
if ($LASTEXITCODE -ne 0) { Fail "schema.sql gagal dijalankan." }
npx --yes wrangler d1 execute $DB_NAME --file=./seed.sql --remote
if ($LASTEXITCODE -ne 0) { Fail "seed.sql gagal dijalankan." }

# ---------- 5. secret ----------
Step 5 "set secret"
Write-Host ""
Write-Host "ADMIN_PATH = path rahasia buat buka admin panel." -ForegroundColor DarkGray
Write-Host "  Kalau dikosongkan, script ini bikin otomatis (disarankan)." -ForegroundColor DarkGray
$adminPath = Read-Host "  ADMIN_PATH (Enter = acak)"
if ([string]::IsNullOrWhiteSpace($adminPath)) {
    $seg = ([guid]::NewGuid().ToString("N").Substring(0,10))
    $adminPath = "/panel-$seg"
}
$adminPath = $adminPath.Trim()
if (-not $adminPath.StartsWith("/")) { $adminPath = "/" + $adminPath }
$adminPath = $adminPath.TrimEnd("/")
$adminPath | npx --yes wrangler secret put ADMIN_PATH
if ($LASTEXITCODE -ne 0) { Fail "gagal set ADMIN_PATH." }

Write-Host ""
Write-Host "ADMIN_TOKEN = password buat login ke admin panel." -ForegroundColor DarkGray
Write-Host "  Boleh ketik bebas, contoh: pumba-admin-2026-xyz" -ForegroundColor DarkGray
$adminToken = Read-Host "  ADMIN_TOKEN"
if ([string]::IsNullOrWhiteSpace($adminToken)) { Fail "ADMIN_TOKEN tidak boleh kosong." }
$adminToken = $adminToken.Trim()
$adminToken | npx --yes wrangler secret put ADMIN_TOKEN
if ($LASTEXITCODE -ne 0) { Fail "gagal set ADMIN_TOKEN." }

Write-Host ""
Write-Host "GH_TOKEN = GitHub token buat ambil script dari repo private pumba-scripts." -ForegroundColor DarkGray
Write-Host "  Bikin di: https://github.com/settings/personal-access-tokens/new" -ForegroundColor DarkGray
Write-Host "  - Repository access : Only select repositories -> pumba-scripts" -ForegroundColor DarkGray
Write-Host "  - Permissions       : Contents = Read-only" -ForegroundColor DarkGray
Write-Host "  - Expiration        : No expiration (atau sesukamu)" -ForegroundColor DarkGray
$ghToken = Read-Host "  GH_TOKEN"
if ([string]::IsNullOrWhiteSpace($ghToken)) { Fail "GH_TOKEN tidak boleh kosong." }
$ghToken = $ghToken.Trim()
$ghToken | npx --yes wrangler secret put GH_TOKEN
if ($LASTEXITCODE -ne 0) { Fail "gagal set GH_TOKEN." }

# ---------- 6. deploy ----------
Step 6 "deploy"
$deployOut = (npx --yes wrangler deploy 2>&1 | Out-String)
Write-Host $deployOut
$urlMatch = [regex]::Match($deployOut, 'https://[a-zA-Z0-9._-]+\.workers\.dev')
if (-not $urlMatch.Success) {
    Fail "Deploy selesai tapi URL Worker tidak terbaca. Cek output di atas."
}
$workerUrl = $urlMatch.Value.TrimEnd("/")

# ---------- 7. ringkasan ----------
Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host " SELESAI" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
Write-Host ""
Write-Host "URL Worker   : $workerUrl"
Write-Host "Web publik   : $workerUrl"
Write-Host "Admin panel  : $workerUrl$adminPath   <- RAHASIA, jangan dibagi"
Write-Host "Admin token  : (yang tadi kamu ketik)"
Write-Host ""
Write-Host "Langkah berikutnya:" -ForegroundColor Yellow
Write-Host "  1. Buka $workerUrl$adminPath di browser" -ForegroundColor Yellow
Write-Host "  2. Isi API Base = $workerUrl" -ForegroundColor Yellow
Write-Host "  3. Isi Admin Token = yang tadi kamu ketik, klik SIMPAN & TES" -ForegroundColor Yellow
Write-Host "  4. Klik GENERATE buat bikin key pertama" -ForegroundColor Yellow
Write-Host ""
Write-Host "  Lalu kirim URL Worker ini ke aku supaya loader di-build ulang." -ForegroundColor Yellow
Write-Host ""
