-- One-time action tokens embedded in price-drop alert emails.
--
-- Each alert email carries three links, each backed by its own token:
--   manage            -> signs this device in to /watchlist (issues an
--                        identity token, like the magic-link login)
--   unsubscribe_watch -> removes the watch for that one game
--   unsubscribe_all   -> removes every pending/active watch of the subscriber
--
-- Tokens are single-use; only their SHA-256 hash is stored.
--
-- Apply with:
--   wrangler d1 execute <database> --file=migrations/0002_alert_actions.sql --remote

CREATE TABLE IF NOT EXISTS action_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL CHECK (purpose IN ('manage', 'unsubscribe_watch', 'unsubscribe_all')),
  platform TEXT,
  game_key TEXT,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_action_tokens_subscriber
  ON action_tokens(subscriber_id);
