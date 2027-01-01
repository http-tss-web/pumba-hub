-- PUMBA HUB key system - Cloudflare D1 schema
-- Jalankan: wrangler d1 execute pumba_hub --file=./schema.sql --remote

CREATE TABLE IF NOT EXISTS keys (
  key TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'chop_egg',
  hwid TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  banned INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  last_used_at INTEGER,
  last_place_id INTEGER
);

CREATE INDEX IF NOT EXISTS idx_keys_plan ON keys(plan);

CREATE TABLE IF NOT EXISTS games (
  place_id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER
);

CREATE TABLE IF NOT EXISTS settings (
  k TEXT PRIMARY KEY,
  v TEXT
);

CREATE TABLE IF NOT EXISTS rate (
  k TEXT PRIMARY KEY,
  c INTEGER NOT NULL DEFAULT 0,
  reset INTEGER NOT NULL DEFAULT 0
);

INSERT INTO settings (k, v) VALUES ('get_key_url', '')
ON CONFLICT(k) DO NOTHING;

-- Log reset HWID self-service dari Discord bot (cooldown per key)
CREATE TABLE IF NOT EXISTS hwid_resets (
  key TEXT PRIMARY KEY,
  last_reset_at INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0
);
