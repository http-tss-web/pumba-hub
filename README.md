# PUMBA HUB

Roblox script hub (Solara executor). Loader + key system + multi-game support.

- **Loader** : https://raw.githubusercontent.com/http-tss-web/pumba-hub/main/loader/loader.lua
- **API**    : https://pumba-hub-api.pages.dev  (cadangan: https://pumba-hub-api.pumba-hub.workers.dev)
- **Web**    : https://pumba-hub-api.pages.dev (cuma halaman welcome)

> Loader & guard nyoba **dua host** berurutan: `*.pages.dev` dulu, lalu
> `*.workers.dev`. Alasannya: sebagian ISP/DNS (mis. Indonesia) menghijack
> `*.workers.dev` ke IP lain, jadi request dari Roblox/Solara timeout.
> `*.pages.dev` nggak kena. Logic kedua host sama persis (satu kode Worker).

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

Join Discord **PUMBA**: https://discord.gg/YFxq3dTqAR

Atau klik tombol **AMBIL KEY** di window key (link diambil dari server, jadi selalu update).

Aturan:

- 1 key = 1 perangkat (HWID). Ganti perangkat → minta admin reset HWID.
- Key bisa punya masa aktif (expired) atau permanen.
- Key bisa dibatasi ke game tertentu (plan) atau semua game (`all`).

## Game yang didukung

| Game | PlaceId | Script |
|---|---|---|
| Chop a Tree and Grow an Egg | 86473586185495 | `main/chop_egg.lua` |
| Anime Pixel Legends | 127888232241302 | `main/anime_pixel.lua` |
| 99 Nights in the Forest | 126509999114328 | `main/99nights.lua` |
| Last Warzone | 93424865142343 | `main/lastwarzone.lua` |

Daftar live: `GET https://<worker>/games`

## Struktur repo

```
loader/loader.lua      -> di-loadstring user (plaintext, gampang di-debug)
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
5. Minta 3 secret:
   - `ADMIN_PATH` — path rahasia panel admin (Enter = dibuat acak, contoh `/panel-xxxxxxxxxxxx`)
   - `ADMIN_TOKEN` — password buat login admin panel (ketik bebas)
   - `GH_TOKEN` — GitHub fine-grained PAT: repo `pumba-scripts` saja, permission **Contents: Read-only**
     (bikin di https://github.com/settings/personal-access-tokens/new)
6. Deploy, lalu print **URL Worker** + **path admin rahasia**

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
wrangler secret put ADMIN_PATH       # path rahasia panel admin, contoh /panel-xxxxxxxxxxxx
wrangler secret put ADMIN_TOKEN      # token buat admin panel
wrangler secret put GH_TOKEN         # fine-grained PAT, read-only, repo pumba-scripts

# 4. deploy
wrangler deploy
```

Setelah deploy, URL Worker kelihatan di output (contoh `https://pumba-hub-api.<subdomain>.workers.dev`).

### 4b. Deploy host cadangan (Cloudflare Pages, `*.pages.dev`)

Wajib kalau target user di jaringan yang memblokir `*.workers.dev` (mis. Indonesia).

```powershell
cd worker\pages

# sekali saja: buat project Pages (--force = pakai Pages klasik, bukan delegasi ke Workers)
npx wrangler pages project create pumba-hub-api --production-branch main --force

# secret SAMA seperti Worker
npx wrangler pages secret put ADMIN_PATH  --project-name pumba-hub-api
npx wrangler pages secret put ADMIN_TOKEN --project-name pumba-hub-api
npx wrangler pages secret put GH_TOKEN    --project-name pumba-hub-api

# deploy (ulangi tiap ganti kode Worker)
npx wrangler pages deploy dist --project-name pumba-hub-api --branch main
```

Hasilnya: `https://pumba-hub-api.pages.dev` — logic sama persis (D1 + secrets
yang sama), jadi key/HWID/panel admin langsung jalan tanpa setup ulang.

Terakhir, build ulang loader dengan kedua URL:

```powershell
python ..\sb_scripts\pumba_publish_build.py --prometheus `
  --api https://pumba-hub-api.pages.dev `
  --api-fallback https://pumba-hub-api.<subdomain>.workers.dev
```

lalu push `loader/loader.lua` yang baru.

## Web publik

Buka `https://pumba-hub-api.pages.dev/` → cuma halaman **"Welcome to PUMBA HUB"**. Tidak ada data, tidak ada form, tidak ada link ke panel.

## Admin panel (rahasia)

Panel admin **tidak** ada di `/admin`. Path-nya diambil dari secret `ADMIN_PATH` (contoh `/panel-xxxxxxxxxxxx`).

- Kalau `ADMIN_PATH` belum di-set → semua path admin balas `404`, panel mati total.
- Path admin tidak ditulis di repo (secret Worker), jadi orang tidak bisa menebak.
- Di dalam panel tetap ada lapisan kedua: header `Authorization: Bearer <ADMIN_TOKEN>`.

Buka `https://pumba-hub-api.pages.dev<ADMIN_PATH>` di browser.

- Isi **API Base** = URL Worker, **Admin Token** = `ADMIN_TOKEN`.
- **Buat Key**: pilih plan (`all` / `chop_egg`), durasi hari (0 = permanen), jumlah, catatan.
- **Daftar Key**: cari key/hwid, reset HWID, ubah expiry, ban/unban, hapus.
- **Game Mapping**: tambah `PlaceId` → `slug` (nama file di `main/<slug>.lua`), on/off, hapus.
- **Link Ambil Key**: link Discord yang dipakai tombol AMBIL KEY di loader.

Admin panel disimpan di browser (localStorage), token tidak pernah ikut ke repo.

## API

Publik:

| Method | Path | Keterangan |
|---|---|---|
| GET | `/` | halaman "Welcome to PUMBA HUB" |
| POST | `/load` | body `{key, hwid, placeId}` → 200 = source Lua, 4xx = JSON `{ok:false, reason, message}` |
| POST | `/verify` | body `{key, hwid, placeId}` → `{ok:true}` (dipakai guard di dalam script) |
| GET | `/games` | daftar game aktif |
| GET | `/config` | link ambil key (dipakai loader) |
| GET | `/health` | cek hidup |

Rate limit (disimpan di D1, tabel `rate`):

| Bucket | Default | Var |
|---|---|---|
| `/load` per IP | 30 / menit | `RL_LOAD_IP_PER_MIN` |
| `/load` per key | 40 / jam | `RL_LOAD_KEY_PER_HOUR` |
| `/verify` per IP | 60 / menit | `RL_VERIFY_IP_PER_MIN` |

Lewat batas → `429 { ok:false, reason:"rate_limited" }`.

Reason error: `no_key`, `invalid_key`, `expired`, `banned`, `hwid_required`, `hwid_mismatch`, `unsupported_game`, `plan_mismatch`, `script_missing`, `rate_limited`.

Admin (header `Authorization: Bearer <ADMIN_TOKEN>`, semua di bawah `<ADMIN_PATH>`): `/keys`, `/keys/ban`, `/keys/reset-hwid`, `/keys/expiry`, `/games`, `/settings`, `/purge-cache`.

## Update script

1. Build ulang `main/<slug>.lua` (obfuscated) → push ke repo private `pumba-scripts`.
2. Tunggu cache Worker habis (default 60 detik) atau `POST <ADMIN_PATH>/purge-cache`.

Loader tidak perlu di-update kalau cuma ganti isi script.

## Nambah game baru

Satu key berlaku untuk semua game (plan `all`), jadi nggak perlu bikin key baru
tiap nambah game — cukup daftarkan game-nya.

**1. Taruh source script**

`sb_scripts\pumba_<slug>.lua` — satu file, self-contained (logic + UI PUMBA
menyatu, tanpa `require`). Contoh: `sb_scripts\pumba_pet_sim.lua` untuk slug
`pet_sim`.

Guard key **otomatis di-prepend** saat build, jadi script baru langsung kena
key-gate + HWID tanpa kerja tambahan. Jangan tulis guard sendiri.

**2. Daftarkan game di panel admin**

Buka `https://pumba-hub-api.pages.dev<ADMIN_PATH>` → bagian **Game Mapping**:

| Kolom | Isi |
|---|---|
| PlaceId | `game.PlaceId` game itu (angka) |
| Slug | nama file tanpa `.lua`, mis. `pet_sim` |
| Nama Game | bebas, buat tampilan |

Lalu **TAMBAH**. (Alternatif via API: `POST <ADMIN_PATH>/games {placeId, slug, name, enabled}`)

**3. Build**

```powershell
python sb_scripts\pumba_publish_build.py --prometheus --game pet_sim
```

Hasil: `pumba_publish_scripts\main\pet_sim.lua` (obfuscated, guard menyatu).
Beberapa game sekaligus: `--game pet_sim,other_game`. Tanpa `--game` = `chop_egg`.

**4. Push repo private**

```powershell
cd pumba_publish_scripts
git add -A; git commit -m "add pet_sim"; git push
```

**5. Purge cache**

```powershell
curl -X POST -H "Authorization: Bearer <ADMIN_TOKEN>" "https://pumba-hub-api.pages.dev<ADMIN_PATH>/purge-cache"
```

Atau tunggu 60 detik (cache Worker).

**6. Tes**

Masuk ke game itu di Roblox → jalankan loader yang sama. Loader baca
`game.PlaceId`, Worker cari slug-nya di tabel `games`, lalu kirim
`main/<slug>.lua`. Key lama (plan `all`) langsung jalan.

Kalau mau key khusus satu game: di panel **Buat Key** pilih plan sesuai slug
(dropdown-nya otomatis ikut daftar Game Mapping).

**Catatan:** loader **tidak perlu** di-build ulang saat nambah game — mapping
game ada di D1, bukan di loader. Build ulang loader cuma kalau ganti URL API,
link Discord, atau kode loader.

## Obfuscator

Ada 3 pilihan di `sb_scripts/pumba_publish_build.py`:

| Mode | Perintah | Keterangan |
|---|---|---|
| Lokal | `python pumba_publish_build.py` | `pumba_obf.py` (XOR string table). Gratis, jalan offline. |
| Prometheus | `python pumba_publish_build.py --prometheus` | Open source, jalan **lokal** (register VM + string encrypt + anti-tamper). Gratis. |
| Luraph | `python pumba_publish_build.py --luraph` | Luraph API v15 (VM). Perlu kredit/plan berbayar. |

### Prometheus (gratis, lokal)

Obfuscator Lua open source: https://github.com/prometheus-lua/Prometheus

Sekali setup:

```powershell
git clone --depth 1 https://github.com/prometheus-lua/Prometheus.git sb_tmp\Prometheus
# butuh interpreter `lua` di PATH (Lua 5.1+ atau LuaJIT)
```

Build:

```powershell
python sb_scripts\pumba_publish_build.py --prometheus --api "https://pumba-hub-api.pages.dev" --api-fallback "https://pumba-hub-api.pumba-hub.workers.dev"
python sb_scripts\pumba_publish_build.py --prometheus --prom-loader   # loader ikut di-obf (opsional)
python sb_scripts\pumba_publish_build.py --prometheus --prom-config sb_scripts\pumba_prom_light.lua
```

Config default (`sb_scripts/pumba_prom_vm_compact.lua`): `EncryptStrings` → `Vmify` → `AntiTamper`.

**Loader default-nya plaintext** (tidak diobfuscate). Isinya cuma URL API + link
Discord, nggak ada rahasia — key dibaca dari file saat runtime. Bikin gampang
debug & nambah game. Pakai `--prom-loader` / `--lura-loader` kalau memang mau
loader ikut di-obf.

**Patch data VM (`sb_scripts/pumba_prom_data.lua`)** dipasang otomatis ke
`sb_tmp/Prometheus/src/prometheus/vm/data.lua` (backup aslinya di `data.lua.orig`).
Encoder bawaan Prometheus nulis data VM sebagai tabel Lua literal `{id,key,val}` —
buat `main` itu jadi **13.3 MB**. Patch ini nulis satu string base64 (tabel
dikelompokkan per id, key array implisit, varint zigzag, dedup tabel identik,
+ XOR posisi `i*k`) → **jauh lebih kecil** dan tetap format `rebuild(x, count, root)`.

**Catatan ukuran:** Vmify itu mahal, karena semua fungsi dikompilasi jadi
instruksi register VM. Dengan encoder padat v5: `main` (588 KB) → **~2.7 MB**,
obfuscate ~17 detik, decode VM ~0.7 detik. Bandingkan dengan encoder bawaan
Prometheus: 13.3 MB dan decode ~4.7 detik.

Kalau butuh yang lebih ringan tanpa VM (string encrypt + constant array + anti
tamper, ukuran ~2.3 MB, decode ~0.06 detik): pakai
`--prom-config sb_scripts/pumba_prom_light.lua`.

### Luraph (berbayar)

Butuh API key + kredit dari https://lura.ph/dashboard/account (bagian **API Details**):

```powershell
# cara 1: file (tidak pernah di-commit, ada di .gitignore)
Set-Content sb_scripts\.luraph_key "API_KEY_KAMU"

# cara 2: env var
$env:LURAPH_API_KEY = "API_KEY_KAMU"
```

API key saja tidak cukup — akun juga butuh **kredit/token** (`$1` per obfuscation) atau subscription. Tanpa itu → `HTTP 402`.

Cek key + lihat node/opsi yang tersedia:

```powershell
python sb_scripts\pumba_luraph.py
```

Opsi tambahan:

```powershell
python pumba_publish_build.py --luraph --lura-loader
python pumba_publish_build.py --luraph --lura-node main-1
python pumba_publish_build.py --luraph --lura-opt TARGET_VERSION=Roblox
python pumba_publish_build.py --luraph --lura-opt STATIC_ENVIRONMENT=true
```

Default: `TARGET_VERSION` dipilih otomatis (`Roblox` diprioritaskan kalau ada di pilihan node), `STATIC_ENVIRONMENT` **tidak** dipaksa aktif (bisa merusak script yang pakai `getfenv`/`setfenv`), `enforceSettings=false` biar opsi non-wajib pakai default server.

`--luraph` meng-obfuscate `main` + `ui`. **Loader plaintext** kecuali ditambah `--lura-loader` — loader itu publik (URL API + link Discord) dan kalau obfuscate-nya rusak semua user kena. Jangan pakai `--lura-loader` sebelum tes di executor.

Luraph v15: hasil = VM bytecode, bukan string XOR. Jauh lebih susah dibaca daripada obfuscator lokal.

## Catatan keamanan

- Obfuscate cuma bikin ribet, bukan pengaman mutlak. Pengaman asli = key + HWID dicek di server.
- Jangan pernah taruh daftar key, token GitHub, atau `ADMIN_TOKEN` di repo public.
- `GH_TOKEN` cukup **read-only** ke repo private script.
- API key Luraph = akses berbayar ke akun kamu. Simpan di `.luraph_key` / env var, **jangan** di-commit.

### Guard verifikasi di script

Source `main/<slug>.lua` di-merge dengan guard (di `sb_scripts/pumba_guard_src.lua`) lalu diobfuscate bareng. Saat jalan, guard:

1. baca `pumba_key.txt` + HWID asli perangkat (`RbxAnalyticsService:GetClientId()`)
2. `POST /verify {key, hwid, placeId}`
3. gagal → `error()` → script berhenti sebelum logic jalan
4. sukses → cek ulang tiap 90 detik; kalau key di-ban / expired / HWID berubah → UI dihapus

Efeknya: file hasil copy ke PC lain atau key yang di-ban **tidak bisa dipakai**, walau file-nya masih ada.

Guard tidak bergantung pada loader — jadi `loadstring(readfile("chop_egg.lua"))()` tanpa loader tetap kena verifikasi.
