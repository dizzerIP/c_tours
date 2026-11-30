import { randomUUID } from 'node:crypto';

import db from '../db.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    event_id TEXT PRIMARY KEY,
    city_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    image_url TEXT,
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    price REAL NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (city_id) REFERENCES cities (city_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS hotels (
    hotel_id TEXT PRIMARY KEY,
    city_id TEXT NOT NULL,
    name TEXT NOT NULL,
    stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    price_per_night REAL NOT NULL,
    image_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (city_id) REFERENCES cities (city_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS carriers (
    carrier_id TEXT PRIMARY KEY,
    country_id TEXT NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'air',
    tier TEXT NOT NULL CHECK (tier IN ('budget', 'standard', 'premium')),
    price REAL NOT NULL,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (country_id) REFERENCES countries (country_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS packages (
    package_id TEXT PRIMARY KEY,
    country_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    days INTEGER NOT NULL,
    price REAL NOT NULL,
    discount_percent INTEGER NOT NULL DEFAULT 0,
    season TEXT,
    includes TEXT,
    transport TEXT,
    image_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (country_id) REFERENCES countries (country_id) ON DELETE CASCADE
  );
`);

const countries = db
  .prepare('SELECT country_id AS id, name_ru AS name FROM countries WHERE is_active = 1')
  .all();

const cities = db
  .prepare(
    'SELECT city_id AS id, country_id AS countryId, name_ru AS name FROM cities WHERE is_active = 1'
  )
  .all();

if (countries.length === 0 || cities.length === 0) {
  console.log('Сначала добавьте страны и города в админке.');
  process.exit(0);
}

const isEmpty = (table) =>
  db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n === 0;

const addDays = (days) =>
  new Date(Date.now() + days * 86400000).toLocaleDateString('sv-SE');

const img = (seed) => `https://picsum.photos/seed/${seed}/800/500`;

if (isEmpty('hotels')) {
  const insert = db.prepare(`
    INSERT INTO hotels (hotel_id, city_id, name, stars, price_per_night, image_url)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  cities.forEach((city, index) => {
    const k = 1 + (index % 3) * 0.1;

    insert.run(randomUUID(), city.id, `Отель «Уют», ${city.name}`, 3, Math.round(3500 * k), img(`h3-${index}`));
    insert.run(randomUUID(), city.id, `Гранд Отель ${city.name}`, 4, Math.round(7500 * k), img(`h4-${index}`));
    insert.run(randomUUID(), city.id, `${city.name} Палас`, 5, Math.round(16000 * k), img(`h5-${index}`));
  });
}

if (isEmpty('carriers')) {
  const insert = db.prepare(`
    INSERT INTO carriers (carrier_id, country_id, name, kind, tier, price, description)
    VALUES (?, ?, ?, 'air', ?, ?, ?)
  `);

  countries.forEach((country, index) => {
    const k = 1 + (index % 4) * 0.12;

    insert.run(randomUUID(), country.id, 'ЭкономАвиа', 'budget', Math.round(18000 * k), 'Перелёт туда и обратно, ручная кладь');
    insert.run(randomUUID(), country.id, 'Скайлайн', 'standard', Math.round(32000 * k), 'Перелёт туда и обратно, багаж 20 кг');
    insert.run(randomUUID(), country.id, 'Prime Airways', 'premium', Math.round(70000 * k), 'Бизнес-класс, багаж 2×32 кг, лаундж');
  });
}

if (isEmpty('events')) {
  const insert = db.prepare(`
    INSERT INTO events (event_id, city_id, title, description, category, image_url, starts_at, ends_at, price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  cities.forEach((city, index) => {
    insert.run(
      randomUUID(), city.id,
      `Гастрономический фестиваль: ${city.name}`,
      `Местная кухня, мастер-классы и дегустации в городе ${city.name}.`,
      'Еда', img(`e1-${index}`), addDays(5 + index * 2), addDays(8 + index * 2), 2500
    );

    insert.run(
      randomUUID(), city.id,
      `Ночной концерт под открытым небом`,
      `Живая музыка на главной площади города ${city.name}.`,
      'Музыка', img(`e2-${index}`), addDays(20 + index * 3), addDays(20 + index * 3), 4000
    );
  });
}

if (isEmpty('packages')) {
  const insert = db.prepare(`
    INSERT INTO packages (package_id, country_id, title, description, days, price, discount_percent, season, includes, transport, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  countries.forEach((country, index) => {
    insert.run(
      randomUUID(), country.id,
      `${country.name}: классический маршрут`,
      'Знакомство со страной за неделю.',
      7, 85000, 15, 'Зима',
      'Проживание в отеле 4★\nЗавтраки\nТрансфер из аэропорта\nОбзорные экскурсии',
      'Перелёт эконом-классом, трансфер на автобусе',
      img(`p1-${index}`)
    );

    insert.run(
      randomUUID(), country.id,
      `${country.name}: всё включено`,
      'Спокойный отдых с полным питанием.',
      10, 140000, 20, 'Межсезонье',
      'Проживание в отеле 5★\nВсё включено\nСтраховка\nСПА-программа',
      'Перелёт комфорт-классом, личный трансфер',
      img(`p2-${index}`)
    );
  });
}

console.log('Таблицы путешествий готовы, демо-данные добавлены.');