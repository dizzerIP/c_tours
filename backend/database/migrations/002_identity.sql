CREATE TABLE users (
  user_id TEXT PRIMARY KEY NOT NULL,

  phone_number TEXT NOT NULL UNIQUE
    CHECK (
      length(phone_number) = 12
      AND substr(phone_number, 1, 2) = '+7'
      AND substr(phone_number, 3) NOT GLOB '*[^0-9]*'
    ),

  full_name TEXT,

  email TEXT COLLATE NOCASE UNIQUE,

  role TEXT NOT NULL DEFAULT 'user'
    CHECK (role IN ('user', 'manager', 'admin')),

  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'blocked', 'deleted')),

  created_at TEXT NOT NULL DEFAULT (
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),

  updated_at TEXT NOT NULL DEFAULT (
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  )
);

CREATE TABLE phone_otp (
  otp_id TEXT PRIMARY KEY NOT NULL,

  phone_number TEXT NOT NULL
    CHECK (
      length(phone_number) = 12
      AND substr(phone_number, 1, 2) = '+7'
      AND substr(phone_number, 3) NOT GLOB '*[^0-9]*'
    ),

  code_hash TEXT NOT NULL,

  attempts INTEGER NOT NULL DEFAULT 0
    CHECK (attempts BETWEEN 0 AND 5),

  created_at INTEGER NOT NULL,

  expires_at INTEGER NOT NULL,

  consumed_at INTEGER,

  CHECK (expires_at > created_at)
);

CREATE INDEX idx_phone_otp_phone_created
  ON phone_otp(phone_number, created_at DESC);

CREATE TABLE refresh_tokens (
  token_id TEXT PRIMARY KEY NOT NULL,

  user_id TEXT NOT NULL
    REFERENCES users(user_id)
    ON DELETE CASCADE,

  token_hash TEXT NOT NULL UNIQUE,

  created_at INTEGER NOT NULL,

  expires_at INTEGER NOT NULL,

  revoked_at INTEGER,

  replaced_by_token_id TEXT
    REFERENCES refresh_tokens(token_id),

  CHECK (expires_at > created_at)
);

CREATE INDEX idx_refresh_tokens_user
  ON refresh_tokens(user_id);