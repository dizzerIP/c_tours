CREATE TABLE countries (
  country_id TEXT PRIMARY KEY NOT NULL,

  name_ru TEXT NOT NULL
    CHECK (length(trim(name_ru)) > 0),

  iso_code TEXT NOT NULL UNIQUE
    CHECK (
      length(iso_code) = 2
      AND iso_code GLOB '[A-Z][A-Z]'
    ),

  is_active INTEGER NOT NULL DEFAULT 1
    CHECK (is_active IN (0, 1)),

  created_at TEXT NOT NULL DEFAULT (
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  )
);

CREATE TABLE cities (
  city_id TEXT PRIMARY KEY NOT NULL,

  country_id TEXT NOT NULL
    REFERENCES countries(country_id)
    ON DELETE RESTRICT,

  name_ru TEXT NOT NULL
    CHECK (length(trim(name_ru)) > 0),

  description TEXT NOT NULL DEFAULT '',

  latitude REAL
    CHECK (latitude BETWEEN -90 AND 90),

  longitude REAL
    CHECK (longitude BETWEEN -180 AND 180),

  is_active INTEGER NOT NULL DEFAULT 1
    CHECK (is_active IN (0, 1)),

  created_at TEXT NOT NULL DEFAULT (
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),

  UNIQUE (country_id, name_ru)
);