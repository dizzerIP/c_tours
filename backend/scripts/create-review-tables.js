import db from '../db.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS reviews (
    review_id TEXT PRIMARY KEY NOT NULL,
    target_type TEXT NOT NULL
      CHECK (target_type IN ('package', 'hotel', 'carrier', 'event')),
    target_id TEXT NOT NULL,
    user_id TEXT REFERENCES users (user_id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    )
  );

  CREATE INDEX IF NOT EXISTS idx_reviews_target
    ON reviews (target_type, target_id, created_at DESC);

  CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_user_target
    ON reviews (user_id, target_type, target_id)
    WHERE user_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS photos (
    photo_id TEXT PRIMARY KEY NOT NULL,
    target_type TEXT NOT NULL
      CHECK (target_type IN ('package', 'hotel', 'carrier', 'event')),
    target_id TEXT NOT NULL,
    url TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_photos_target
    ON photos (target_type, target_id, sort_order);
`);

console.log('Таблицы отзывов и фото готовы.');