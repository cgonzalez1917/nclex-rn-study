CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  name TEXT,
  page TEXT,
  question_id TEXT,
  message TEXT NOT NULL,
  user_agent TEXT
);
