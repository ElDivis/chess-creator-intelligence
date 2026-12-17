-- D1 binding PARTNERSHIPS_DB. The unique sequence provides optimistic locking.
CREATE TABLE IF NOT EXISTS team_events (
  market TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  payload TEXT NOT NULL,
  PRIMARY KEY (market, revision)
) WITHOUT ROWID;

-- Only bootstrap administrators can append grants or revocations.
CREATE TABLE IF NOT EXISTS team_roles (
  market TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  payload TEXT NOT NULL,
  PRIMARY KEY (market, revision)
) WITHOUT ROWID;
