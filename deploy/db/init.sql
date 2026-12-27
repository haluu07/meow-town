\set ON_ERROR_STOP on
BEGIN;
REVOKE ALL ON DATABASE meow FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE ROLE meow_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT CONNECT ON DATABASE meow TO meow_api;
GRANT USAGE ON SCHEMA public TO meow_api;
ALTER ROLE meow_api SET statement_timeout = '5s';
ALTER ROLE meow_api SET idle_in_transaction_session_timeout = '8s';

CREATE TABLE players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (name ~ '^[A-Za-z0-9_]{3,24}$'),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX players_name ON players(lower(name));
CREATE TABLE sessions (
  token_digest bytea PRIMARY KEY,
  player uuid NOT NULL REFERENCES players ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE INDEX sessions_player ON sessions(player,created_at DESC);
CREATE TABLE saves (
  player uuid NOT NULL REFERENCES players ON DELETE CASCADE,
  game text NOT NULL CHECK(game IN ('main','light')),
  version integer NOT NULL CHECK(version>0),
  payload text NOT NULL CHECK(octet_length(payload)<=1250000),
  previous text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player,game)
);
GRANT SELECT,INSERT,DELETE ON players,sessions TO meow_api;
GRANT UPDATE(password_hash) ON players TO meow_api;
GRANT SELECT,INSERT,UPDATE ON saves TO meow_api;
COMMIT;
