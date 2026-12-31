CREATE TABLE IF NOT EXISTS roster (
 code TEXT PRIMARY KEY, label TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 0,
 verifier TEXT, attempts INTEGER NOT NULL DEFAULT 0, attempt_until INTEGER NOT NULL DEFAULT 0,
 last_sign_in TEXT, sign_in_count INTEGER NOT NULL DEFAULT 0
);
WITH RECURSIVE slots(n) AS (VALUES (1) UNION ALL SELECT n+1 FROM slots WHERE n<20)
INSERT OR IGNORE INTO roster(code) SELECT printf('4H-%02d',n) FROM slots;
-- Add 20 disabled AP slots without altering existing Chinese 4 Honors students.
WITH RECURSIVE slots(n) AS (VALUES (1) UNION ALL SELECT n+1 FROM slots WHERE n<20)
INSERT OR IGNORE INTO roster(code) SELECT printf('AP-%02d',n) FROM slots;
CREATE TABLE IF NOT EXISTS ap_writing_submissions (
  code TEXT NOT NULL REFERENCES roster(code),
  activity TEXT NOT NULL,
  response TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('manual','left-page')),
  PRIMARY KEY(code,activity)
);
