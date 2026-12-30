-- Seed data: mapping game -> script
-- Jalankan setelah schema.sql:
--   wrangler d1 execute pumba_hub --file=./seed.sql --remote

INSERT INTO games (place_id, slug, name, enabled, updated_at)
VALUES (86473586185495, 'chop_egg', 'Chop a Tree and Grow an Egg', 1, strftime('%s','now'))
ON CONFLICT(place_id) DO UPDATE SET
  slug = excluded.slug,
  name = excluded.name,
  enabled = excluded.enabled,
  updated_at = excluded.updated_at;
