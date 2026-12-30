// PUMBA HUB - Key API (Cloudflare Worker + D1)
// Endpoint publik:
//   POST /load     { key, hwid, placeId, gameId }  -> body = source Lua (text/plain)
//   GET  /games                                     -> daftar game yang didukung
//   GET  /health
//   GET  /admin                                     -> admin panel (HTML)
// Endpoint admin (header: Authorization: Bearer <ADMIN_TOKEN>):
//   GET    /admin/keys?limit=100&q=
//   POST   /admin/keys            { plan, days, count, note }
//   POST   /admin/keys/ban        { key, banned }
//   POST   /admin/keys/reset-hwid { key }
//   POST   /admin/keys/expiry     { key, days }        (days=0 -> permanent)
//   DELETE /admin/keys            { key }
//   GET    /admin/games
//   POST   /admin/games           { placeId, slug, name, enabled }
//   DELETE /admin/games           { placeId }
//   POST   /admin/purge-cache

import ADMIN_HTML from "./admin_html.js";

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
    return { body: cached.body };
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
  const body = await res.text();
  if (!body || body.length < 32) {
    return { error: "script_missing", message: "Script kosong" };
  }
  if (ttl > 0) scriptCache.set(cacheKey, { body, at: Date.now() });
  return { body };
}

async function handleLoad(request, env) {
  const body = await readJson(request);
  const key = normKey(body.key);
  const hwid = String(body.hwid || "").trim();
  const placeId = parseInt(body.placeId, 10) || 0;

  if (!key) return json({ ok: false, reason: "no_key", message: "Key kosong" }, 400);
  if (!hwid || hwid.length < 8) {
    return json({ ok: false, reason: "hwid_required", message: "HWID tidak terbaca" }, 400);
  }

  const row = await env.DB.prepare("SELECT * FROM keys WHERE key = ?").bind(key).first();
  if (!row) return json({ ok: false, reason: "invalid_key", message: "Key tidak ditemukan" }, 401);
  if (row.banned) return json({ ok: false, reason: "banned", message: "Key diblokir" }, 403);
  if (row.expires_at && row.expires_at < now()) {
    return json({ ok: false, reason: "expired", message: "Key sudah kedaluwarsa" }, 403);
  }
  if (row.hwid && row.hwid !== hwid) {
    return json({ ok: false, reason: "hwid_mismatch", message: "Key terpakai di perangkat lain" }, 403);
  }

  let game = null;
  if (placeId) {
    game = await env.DB.prepare("SELECT * FROM games WHERE place_id = ? AND enabled = 1")
      .bind(placeId)
      .first();
    if (!game) {
      return json({ ok: false, reason: "unsupported_game", message: "Game ini belum didukung" }, 404);
    }
    if (row.plan && row.plan !== "all" && row.plan !== game.slug) {
      return json(
        { ok: false, reason: "plan_mismatch", message: "Key ini tidak berlaku untuk game ini" },
        403
      );
    }
  } else {
    const fallback = await env.DB.prepare("SELECT * FROM games WHERE slug = ? AND enabled = 1")
      .bind(row.plan === "all" ? "" : row.plan)
      .first();
    game = fallback;
    if (!game) {
      return json({ ok: false, reason: "unsupported_game", message: "Game ini belum didukung" }, 404);
    }
  }

  const script = await fetchScript(env, game.slug);
  if (script.error) {
    return json({ ok: false, reason: script.error, message: script.message }, 502);
  }

  await env.DB.prepare(
    "UPDATE keys SET hwid = COALESCE(hwid, ?), last_used_at = ?, last_place_id = ? WHERE key = ?"
  )
    .bind(hwid, now(), placeId, key)
    .run();

  return text(script.body, 200);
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

async function handleAdmin(request, env, url) {
  const path = url.pathname;
  const method = request.method;

  if (method === "GET" && path === "/admin/keys") {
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

  if (method === "POST" && path === "/admin/keys") {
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

  if (method === "POST" && path === "/admin/keys/ban") {
    const body = await readJson(request);
    const key = normKey(body.key);
    const banned = body.banned ? 1 : 0;
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    await env.DB.prepare("UPDATE keys SET banned = ? WHERE key = ?").bind(banned, key).run();
    return json({ ok: true, key, banned: !!banned });
  }

  if (method === "POST" && path === "/admin/keys/reset-hwid") {
    const body = await readJson(request);
    const key = normKey(body.key);
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    await env.DB.prepare("UPDATE keys SET hwid = NULL WHERE key = ?").bind(key).run();
    return json({ ok: true, key, hwid: null });
  }

  if (method === "POST" && path === "/admin/keys/expiry") {
    const body = await readJson(request);
    const key = normKey(body.key);
    const days = parseInt(body.days || "0", 10) || 0;
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    const exp = days > 0 ? now() + days * 86400 : null;
    await env.DB.prepare("UPDATE keys SET expires_at = ? WHERE key = ?").bind(exp, key).run();
    return json({ ok: true, key, expires_at: exp });
  }

  if (method === "DELETE" && path === "/admin/keys") {
    const body = await readJson(request);
    const key = normKey(body.key);
    if (!key) return json({ ok: false, message: "key kosong" }, 400);
    await env.DB.prepare("DELETE FROM keys WHERE key = ?").bind(key).run();
    return json({ ok: true, key, deleted: true });
  }

  if (method === "GET" && path === "/admin/games") {
    const { results } = await env.DB.prepare("SELECT * FROM games ORDER BY name").all();
    return json({ ok: true, games: results || [] });
  }

  if (method === "POST" && path === "/admin/games") {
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

  if (method === "DELETE" && path === "/admin/games") {
    const body = await readJson(request);
    const placeId = parseInt(body.placeId, 10) || 0;
    if (!placeId) return json({ ok: false, message: "placeId wajib" }, 400);
    await env.DB.prepare("DELETE FROM games WHERE place_id = ?").bind(placeId).run();
    return json({ ok: true, placeId, deleted: true });
  }

  if (method === "POST" && path === "/admin/purge-cache") {
    scriptCache.clear();
    return json({ ok: true, cleared: true });
  }

  if (method === "GET" && path === "/admin/settings") {
    return json({
      ok: true,
      get_key_url: await getSetting(env, "get_key_url"),
      discord_url: await getSetting(env, "discord_url"),
    });
  }

  if (method === "POST" && path === "/admin/settings") {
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
      if (request.method === "GET" && url.pathname === "/games") {
        return await handleGames(env);
      }
      if (request.method === "GET" && url.pathname === "/config") {
        return await handleConfig(env);
      }
      if (request.method === "GET" && url.pathname === "/admin") {
        return new Response(ADMIN_HTML, {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
        });
      }
      if (url.pathname.startsWith("/admin")) {
        if (!isAdmin(request, env)) {
          return json({ ok: false, message: "unauthorized" }, 401);
        }
        return await handleAdmin(request, env, url);
      }
      return json({ ok: false, message: "not found" }, 404);
    } catch (err) {
      return json({ ok: false, reason: "server_error", message: String(err && err.message || err) }, 500);
    }
  },
};
