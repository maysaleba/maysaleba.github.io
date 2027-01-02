-- Price alerts (D1 binding: ALERTS_DB).
--
-- Apply with:
--   wrangler d1 execute <database> --file=migrations/0001_price_alerts.sql --remote
--
-- All timestamps are ISO-8601 UTC strings written by the Functions so
-- lexicographic comparisons (confirm_expires_at > now) are reliable.

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  confirmed_at TEXT,
  -- Last time a confirmation email went out (throttles resends; one link
  -- confirms the address for every pending watch).
  last_confirm_sent_at TEXT,
  -- Last time a "sign in to my watchlist" magic link went out (throttle).
  last_login_sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One-time magic links that sign a device in to its watchlist: a replacement
-- for "log in with email" (no passwords). Consumed by GET /api/alerts/login.
CREATE TABLE IF NOT EXISTS login_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Opaque watchlist tokens handed to a device after a confirmation succeeds.
-- Only the SHA-256 hash is stored; each confirmation issues a new token so a
-- user can stay signed in on more than one device.
CREATE TABLE IF NOT EXISTS identity_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_identity_tokens_subscriber
  ON identity_tokens(subscriber_id);

-- One row per (email, game). Removed rows are kept for audit; a new signup
-- creates a fresh pending row. The partial unique index makes sure a pending
-- or active watch cannot be duplicated.
CREATE TABLE IF NOT EXISTS watches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('switch', 'playstation', 'steam')),
  game_key TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  image TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'removed')),
  confirm_token_hash TEXT UNIQUE,
  confirm_expires_at TEXT,
  confirmed_at TEXT,
  removed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_watches_live_unique
  ON watches(subscriber_id, platform, game_key)
  WHERE status IN ('pending', 'active');

CREATE INDEX IF NOT EXISTS idx_watches_subscriber_status
  ON watches(subscriber_id, status);

-- Per-game active watch count for the "N watching" badge (/api/alerts/stats).
CREATE INDEX IF NOT EXISTS idx_watches_game_status
  ON watches(platform, game_key, status);

-- Last seen on-sale state per game so the daily catalog diff can detect
-- off -> on transitions (the alert trigger).
CREATE TABLE IF NOT EXISTS game_state (
  platform TEXT NOT NULL CHECK (platform IN ('switch', 'playstation', 'steam')),
  game_key TEXT NOT NULL,
  title TEXT,
  on_sale INTEGER NOT NULL DEFAULT 0 CHECK (on_sale IN (0, 1)),
  sale_started TEXT,
  last_checked_at TEXT NOT NULL,
  PRIMARY KEY (platform, game_key)
);

-- One alert email per watch per sale event. The unique key makes a repeated
-- catalog run idempotent.
CREATE TABLE IF NOT EXISTS alert_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  watch_id INTEGER NOT NULL REFERENCES watches(id) ON DELETE CASCADE,
  sale_started TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (watch_id, sale_started)
);
