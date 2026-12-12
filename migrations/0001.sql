-- Timestamps use Unix seconds. No passwords, device secrets or plaintext bearer tokens.
CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE passkeys (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rp_id TEXT NOT NULL,
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL,
  backed_up INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX user_keys ON passkeys(user_id);
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX user_sessions ON sessions(user_id);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE flows (
  hash TEXT PRIMARY KEY NOT NULL,
  request TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX flow_expiry ON flows(expires);
CREATE TABLE ceremonies (
  hash TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL,
  challenge TEXT NOT NULL,
  user_id TEXT,
  name TEXT,
  session_hash TEXT,
  flow_hash TEXT,
  expires INTEGER NOT NULL
);
CREATE INDEX ceremony_expiry ON ceremonies(expires);
CREATE TABLE codes (
  hash TEXT PRIMARY KEY NOT NULL,
  session_hash TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
  client TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  scope TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX session_codes ON codes(session_hash);
CREATE INDEX code_expiry ON codes(expires);
CREATE TABLE tokens (
  hash TEXT PRIMARY KEY NOT NULL,
  session_hash TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
  client TEXT NOT NULL,
  scope TEXT NOT NULL
);
CREATE INDEX session_tokens ON tokens(session_hash);
CREATE TABLE rate_limit (
  bucket TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX rate_expiry ON rate_limit(expires);
