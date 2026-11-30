-- Un estado de demo independiente por visitante (cookie demo_sid).
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY);
CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  base_bookings INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_updated ON sessions(updated_at);
CREATE INDEX IF NOT EXISTS sessions_ip_created ON sessions(ip, created_at);
INSERT OR IGNORE INTO schema_migrations(version) VALUES (2);
