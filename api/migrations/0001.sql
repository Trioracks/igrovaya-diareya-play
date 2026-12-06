CREATE TABLE IF NOT EXISTS scores (
  run_id TEXT PRIMARY KEY NOT NULL,
  version TEXT NOT NULL,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 8),
  score INTEGER NOT NULL CHECK(score >= 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS scores_ranking ON scores(score DESC, created_at, run_id);

CREATE TABLE IF NOT EXISTS events (
  run_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  version TEXT NOT NULL,
  level INTEGER NOT NULL,
  attempt INTEGER NOT NULL,
  at_ms INTEGER NOT NULL,
  kind TEXT NOT NULL,
  zone TEXT NOT NULL,
  cause TEXT,
  value INTEGER,
  received_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (run_id, seq)
);
CREATE INDEX IF NOT EXISTS events_analysis ON events(version, level, zone, kind);
