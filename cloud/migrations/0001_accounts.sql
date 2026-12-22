-- Every table starts with mat187_ so it can share an existing database.
CREATE TABLE mat187_users (
  id TEXT PRIMARY KEY,              -- Discord user id
  name TEXT NOT NULL,               -- Discord display name
  version INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL DEFAULT '{}',  -- progress as JSON
  updated_at INTEGER NOT NULL
);
-- One-use tickets that hand a finished Discord sign-in back to the textbook.
CREATE TABLE mat187_tickets (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
-- Only the SHA-256 of a session token is stored.
CREATE TABLE mat187_sessions (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX mat187_sessions_user ON mat187_sessions (user_id);
CREATE INDEX mat187_sessions_expiry ON mat187_sessions (expires_at);
-- A random key, made here and never shown, that signs the sign-in state.
CREATE TABLE mat187_keys (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO mat187_keys VALUES ('state', lower(hex(randomblob(32))));
