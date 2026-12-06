import db from '../db.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS trip_requests (
    request_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    country_id TEXT NOT NULL,
    tier TEXT NOT NULL,
    travelers INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    total REAL NOT NULL,
    per_person REAL NOT NULL,
    snapshot TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    comment TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_trip_requests_user
    ON trip_requests (user_id);
`);

console.log('Таблица trip_requests готова.');