-- npx wrangler d1 execute chommik --remote --file schema.sql   (safe to run again)
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, rec TEXT NOT NULL, own TEXT NOT NULL, budget TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS users_budget ON users(budget);
CREATE TABLE IF NOT EXISTS budgets(id TEXT PRIMARY KEY, v INTEGER NOT NULL DEFAULT 0, doc TEXT);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, user TEXT NOT NULL, until INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user);
CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY, budget TEXT NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries(id TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);
-- the code from an app like Authy: active is 0 until the first code was typed; last is the newest code used, so none works twice
CREATE TABLE IF NOT EXISTS factors(user TEXT PRIMARY KEY, secret TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0);
-- what each signed-in device is; id is the same as in sessions
CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, user TEXT NOT NULL, name TEXT NOT NULL, made INTEGER NOT NULL, seen INTEGER NOT NULL);
