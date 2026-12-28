-- Dedicated OG Games database. A profile only syncs bookmarks.
CREATE TABLE IF NOT EXISTS players (
  key_hash TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 32),
  saved TEXT NOT NULL CHECK(json_valid(saved) AND json_type(saved) = 'array'
    AND json_array_length(saved) <= 100)
) STRICT;

CREATE TABLE IF NOT EXISTS player_sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  player TEXT NOT NULL REFERENCES players(key_hash) ON DELETE CASCADE,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS sessions_by_player ON player_sessions(player, expires);
CREATE INDEX IF NOT EXISTS sessions_by_expiry ON player_sessions(expires);
