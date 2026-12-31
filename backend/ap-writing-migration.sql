CREATE TABLE IF NOT EXISTS ap_writing_submissions (
  code TEXT NOT NULL REFERENCES roster(code),
  activity TEXT NOT NULL,
  response TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('manual','left-page')),
  PRIMARY KEY(code,activity)
);
