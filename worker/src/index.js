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

import ADMIN_HTML from "./admin_html.js";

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
