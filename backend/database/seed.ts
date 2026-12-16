import { randomUUID } from 'node:crypto';

import db from '../db.js';

try {
  const insertCountry = db.prepare(`
    INSERT INTO countries (
      country_id,
      name_ru,
      iso_code
    )
    VALUES (?, ?, ?)
    ON CONFLICT(iso_code) DO NOTHING
  `);

  const findCountry = db.prepare(`
    SELECT country_id
    FROM countries
    WHERE iso_code = ?
  `);

  const insertCity = db.prepare(`
    INSERT INTO cities (
      city_id,
      country_id,
      name_ru,
      description
    )
    VALUES (?, ?, ?, ?)
    ON CONFLICT(country_id, name_ru) DO NOTHING
  `);

  const seed = db.transaction(() => {
    insertCountry.run(
      randomUUID(),
      'Россия',
      'RU'
    );

    const country = findCountry.get('RU') as { country_id: string };

    const cities: Array<[string, string?]> = [
      ['Новосибирск'],
      ['Москва'],
      ['Казань']
    ];

    for (const [name, description] of cities) {
      insertCity.run(
        randomUUID(),
        country.country_id,
        name,
        description ?? null
      );
    }
  });

  seed();
} catch (error) {
  console.error('Ошибка заполнения базы:', (error as Error).message);
  process.exitCode = 1;
} finally {
  db.close();
}