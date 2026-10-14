-- k6r8.space Cloudflare D1 schema and initial import from the supplied data/projects.json.
-- Safe to run once in the new database. Existing project rows are not overwritten.
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip_hash TEXT PRIMARY KEY NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  window_started_at INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO projects (id, slug, data, created_at, updated_at) VALUES ('seed-luckshop', 'luckshop', '{"id":"seed-luckshop","slug":"luckshop","title":"luckshøp","category":"web design","summary":"Nowoczesny katalog produktów z naciskiem na czytelny UI i dopracowane detale.","description":"Projekt interfejsu sklepu z kategoriami, widokami produktów i przełączaniem walut. Obecny etap skupia się na poprawie struktury katalogu, wyglądu kart oraz wygodnej nawigacji.","tags":["HTML","CSS","JavaScript","UI/UX"],"status":"w budowie","theme":"blue","year":"2026","url":"","github":"","featured":true,"published":true,"coverImage":"","createdAt":"2026-10-03T10:00:00.000Z","updatedAt":"2026-10-03T10:00:00.000Z"}', '2026-10-03T10:00:00.000Z', '2026-10-03T10:00:00.000Z');
INSERT OR IGNORE INTO projects (id, slug, data, created_at, updated_at) VALUES ('seed-swiebodzin-bot', 'swiebodzin-bot', '{"id":"seed-swiebodzin-bot","slug":"swiebodzin-bot","title":"swiebodzin bot","category":"discord tools","summary":"Bot społecznościowy z modułami moderacji i narzędziami dla administracji.","description":"Projekt bota Discord rozwijanego modułowo. Założenia obejmują automoderację, logi, tickety, konkursy, role oraz wygodną konfigurację przez komendy i panel.","tags":["Node.js","Discord.js","Automation"],"status":"w budowie","theme":"violet","year":"2026","url":"","github":"","featured":false,"published":true,"coverImage":"","createdAt":"2026-10-07T10:00:00.000Z","updatedAt":"2026-10-07T10:00:00.000Z"}', '2026-10-07T10:00:00.000Z', '2026-10-07T10:00:00.000Z');
