// PUMBA HUB - Key API (Cloudflare Worker + D1)
// Endpoint publik:
//   GET  /                                         -> halaman "Welcome to PUMBA HUB"
//   POST /load     { key, hwid, placeId, gameId }  -> body = source Lua (text/plain)
//   GET  /games                                     -> daftar game yang didukung
//   GET  /config                                    -> link ambil key (publik)
//   GET  /health
// Panel admin (rahasia, path diambil dari secret ADMIN_PATH):
//   GET  <ADMIN_PATH>                               -> admin panel (HTML)
//   Endpoint admin (header: Authorization: Bearer <ADMIN_TOKEN>):
//   GET    <ADMIN_PATH>/keys?limit=100&q=
//   POST   <ADMIN_PATH>/keys            { plan, days, count, note }
//   POST   <ADMIN_PATH>/keys/ban        { key, banned }
//   POST   <ADMIN_PATH>/keys/reset-hwid { key }
//   POST   <ADMIN_PATH>/keys/expiry     { key, days }   (days=0 -> permanent)
//   DELETE <ADMIN_PATH>/keys            { key }
//   GET    <ADMIN_PATH>/games
//   POST   <ADMIN_PATH>/games           { placeId, slug, name, enabled }
//   DELETE <ADMIN_PATH>/games           { placeId }
//   GET    <ADMIN_PATH>/settings
//   POST   <ADMIN_PATH>/settings        { get_key_url, discord_url }
//   POST   <ADMIN_PATH>/purge-cache

const ADMIN_HTML = "﻿<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>PUMBA HUB - Admin Keys</title>\n<style>\n  :root {\n    --bg: #0d090a; --panel: #171112; --card: #1d1819; --stroke: #3a2a2c;\n    --text: #f4f0f1; --dim: #9e8f92; --accent: #e5484d; --accent-hover: #f06267;\n    --ok: #6fd68c; --err: #ff8c8f;\n  }\n  * { box-sizing: border-box; }\n  body {\n    margin: 0; background: var(--bg); color: var(--text);\n    font-family: \"Segoe UI\", system-ui, -apple-system, sans-serif; font-size: 14px;\n  }\n  header {\n    display: flex; align-items: center; gap: 12px; padding: 16px 22px;\n    border-bottom: 1px solid var(--stroke); background: var(--panel);\n  }\n  .logo {\n    width: 34px; height: 34px; border-radius: 9px; background: var(--card);\n    border: 1px solid var(--stroke); display: grid; place-items: center;\n    font-weight: 900; color: var(--accent); font-size: 18px;\n  }\n  h1 { font-size: 17px; margin: 0; font-weight: 800; letter-spacing: .3px; }\n  h1 span { color: var(--accent); }\n  .sub { font-size: 10px; color: var(--dim); letter-spacing: 1px; margin-top: 2px; }\n  main { max-width: 1100px; margin: 0 auto; padding: 22px; }\n  .card {\n    background: var(--panel); border: 1px solid var(--stroke); border-radius: 14px;\n    padding: 18px; margin-bottom: 18px;\n  }\n  .card h2 { margin: 0 0 14px; font-size: 12px; letter-spacing: 1px; color: #ff9da0; text-transform: uppercase; }\n  label { display: block; font-size: 11px; color: var(--dim); margin-bottom: 5px; }\n  input, select {\n    width: 100%; background: var(--card); border: 1px solid var(--stroke);\n    border-radius: 9px; padding: 10px 12px; color: var(--text); font-size: 13px; outline: none;\n  }\n  input:focus, select:focus { border-color: var(--accent); }\n  .row { display: flex; gap: 12px; flex-wrap: wrap; }\n  .row > div { flex: 1 1 160px; }\n  button {\n    background: var(--accent); color: #fff; border: 0; border-radius: 9px;\n    padding: 10px 16px; font-weight: 700; font-size: 12px; letter-spacing: .5px;\n    cursor: pointer; text-transform: uppercase;\n  }\n  button:hover { background: var(--accent-hover); }\n  button.ghost { background: var(--card); color: #ff9da0; border: 1px solid var(--stroke); }\n  button.ghost:hover { background: #241a1b; }\n  button.small { padding: 5px 10px; font-size: 10px; }\n  button.danger { background: #3a1416; color: #ff8c8f; border: 1px solid #5a2023; }\n  button.danger:hover { background: #4d1a1d; }\n  table { width: 100%; border-collapse: collapse; font-size: 12px; }\n  th, td { text-align: left; padding: 9px 8px; border-bottom: 1px solid #241a1b; }\n  th { color: var(--dim); font-size: 10px; letter-spacing: 1px; text-transform: uppercase; font-weight: 600; }\n  td.key { font-family: ui-monospace, Consolas, monospace; color: #ff9da0; white-space: nowrap; }\n  td.mono { font-family: ui-monospace, Consolas, monospace; color: var(--dim); font-size: 11px; }\n  .pill {\n    display: inline-block; padding: 2px 8px; border-radius: 20px; font-size: 10px;\n    font-weight: 700; letter-spacing: .5px;\n  }\n  .pill.ok { background: rgba(111, 214, 140, .14); color: var(--ok); }\n  .pill.err { background: rgba(255, 140, 143, .14); color: var(--err); }\n  .pill.warn { background: rgba(229, 72, 77, .16); color: #ff9da0; }\n  .status { font-size: 12px; margin-top: 12px; min-height: 18px; }\n  .status.ok { color: var(--ok); }\n  .status.err { color: var(--err); }\n  .actions { display: flex; gap: 6px; flex-wrap: wrap; }\n  .muted { color: var(--dim); font-size: 11px; }\n  .hidden { display: none; }\n</style>\n</head>\n<body>\n<header>\n  <div class=\"logo\">P</div>\n  <div>\n    <h1>PUMBA <span>HUB</span> â€” Admin</h1>\n    <div class=\"sub\">KEY MANAGEMENT</div>\n  </div>\n</header>\n\n<main>\n  <section class=\"card\">\n    <h2>Koneksi</h2>\n    <div class=\"row\">\n      <div style=\"flex:2 1 320px\">\n        <label>API Base (Worker URL)</label>\n        <input id=\"apiBase\" placeholder=\"https://pumba-hub.xxx.workers.dev\">\n      </div>\n      <div style=\"flex:2 1 260px\">\n        <label>Admin Token</label>\n        <input id=\"adminToken\" type=\"password\" placeholder=\"ADMIN_TOKEN\">\n        <div id=\"tokenHint\" class=\"muted\" style=\"margin-top:5px\">Tempel token di sini</div>\n      </div>\n      <div style=\"flex:0 0 130px; align-self: flex-end\">\n        <button id=\"btnSave\">SIMPAN &amp; TES</button>\n      </div>\n    </div>\n    <div id=\"connStatus\" class=\"status muted\">Belum terhubung.</div>\n  </section>\n\n  <section class=\"card\">\n    <h2>Link Ambil Key</h2>\n    <div class=\"row\">\n      <div style=\"flex:3 1 380px\">\n        <label>Link Discord (dipakai tombol AMBIL KEY di loader)</label>\n        <input id=\"getKeyUrl\" placeholder=\"https://discord.gg/xxxxxxxx\">\n      </div>\n      <div style=\"flex:0 0 150px; align-self: flex-end\">\n        <button id=\"btnSaveLink\">SIMPAN LINK</button>\n      </div>\n    </div>\n    <div id=\"linkStatus\" class=\"status\"></div>\n  </section>\n\n  <section class=\"card\">\n    <h2>Buat Key</h2>\n    <div class=\"row\">\n      <div>\n        <label>Plan / Game</label>\n        <select id=\"newPlan\">\n          <option value=\"all\">all (semua game)</option>\n          <option value=\"chop_egg\">chop_egg</option>\n        </select>\n      </div>\n      <div>\n        <label>Durasi (hari, 0 = permanen)</label>\n        <input id=\"newDays\" type=\"number\" value=\"30\" min=\"0\">\n      </div>\n      <div>\n        <label>Jumlah</label>\n        <input id=\"newCount\" type=\"number\" value=\"1\" min=\"1\" max=\"200\">\n      </div>\n      <div style=\"flex:2 1 220px\">\n        <label>Catatan (opsional)</label>\n        <input id=\"newNote\" placeholder=\"contoh: pembeli discord #1234\">\n      </div>\n      <div style=\"flex:0 0 130px; align-self: flex-end\">\n        <button id=\"btnCreate\">GENERATE</button>\n      </div>\n    </div>\n    <div id=\"createStatus\" class=\"status\"></div>\n    <div id=\"createResult\" style=\"margin-top:12px\"></div>\n  </section>\n\n  <section class=\"card\">\n    <h2>Daftar Key</h2>\n    <div class=\"row\" style=\"margin-bottom:12px\">\n      <div style=\"flex:1 1 300px\">\n        <label>Cari (key / hwid / catatan)</label>\n        <input id=\"search\" placeholder=\"PUMBA-... atau hwid\">\n      </div>\n      <div style=\"flex:0 0 120px; align-self: flex-end\">\n        <button id=\"btnRefresh\" class=\"ghost\">REFRESH</button>\n      </div>\n    </div>\n    <div style=\"overflow-x:auto\">\n      <table>\n        <thead>\n          <tr>\n            <th>Key</th><th>Plan</th><th>Status</th><th>Expiry</th>\n            <th>HWID</th><th>Dipakai</th><th>Aksi</th>\n          </tr>\n        </thead>\n        <tbody id=\"keysBody\">\n          <tr><td colspan=\"7\" class=\"muted\">Belum ada data.</td></tr>\n        </tbody>\n      </table>\n    </div>\n  </section>\n\n  <section class=\"card\">\n    <h2>Game Mapping</h2>\n    <div class=\"row\">\n      <div><label>PlaceId</label><input id=\"gPlace\" placeholder=\"86473586185495\"></div>\n      <div><label>Slug (nama file di main/)</label><input id=\"gSlug\" placeholder=\"chop_egg\"></div>\n      <div><label>Nama Game</label><input id=\"gName\" placeholder=\"Chop a Tree and Grow an Egg\"></div>\n      <div style=\"flex:0 0 130px; align-self: flex-end\"><button id=\"btnAddGame\">TAMBAH</button></div>\n    </div>\n    <div id=\"gameStatus\" class=\"status\"></div>\n    <div style=\"overflow-x:auto; margin-top:12px\">\n      <table>\n        <thead><tr><th>PlaceId</th><th>Slug</th><th>Nama</th><th>Status</th><th>Aksi</th></tr></thead>\n        <tbody id=\"gamesBody\"><tr><td colspan=\"5\" class=\"muted\">Belum ada data.</td></tr></tbody>\n      </table>\n    </div>\n  </section>\n</main>\n\n<script>\nconst LS = \"pumba_admin_cfg\";\nconst $ = (id) => document.getElementById(id);\n\n// Panel ini disajikan di path rahasia (secret ADMIN_PATH).\n// Path itu dipakai sebagai prefix semua request admin.\nconst ADMIN_BASE = location.pathname.replace(/\\/+$/, \"\");\n\nlet cfg = { api: \"\", token: \"\" };\ntry { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(LS) || \"{}\")); } catch (_) {}\ncfg.api = cleanBase(cfg.api);\ncfg.token = cleanToken(cfg.token);\n$(\"apiBase\").value = cfg.api || \"\";\n$(\"adminToken\").value = cfg.token || \"\";\nupdateTokenHint();\n\nfunction cleanBase(v) {\n  let s = String(v == null ? \"\" : v).trim().replace(/\\/+$/, \"\");\n  // kalau user paste URL lengkap (termasuk path panel), buang path-nya -> simpan origin saja\n  if (ADMIN_BASE && s.toLowerCase().endsWith(ADMIN_BASE.toLowerCase())) {\n    s = s.slice(0, s.length - ADMIN_BASE.length).replace(/\\/+$/, \"\");\n  }\n  s = s.replace(/\\/(load|games|config|health)$/i, \"\");\n  return s;\n}\n\nfunction cleanToken(v) {\n  let s = String(v == null ? \"\" : v).trim();\n  // buang kutip / backtick\n  s = s.replace(/^[\"'`]+|[\"'`]+$/g, \"\").trim();\n  // buang label yang ikut ke-paste: \"ADMIN_TOKEN = xxx\", \"Token: xxx\", \"Bearer xxx\"\n  s = s.replace(/^(admin[_\\s-]?token|token|bearer)\\s*[:=]?\\s*/i, \"\").trim();\n  s = s.replace(/^bearer\\s+/i, \"\").trim();\n  // kalau masih ada spasi/baris, ambil potongan yang paling mirip token\n  if (/\\s/.test(s)) {\n    const parts = s.split(/\\s+/).filter(Boolean);\n    const scored = parts.map((p) => ({\n      p: p.replace(/^[\"'`]+|[\"'`]+$/g, \"\"),\n      score: (p.length >= 12 ? 1000 : 0) + p.length,\n    }));\n    scored.sort((a, b) => b.score - a.score);\n    s = scored[0].p;\n  }\n  return s.trim();\n}\n\nfunction updateTokenHint() {\n  const raw = $(\"adminToken\").value.trim();\n  const clean = cleanToken(raw);\n  const hint = $(\"tokenHint\");\n  if (!hint) return;\n  if (!raw) {\n    hint.textContent = \"Tempel token di sini (contoh: pumba-admin-xxxxxxxxxxxxxxxx)\";\n    hint.className = \"muted\";\n    return;\n  }\n  if (clean !== raw) {\n    hint.textContent = \"Terdeteksi teks tambahan â€” token dirapikan jadi \" + clean.length + \" karakter: \" + clean.slice(0, 10) + \"...\" ;\n    hint.className = \"status ok\";\n  } else {\n    hint.textContent = clean.length + \" karakter\";\n    hint.className = \"muted\";\n  }\n}\n\nfunction saveCfg() {\n  let base = cleanBase($(\"apiBase\").value);\n  const token = cleanToken($(\"adminToken\").value);\n  $(\"apiBase\").value = base;\n  $(\"adminToken\").value = token;\n  cfg.api = base;\n  cfg.token = token;\n  localStorage.setItem(LS, JSON.stringify(cfg));\n  updateTokenHint();\n}\n\nfunction setStatus(el, msg, kind) {\n  const node = typeof el === \"string\" ? $(el) : el;\n  node.textContent = msg || \"\";\n  node.className = \"status \" + (kind || \"\");\n}\n\nasync function api(path, method, body) {\n  if (!cfg.api) throw new Error(\"API base belum diisi\");\n  const res = await fetch(cfg.api + ADMIN_BASE + path, {\n    method: method || \"GET\",\n    headers: {\n      \"content-type\": \"application/json\",\n      authorization: \"Bearer \" + cfg.token,\n    },\n    body: body ? JSON.stringify(body) : undefined,\n  });\n  const txt = await res.text();\n  let data = null;\n  try { data = JSON.parse(txt); } catch (_) { data = { raw: txt }; }\n  if (!res.ok) throw new Error((data && (data.message || data.reason)) || (\"HTTP \" + res.status));\n  return data;\n}\n\nconst fmtTime = (s) => {\n  if (!s) return \"-\";\n  const d = new Date(s * 1000);\n  return d.toLocaleString(\"id-ID\", { dateStyle: \"short\", timeStyle: \"short\" });\n};\nconst daysLeft = (s) => {\n  if (!s) return null;\n  return Math.ceil((s - Date.now() / 1000) / 86400);\n};\n\nfunction esc(v) {\n  return String(v == null ? \"\" : v).replace(/[&<>\"]/g, (c) => ({ \"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\" }[c]));\n}\n\nasync function testConn() {\n  saveCfg();\n  setStatus(\"connStatus\", \"Menghubungi \" + cfg.api + \" ...\", \"\");\n  try {\n    const r = await api(\"/keys?limit=1\", \"GET\");\n    setStatus(\"connStatus\", \"Terhubung. \" + (r.keys ? r.keys.length : 0) + \" key terbaca (sample).\", \"ok\");\n    await loadKeys();\n    await loadGames();\n    await loadSettings();\n  } catch (e) {\n    setStatus(\"connStatus\", \"Gagal: \" + e.message, \"err\");\n  }\n}\n\nasync function loadKeys() {\n  const q = $(\"search\").value.trim();\n  try {\n    const r = await api(\"/keys?limit=300\" + (q ? \"&q=\" + encodeURIComponent(q) : \"\"), \"GET\");\n    const rows = (r.keys || []).map((k) => {\n      const expired = k.expires_at && k.expires_at < (r.now || Date.now() / 1000);\n      let pill = '<span class=\"pill ok\">AKTIF</span>';\n      if (k.banned) pill = '<span class=\"pill err\">BANNED</span>';\n      else if (expired) pill = '<span class=\"pill warn\">EXPIRED</span>';\n      const left = daysLeft(k.expires_at);\n      const expText = k.expires_at ? fmtTime(k.expires_at) + (left != null ? \" (\" + left + \"h)\" : \"\") : \"permanen\";\n      return `<tr>\n        <td class=\"key\">${esc(k.key)}</td>\n        <td>${esc(k.plan)}</td>\n        <td>${pill}</td>\n        <td class=\"mono\">${esc(expText)}</td>\n        <td class=\"mono\">${k.hwid ? esc(String(k.hwid).slice(0, 16)) + \"...\" : \"-\"}</td>\n        <td class=\"mono\">${k.last_used_at ? fmtTime(k.last_used_at) : \"-\"}</td>\n        <td><div class=\"actions\">\n          <button class=\"small ghost\" onclick=\"resetHwid('${esc(k.key)}')\">RESET HWID</button>\n          <button class=\"small ghost\" onclick=\"setExpiry('${esc(k.key)}')\">SET 30H</button>\n          <button class=\"small ghost\" onclick=\"toggleBan('${esc(k.key)}', ${k.banned ? 0 : 1})\">${k.banned ? \"UNBAN\" : \"BAN\"}</button>\n          <button class=\"small danger\" onclick=\"delKey('${esc(k.key)}')\">HAPUS</button>\n        </div></td>\n      </tr>`;\n    }).join(\"\");\n    $(\"keysBody\").innerHTML = rows || '<tr><td colspan=\"7\" class=\"muted\">Belum ada key.</td></tr>';\n  } catch (e) {\n    setStatus(\"connStatus\", \"Gagal load key: \" + e.message, \"err\");\n  }\n}\n\nasync function loadSettings() {\n  try {\n    const r = await api(\"/settings\", \"GET\");\n    const url = r.get_key_url || r.discord_url || \"\";\n    if (url) $(\"getKeyUrl\").value = url;\n    setStatus(\"linkStatus\", url ? \"Link aktif: \" + url : \"Belum ada link (tombol AMBIL KEY akan bilang belum diatur).\", url ? \"ok\" : \"\");\n  } catch (e) {\n    setStatus(\"linkStatus\", \"Gagal load link: \" + e.message, \"err\");\n  }\n}\n\nasync function loadGames() {\n  try {\n    const r = await api(\"/games\", \"GET\");\n    const rows = (r.games || []).map((g) => `<tr>\n      <td class=\"mono\">${esc(g.place_id)}</td>\n      <td class=\"key\">${esc(g.slug)}</td>\n      <td>${esc(g.name)}</td>\n      <td>${g.enabled ? '<span class=\"pill ok\">ON</span>' : '<span class=\"pill err\">OFF</span>'}</td>\n      <td><div class=\"actions\">\n        <button class=\"small ghost\" onclick=\"toggleGame(${g.place_id}, '${esc(g.slug)}', '${esc(g.name).replace(/'/g, \"&#39;\")}', ${g.enabled ? 0 : 1})\">${g.enabled ? \"MATIKAN\" : \"NYALAKAN\"}</button>\n        <button class=\"small danger\" onclick=\"delGame(${g.place_id})\">HAPUS</button>\n      </div></td>\n    </tr>`).join(\"\");\n    $(\"gamesBody\").innerHTML = rows || '<tr><td colspan=\"5\" class=\"muted\">Belum ada game.</td></tr>';\n    // Plan / Game dropdown ikut daftar game (nggak perlu edit HTML tiap nambah game)\n    const sel = $(\"newPlan\");\n    if (sel) {\n      const cur = sel.value;\n      const opts = ['<option value=\"all\">all (semua game)</option>']\n        .concat((r.games || []).map((g) => `<option value=\"${esc(g.slug)}\">${esc(g.slug)} — ${esc(g.name)}</option>`));\n      sel.innerHTML = opts.join(\"\");\n      if (cur && (cur === \"all\" || (r.games || []).some((g) => g.slug === cur))) sel.value = cur;\n    }\n  } catch (e) {\n    setStatus(\"gameStatus\", \"Gagal load game: \" + e.message, \"err\");\n  }\n}\n\nwindow.resetHwid = async (key) => {\n  try { await api(\"/keys/reset-hwid\", \"POST\", { key }); await loadKeys(); }\n  catch (e) { setStatus(\"connStatus\", \"Gagal reset: \" + e.message, \"err\"); }\n};\nwindow.setExpiry = async (key) => {\n  const days = prompt(\"Set expiry berapa hari dari sekarang? (0 = permanen)\", \"30\");\n  if (days === null) return;\n  try { await api(\"/keys/expiry\", \"POST\", { key, days: parseInt(days, 10) || 0 }); await loadKeys(); }\n  catch (e) { setStatus(\"connStatus\", \"Gagal set expiry: \" + e.message, \"err\"); }\n};\nwindow.toggleBan = async (key, banned) => {\n  try { await api(\"/keys/ban\", \"POST\", { key, banned: !!banned }); await loadKeys(); }\n  catch (e) { setStatus(\"connStatus\", \"Gagal ban: \" + e.message, \"err\"); }\n};\nwindow.delKey = async (key) => {\n  if (!confirm(\"Hapus key \" + key + \"?\")) return;\n  try { await api(\"/keys\", \"DELETE\", { key }); await loadKeys(); }\n  catch (e) { setStatus(\"connStatus\", \"Gagal hapus: \" + e.message, \"err\"); }\n};\nwindow.toggleGame = async (placeId, slug, name, enabled) => {\n  try { await api(\"/games\", \"POST\", { placeId, slug, name, enabled: !!enabled }); await loadGames(); }\n  catch (e) { setStatus(\"gameStatus\", \"Gagal: \" + e.message, \"err\"); }\n};\nwindow.delGame = async (placeId) => {\n  if (!confirm(\"Hapus mapping place \" + placeId + \"?\")) return;\n  try { await api(\"/games\", \"DELETE\", { placeId }); await loadGames(); }\n  catch (e) { setStatus(\"gameStatus\", \"Gagal: \" + e.message, \"err\"); }\n};\n\n$(\"btnSave\").onclick = testConn;\n$(\"btnRefresh\").onclick = loadKeys;\n$(\"adminToken\").oninput = updateTokenHint;\n\n$(\"btnSaveLink\").onclick = async () => {\n  saveCfg();\n  const url = $(\"getKeyUrl\").value.trim();\n  if (url && !/^https?:\\/\\//i.test(url)) {\n    setStatus(\"linkStatus\", \"Link harus diawali http:// atau https://\", \"err\");\n    return;\n  }\n  setStatus(\"linkStatus\", \"Menyimpan...\", \"\");\n  try {\n    await api(\"/settings\", \"POST\", { get_key_url: url, discord_url: url });\n    setStatus(\"linkStatus\", url ? \"Link tersimpan: \" + url : \"Link dikosongkan.\", \"ok\");\n  } catch (e) {\n    setStatus(\"linkStatus\", \"Gagal: \" + e.message, \"err\");\n  }\n};\n$(\"search\").oninput = () => { clearTimeout(window._st); window._st = setTimeout(loadKeys, 350); };\n\n$(\"btnCreate\").onclick = async () => {\n  saveCfg();\n  setStatus(\"createStatus\", \"Membuat key...\", \"\");\n  try {\n    const r = await api(\"/keys\", \"POST\", {\n      plan: $(\"newPlan\").value,\n      days: parseInt($(\"newDays\").value, 10) || 0,\n      count: parseInt($(\"newCount\").value, 10) || 1,\n      note: $(\"newNote\").value.trim(),\n    });\n    const lines = (r.created || []).map((k) => k.key);\n    $(\"createResult\").innerHTML =\n      '<div class=\"muted\" style=\"margin-bottom:6px\">' + lines.length + \" key dibuat:</div>\" +\n      '<textarea readonly style=\"width:100%;height:' + Math.min(200, 24 + lines.length * 20) + 'px;background:var(--card);color:#ff9da0;border:1px solid var(--stroke);border-radius:9px;padding:10px;font-family:ui-monospace,monospace;font-size:12px\">' +\n      esc(lines.join(\"\\n\")) + \"</textarea>\";\n    setStatus(\"createStatus\", \"OK, \" + lines.length + \" key dibuat.\", \"ok\");\n    await loadKeys();\n  } catch (e) {\n    setStatus(\"createStatus\", \"Gagal: \" + e.message, \"err\");\n  }\n};\n\n$(\"btnAddGame\").onclick = async () => {\n  saveCfg();\n  setStatus(\"gameStatus\", \"Menyimpan...\", \"\");\n  try {\n    await api(\"/games\", \"POST\", {\n      placeId: parseInt($(\"gPlace\").value, 10) || 0,\n      slug: $(\"gSlug\").value.trim(),\n      name: $(\"gName\").value.trim(),\n      enabled: true,\n    });\n    setStatus(\"gameStatus\", \"Game ditambahkan.\", \"ok\");\n    $(\"gPlace\").value = \"\"; $(\"gSlug\").value = \"\"; $(\"gName\").value = \"\";\n    await loadGames();\n  } catch (e) {\n    setStatus(\"gameStatus\", \"Gagal: \" + e.message, \"err\");\n  }\n};\n\nif (cfg.api && cfg.token) testConn();\n</script>\n</body>\n</html>\n";

const WELCOME_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PUMBA HUB</title>
<style>
  :root { --bg:#0d090a; --card:#171112; --stroke:#3a2a2c; --text:#f4f0f1; --dim:#9e8f92; --accent:#e5484d; }
  * { box-sizing:border-box; }
  body {
    margin:0; min-height:100vh; display:grid; place-items:center;
    background:radial-gradient(circle at 50% 0%, #1d1012 0%, var(--bg) 55%);
    color:var(--text); font-family:"Segoe UI", system-ui, -apple-system, sans-serif;
  }
  .wrap { text-align:center; padding:28px; }
  .logo {
    width:64px; height:64px; margin:0 auto 22px; border-radius:16px;
    background:var(--card); border:1px solid var(--stroke);
    display:grid; place-items:center; font-weight:900; font-size:30px; color:var(--accent);
    box-shadow:0 0 42px rgba(229,72,77,.16);
  }
  h1 { margin:0; font-size:26px; font-weight:800; letter-spacing:.6px; }
  h1 span { color:var(--accent); }
  p { margin:12px 0 0; font-size:13px; color:var(--dim); }
</style>
</head>
<body>
  <div class="wrap">
    <div class="logo">P</div>
    <h1>Welcome to <span>PUMBA HUB</span></h1>
    <p>Script hub untuk Solara.</p>
  </div>
</body>
</html>`;

const html = (body, status = 200) =>
  new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });

// Path panel admin diambil dari secret ADMIN_PATH (contoh: "/x7k2-pumba-panel").
// Kalau secret belum di-set -> panel admin mati total (semua path admin -> 404).
function adminPath(env) {
  const raw = String(env.ADMIN_PATH || "").trim().toLowerCase();
  if (!raw) return "";
  let p = raw.startsWith("/") ? raw : "/" + raw;
  p = p.replace(/\/+$/, "");
  return p;
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });

const text = (body, status = 200) =>
  new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
};

const now = () => Math.floor(Date.now() / 1000);

const normKey = (k) => String(k || "").trim().toUpperCase();

const scriptCache = new Map();

// ---------- rate limit (disimpan di D1, biar konsisten antar isolate) ----------
// Tabel `rate`: k (bucket), c (counter), reset (epoch detik).
async function rateLimitDb(env, scope, id, limit, windowSec) {
  const nowSec = Math.floor(Date.now() / 1000);
  const k = `${scope}:${id}`;
  // increment dulu; kalau bucket sudah lewat, reset ke 1
  await env.DB.prepare(
    `INSERT INTO rate (k, c, reset) VALUES (?, 1, ?)
     ON CONFLICT(k) DO UPDATE SET
       c = CASE WHEN rate.reset <= ? THEN 1 ELSE rate.c + 1 END,
       reset = CASE WHEN rate.reset <= ? THEN ? ELSE rate.reset END`
  )
    .bind(k, nowSec + windowSec, nowSec, nowSec, nowSec + windowSec)
    .run();
  const row = await env.DB.prepare("SELECT c, reset FROM rate WHERE k = ?").bind(k).first();
  if (!row) return { ok: true };
  const c = Number(row.c || 0);
  const reset = Number(row.reset || 0);
  if (c > limit) {
    return { ok: false, retryAfter: Math.max(1, reset - nowSec) };
  }
  return { ok: true };
}

// Bersih-bersih bucket kadaluarsa (dipanggil jarang, best-effort)
async function pruneRate(env) {
  try {
    await env.DB.prepare("DELETE FROM rate WHERE reset < ?").bind(Math.floor(Date.now() / 1000)).run();
  } catch (_) {}
}

function clientIp(request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for") ||
    "unknown"
  ).split(",")[0].trim();
}

// Validasi key + hwid + placeId. Dipakai /load dan /verify.
async function validateKey(env, body) {
  const key = normKey(body.key);
  const hwid = String(body.hwid || "").trim();
  const placeId = parseInt(body.placeId, 10) || 0;

  if (!key) return { error: "no_key", message: "Key kosong", status: 400 };
  if (!hwid || hwid.length < 8) {
    return { error: "hwid_required", message: "HWID tidak terbaca", status: 400 };
  }

  const row = await env.DB.prepare("SELECT * FROM keys WHERE key = ?").bind(key).first();
  if (!row) return { error: "invalid_key", message: "Key tidak ditemukan", status: 401 };
  if (row.banned) return { error: "banned", message: "Key diblokir", status: 403 };
  if (row.expires_at && row.expires_at < now()) {
    return { error: "expired", message: "Key sudah kedaluwarsa", status: 403 };
  }
  if (row.hwid && row.hwid !== hwid) {
    return { error: "hwid_mismatch", message: "Key terpakai di perangkat lain", status: 403 };
  }

  let game = null;
  if (placeId) {
    game = await env.DB.prepare("SELECT * FROM games WHERE place_id = ? AND enabled = 1")
      .bind(placeId)
      .first();
    if (!game) {
      return { error: "unsupported_game", message: "Game ini belum didukung", status: 404 };
    }
    if (row.plan && row.plan !== "all" && row.plan !== game.slug) {
      return {
        error: "plan_mismatch",
        message: "Key ini tidak berlaku untuk game ini",
        status: 403,
      };
    }
  } else {
    const fallback = await env.DB.prepare("SELECT * FROM games WHERE slug = ? AND enabled = 1")
      .bind(row.plan === "all" ? "" : row.plan)
      .first();
    game = fallback;
    if (!game) {
      return { error: "unsupported_game", message: "Game ini belum didukung", status: 404 };
    }
  }

  return { key, hwid, placeId, row, game };
}

function randChunk(n = 4) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const buf = new Uint8Array(n);
  crypto.getRandomValues(buf);
  for (let i = 0; i < n; i++) out += abc[buf[i] % abc.length];
  return out;
}

const makeKey = () => `PUMBA-${randChunk()}-${randChunk()}-${randChunk()}`;

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : {};
  } catch (_) {
    return {};
  }
}

function isAdmin(request, env) {
  const token = env.ADMIN_TOKEN;
  if (!token) return false;
  const auth = request.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const got = auth.slice(7).trim();
  if (got.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

async function fetchScript(env, slug) {
  const repo = env.GH_REPO;
  const ref = env.GH_REF || "main";
  const token = env.GH_TOKEN;
  if (!repo || !token) {
    return { error: "server_misconfig", message: "GH_REPO / GH_TOKEN belum diatur" };
  }
  const safeSlug = String(slug || "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeSlug) {
    return { error: "unsupported_game", message: "Game belum didukung" };
  }
  const cacheKey = `${repo}@${ref}/${safeSlug}`;
  const cached = scriptCache.get(cacheKey);
  const ttl = (parseInt(env.SCRIPT_CACHE_SECONDS || "60", 10) || 0) * 1000;
  if (cached && ttl > 0 && Date.now() - cached.at < ttl) {
    return cached.bytes ? { bytes: cached.bytes } : { body: cached.body };
  }
  const url = `https://api.github.com/repos/${repo}/contents/main/${safeSlug}.lua?ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github.raw",
      "user-agent": "pumba-hub-worker",
    },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return {
      error: "script_missing",
      message: `Script ${safeSlug} tidak bisa diambil (HTTP ${res.status})`,
      detail: detail.slice(0, 200),
    };
  }
  // File besar (hasil obfuscate VM bisa 10+ MB): jangan decode ke string dulu,
  // teruskan bytes apa adanya biar hemat CPU & memori isolate.
  const len = parseInt(res.headers?.get?.("content-length") || "0", 10) || 0;
  const tooBig = len > 1024 * 1024;
  if (tooBig && typeof res.arrayBuffer === "function") {
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 32) {
      return { error: "script_missing", message: "Script kosong" };
    }
    const bytes = new Uint8Array(buf);
    if (ttl > 0) scriptCache.set(cacheKey, { bytes, at: Date.now() });
    return { bytes };
  }
  const body = await res.text();
  if (!body || body.length < 32) {
    return { error: "script_missing", message: "Script kosong" };
  }
  if (ttl > 0) scriptCache.set(cacheKey, { body, at: Date.now() });
  return { body };
}

async function handleLoad(request, env) {
  const ip = clientIp(request);
  const ipLimit = parseInt(env.RL_LOAD_IP_PER_MIN || "30", 10) || 30;
  const rlIp = await rateLimitDb(env, "load-ip", ip, ipLimit, 60);
  if (Math.random() < 0.05) await pruneRate(env);
  if (!rlIp.ok) {
    return json(
      { ok: false, reason: "rate_limited", message: "Terlalu banyak percobaan, tunggu sebentar" },
      429
    );
  }

  const body = await readJson(request);
  const v = await validateKey(env, body);
  if (v.error) return json({ ok: false, reason: v.error, message: v.message }, v.status);

  const keyLimit = parseInt(env.RL_LOAD_KEY_PER_HOUR || "40", 10) || 40;
  const rlKey = await rateLimitDb(env, "load-key", v.key, keyLimit, 3600);
  if (!rlKey.ok) {
    return json(
      { ok: false, reason: "rate_limited", message: "Terlalu banyak percobaan, tunggu sebentar" },
      429
    );
  }

  const script = await fetchScript(env, v.game.slug);
  if (script.error) {
    return json({ ok: false, reason: script.error, message: script.message }, 502);
  }

  await env.DB.prepare(
    "UPDATE keys SET hwid = COALESCE(hwid, ?), last_used_at = ?, last_place_id = ? WHERE key = ?"
  )
    .bind(v.hwid, now(), v.placeId, v.key)
    .run();

  // Guard verifikasi sudah menyatu di dalam source script (di-merge saat build
  // lalu diobfuscate), jadi file hasil copy tetap minta verifikasi key+hwid.
  if (script.bytes) {
    return new Response(script.bytes, {
      status: 200,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "access-control-allow-origin": "*",
        "cache-control": "no-store",
      },
    });
  }
  return text(script.body, 200);
}

// POST /verify  { key, hwid, placeId } -> { ok:true } atau error (dipakai guard di script)
async function handleVerify(request, env) {
  const ip = clientIp(request);
  const ipLimit = parseInt(env.RL_VERIFY_IP_PER_MIN || "60", 10) || 60;
  const rlIp = await rateLimitDb(env, "verify-ip", ip, ipLimit, 60);
  if (!rlIp.ok) {
    return json(
      { ok: false, reason: "rate_limited", message: "Terlalu banyak percobaan, tunggu sebentar" },
      429
    );
  }
  const body = await readJson(request);
  const v = await validateKey(env, body);
  if (v.error) return json({ ok: false, reason: v.error, message: v.message }, v.status);
  await env.DB.prepare("UPDATE keys SET last_used_at = ?, last_place_id = ? WHERE key = ?")
    .bind(now(), v.placeId, v.key)
    .run();
  return json({ ok: true, valid: true, now: now() });
}

async function handleGames(env) {
  const { results } = await env.DB.prepare(
    "SELECT place_id, slug, name FROM games WHERE enabled = 1 ORDER BY name"
  ).all();
  return json({ ok: true, games: results || [] });
}

async function getSetting(env, key) {
  const row = await env.DB.prepare("SELECT v FROM settings WHERE k = ?").bind(key).first();
  return row && row.v ? String(row.v) : "";
}

async function handleConfig(env) {
  return json({
    ok: true,
    get_key_url: await getSetting(env, "get_key_url"),
    discord_url: await getSetting(env, "discord_url"),
  });
}

async function handleAdmin(request, env, url, base) {
  const full = url.pathname.toLowerCase();
  const path = full.slice(base.length) || "/";
  const method = request.method;

  if (method === "GET" && path === "/keys") {
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "200", 10) || 200, 1000);
    const q = (url.searchParams.get("q") || "").trim();
    let stmt;
    if (q) {
      const like = `%${q}%`;
      stmt = env.DB.prepare(
        "SELECT * FROM keys WHERE key LIKE ? OR note LIKE ? OR hwid LIKE ? ORDER BY created_at DESC LIMIT ?"
      ).bind(like, like, like, limit);
    } else {
      stmt = env.DB.prepare("SELECT * FROM keys ORDER BY created_at DESC LIMIT ?").bind(limit);
    }
    const { results } = await stmt.all();
    return json({ ok: true, keys: results || [], now: now() });
  }

  if (method === "POST" && path === "/keys") {
    const body = await readJson(request);
    const plan = String(body.plan || "all").trim() || "all";
    const days = parseInt(body.days || "0", 10) || 0;
    const count = Math.min(Math.max(parseInt(body.count || "1", 10) || 1, 1), 200);
    const note = String(body.note || "").slice(0, 200);
    const created = [];
    const exp = days > 0 ? now() + days * 86400 : null;
    for (let i = 0; i < count; i++) {
      const key = makeKey();
      await env.DB.prepare(
        "INSERT INTO keys (key, plan, created_at, expires_at, note) VALUES (?, ?, ?, ?, ?)"
      )
        .bind(key, plan, now(), exp, note)
        .run();
      created.push({ key, plan, expires_at: exp, note });
    }
    return json({ ok: true, created });
  }

  if (method === "POST" && path === "/keys/ban") {
    const body = await readJson(request);
    const key = normKey(body.key);
    const banned = body.banned ? 1 : 0;
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    await env.DB.prepare("UPDATE keys SET banned = ? WHERE key = ?").bind(banned, key).run();
    return json({ ok: true, key, banned: !!banned });
  }

  if (method === "POST" && path === "/keys/reset-hwid") {
    const body = await readJson(request);
    const key = normKey(body.key);
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    await env.DB.prepare("UPDATE keys SET hwid = NULL WHERE key = ?").bind(key).run();
    return json({ ok: true, key, hwid: null });
  }

  if (method === "POST" && path === "/keys/expiry") {
    const body = await readJson(request);
    const key = normKey(body.key);
    const days = parseInt(body.days || "0", 10) || 0;
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    const exp = days > 0 ? now() + days * 86400 : null;
    await env.DB.prepare("UPDATE keys SET expires_at = ? WHERE key = ?").bind(exp, key).run();
    return json({ ok: true, key, expires_at: exp });
  }

  if (method === "DELETE" && path === "/keys") {
    const body = await readJson(request);
    const key = normKey(body.key);
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    await env.DB.prepare("DELETE FROM keys WHERE key = ?").bind(key).run();
    return json({ ok: true, key, deleted: true });
  }

  if (method === "GET" && path === "/games") {
    const { results } = await env.DB.prepare("SELECT * FROM games ORDER BY name").all();
    return json({ ok: true, games: results || [] });
  }

  if (method === "POST" && path === "/games") {
    const body = await readJson(request);
    const placeId = parseInt(body.placeId, 10) || 0;
    const slug = String(body.slug || "").trim();
    const name = String(body.name || slug).trim();
    const enabled = body.enabled === false ? 0 : 1;
    if (!placeId || !slug) return json({ ok: false, message: "placeId & slug wajib" }, 400);
    await env.DB.prepare(
      `INSERT INTO games (place_id, slug, name, enabled, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(place_id) DO UPDATE SET slug = excluded.slug, name = excluded.name,
         enabled = excluded.enabled, updated_at = excluded.updated_at`
    )
      .bind(placeId, slug, name, enabled, now())
      .run();
    return json({ ok: true, placeId, slug, name, enabled: !!enabled });
  }

  if (method === "DELETE" && path === "/games") {
    const body = await readJson(request);
    const placeId = parseInt(body.placeId, 10) || 0;
    if (!placeId) return json({ ok: false, message: "placeId wajib" }, 400);
    await env.DB.prepare("DELETE FROM games WHERE place_id = ?").bind(placeId).run();
    return json({ ok: true, placeId, deleted: true });
  }

  if (method === "POST" && path === "/purge-cache") {
    scriptCache.clear();
    return json({ ok: true, cleared: true });
  }

  if (method === "GET" && path === "/settings") {
    return json({
      ok: true,
      get_key_url: await getSetting(env, "get_key_url"),
      discord_url: await getSetting(env, "discord_url"),
    });
  }

  if (method === "POST" && path === "/settings") {
    const body = await readJson(request);
    const out = {};
    for (const k of ["get_key_url", "discord_url"]) {
      if (typeof body[k] === "string") {
        const v = body[k].trim().slice(0, 300);
        await env.DB.prepare(
          "INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v"
        )
          .bind(k, v)
          .run();
        out[k] = v;
      }
    }
    return json({ ok: true, ...out });
  }

  return json({ ok: false, message: "endpoint admin tidak dikenal" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    try {
      if (request.method === "GET" && url.pathname === "/health") {
        return json({ ok: true, service: "pumba-hub-api", time: now() });
      }
      if (request.method === "POST" && url.pathname === "/load") {
        return await handleLoad(request, env);
      }
      if (request.method === "POST" && url.pathname === "/verify") {
        return await handleVerify(request, env);
      }
      if (request.method === "GET" && url.pathname === "/games") {
        return await handleGames(env);
      }
      if (request.method === "GET" && url.pathname === "/config") {
        return await handleConfig(env);
      }
      if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        return html(WELCOME_HTML);
      }
      const ap = adminPath(env);
      if (ap) {
        const lower = url.pathname.toLowerCase();
        if (lower === ap || lower.startsWith(ap + "/")) {
          if (request.method === "GET" && (lower === ap || lower === ap + "/")) {
            return html(ADMIN_HTML);
          }
          if (!isAdmin(request, env)) {
            return json({ ok: false, message: "unauthorized" }, 401);
          }
          return await handleAdmin(request, env, url, ap);
        }
      }
      return json({ ok: false, message: "not found" }, 404);
    } catch (err) {
      return json({ ok: false, reason: "server_error", message: String(err && err.message || err) }, 500);
    }
  },
};
