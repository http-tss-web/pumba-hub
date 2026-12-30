# PUMBA HUB

Roblox script hub (Solara executor). Loader + key system + multi-game support.

- **Loader** : https://raw.githubusercontent.com/http-tss-web/pumba-hub/main/loader/loader.lua
- **API**    : https://pumba-hub-api.pumba-hub.workers.dev
- **Admin**  : https://pumba-hub-api.pumba-hub.workers.dev/admin

## Cara pakai

Jalankan di Solara:

```lua
loadstring(game:HttpGet("https://raw.githubusercontent.com/http-tss-web/pumba-hub/main/loader/loader.lua"))()
```

1. Loader minta **key** (window kecil `PUMBA HUB — Key`).
2. Key dicek ke API + diikat ke HWID perangkat.
3. Loader baca `game.PlaceId`, API balas script yang cocok, script langsung jalan.

Key tersimpan otomatis di `pumba_key.txt` (di perangkat), jadi run berikutnya tidak perlu input lagi.

## Beli key

Hubungi admin / link di tombol **AMBIL KEY** di window key.

Aturan:

- 1 key = 1 perangkat (HWID). Ganti perangkat → minta admin reset HWID.
- Key bisa punya masa aktif (expired) atau permanen.
- Key bisa dibatasi ke game tertentu (plan) atau semua game (`all`).

## Game yang didukung

| Game | PlaceId | Script |
|---|---|---|
| Chop a Tree and Grow an Egg | 86473586185495 | `main/chop_egg.lua` |

Daftar live: `GET https://<worker>/games`

## Struktur repo

```
loader/loader.lua      -> di-loadstring user (obfuscated)
worker/                -> Cloudflare Worker + D1 (key API + admin panel)
  src/index.js
  src/admin_html.js    -> di-generate dari admin.html saat build
  admin.html
  schema.sql
  seed.sql
  wrangler.toml
```

Script `main/` **tidak** ada di repo ini. Worker mengambil dari repo private `pumba-scripts` pakai token server, jadi script hanya keluar kalau key valid.

## Setup (sekali saja)

Butuh: Node.js, akun Cloudflare (gratis), `wrangler`.

Cara cepat (PowerShell, dari folder `worker/`):

```powershell
.\setup.ps1
```

Script itu otomatis:

1. Cek Node.js + wrangler
2. Login Cloudflare (browser kebuka, klik Allow)
3. Bikin database D1 `pumba_hub` + tulis `database_id` ke `wrangler.toml`
4. Jalankan `schema.sql` + `seed.sql`
5. Minta 2 secret:
   - `ADMIN_TOKEN` — password buat login admin panel (ketik bebas)
   - `GH_TOKEN` — GitHub fine-grained PAT: repo `pumba-scripts` saja, permission **Contents: Read-only**
     (bikin di https://github.com/settings/personal-access-tokens/new)
6. Deploy, lalu print **URL Worker**

Atau manual:

```powershell
npm install -g wrangler
wrangler login
cd worker

# 1. buat database D1
wrangler d1 create pumba_hub
#    salin database_id ke wrangler.toml

# 2. buat tabel + mapping game
wrangler d1 execute pumba_hub --file=./schema.sql --remote
wrangler d1 execute pumba_hub --file=./seed.sql --remote

# 3. secret (JANGAN commit)
wrangler secret put ADMIN_TOKEN      # token buat admin panel
wrangler secret put GH_TOKEN         # fine-grained PAT, read-only, repo pumba-scripts

# 4. deploy
wrangler deploy
```

Setelah deploy, URL Worker kelihatan di output (contoh `https://pumba-hub-api.<subdomain>.workers.dev`).

Terakhir, build ulang loader dengan URL Worker itu:

```powershell
python ..\sb_scripts\pumba_publish_build.py --api https://<worker-url>
```

lalu push `loader/loader.lua` yang baru.

## Admin panel

Buka `https://<worker-url>/admin` di browser.

- Isi **API Base** = URL Worker, **Admin Token** = `ADMIN_TOKEN`.
- **Buat Key**: pilih plan (`all` / `chop_egg`), durasi hari (0 = permanen), jumlah, catatan.
- **Daftar Key**: cari key/hwid, reset HWID, ubah expiry, ban/unban, hapus.
- **Game Mapping**: tambah `PlaceId` → `slug` (nama file di `main/<slug>.lua`), on/off, hapus.

Admin panel disimpan di browser (localStorage), token tidak pernah ikut ke repo.

## API

Publik:

| Method | Path | Keterangan |
|---|---|---|
| POST | `/load` | body `{key, hwid, placeId}` → 200 = source Lua, 4xx = JSON `{ok:false, reason, message}` |
| GET | `/games` | daftar game aktif |
| GET | `/health` | cek hidup |

Reason error: `no_key`, `invalid_key`, `expired`, `banned`, `hwid_required`, `hwid_mismatch`, `unsupported_game`, `plan_mismatch`, `script_missing`, `rate_limited`.

Admin (header `Authorization: Bearer <ADMIN_TOKEN>`): `/admin/keys`, `/admin/keys/ban`, `/admin/keys/reset-hwid`, `/admin/keys/expiry`, `/admin/games`, `/admin/purge-cache`.

## Update script

1. Build ulang `main/<slug>.lua` (obfuscated) → push ke repo private `pumba-scripts`.
2. Tunggu cache Worker habis (default 60 detik) atau `POST /admin/purge-cache`.

Loader tidak perlu di-update kalau cuma ganti isi script.

## Catatan keamanan

- Obfuscate cuma bikin ribet, bukan pengaman mutlak. Pengaman asli = key + HWID dicek di server.
- Jangan pernah taruh daftar key, token GitHub, atau `ADMIN_TOKEN` di repo public.
- `GH_TOKEN` cukup **read-only** ke repo private script.
