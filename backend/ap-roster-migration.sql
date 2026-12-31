-- Add 20 disabled AP slots without altering existing Chinese 4 Honors students.
WITH RECURSIVE slots(n) AS (VALUES (1) UNION ALL SELECT n+1 FROM slots WHERE n<20)
INSERT OR IGNORE INTO roster(code) SELECT printf('AP-%02d',n) FROM slots;
