CREATE TABLE IF NOT EXISTS mcp_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  key_id TEXT,
  ip TEXT,
  user_agent TEXT,
  tool TEXT NOT NULL,
  params_hash TEXT NOT NULL,
  duration_ms REAL NOT NULL,
  success INTEGER NOT NULL CHECK (success IN (0, 1)),
  error_code INTEGER,
  event_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mcp_audit_timestamp ON mcp_audit_events(timestamp);
CREATE INDEX IF NOT EXISTS idx_mcp_audit_key_timestamp ON mcp_audit_events(key_id, timestamp);
