import fs from 'node:fs';

import db from '../db.js';

const args = process.argv.slice(2);

function argValue(name) {
  const index = args.indexOf(name);

  if (index === -1 || !args[index + 1]) {
    return [];
  }

  return args[index + 1]
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value));
}

const tables = db
  .prepare(
    `SELECT name FROM sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`
  )
  .all()
  .map((row) => row.name);

const countriesTable = ['countries', 'travel_countries']
  .find((name) => tables.includes(name));

const citiesTable = ['cities', 'travel_cities']
  .find((name) => tables.includes(name));

if (!countriesTable || !citiesTable) {
  console.log('Не нашёл таблицы стран и городов. Таблицы в базе:');
  console.log(tables.join(', '));
  process.exit(1);
}

function primaryKey(table) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .find((column) => column.pk === 1)?.name;
}

function dependents(parent) {
  const result = [];

  for (const table of tables) {
    for (const fk of db
      .prepare(`PRAGMA foreign_key_list(${table})`)
      .all()) {
      if (fk.table === parent) {
        result.push({ table, column: fk.from });
      }
    }
  }

  return result;
}

const PROTECTED = /request|trip|order|booking|user|session|token|otp/i;

function plan(table, ids, steps) {
  if (ids.length === 0) {
    return;
  }

  const marks = ids.map(() => '?').join(',');

  for (const dep of dependents(table)) {
    if (PROTECTED.test(dep.table)) {
      throw new Error(
        `Таблица ${dep.table} ссылается на ${table}. ` +
          'Удаление остановлено, чтобы не потерять заявки или аккаунты.'
      );
    }

    const depKey = primaryKey(dep.table);

    if (!depKey) {
      steps.push({ table: dep.table, column: dep.column, ids });
      continue;
    }

    const rows = db
      .prepare(
        `SELECT ${depKey} AS id FROM ${dep.table}
         WHERE ${dep.column} IN (${marks})`
      )
      .all(...ids);

    plan(dep.table, rows.map((row) => row.id), steps);
  }

  steps.push({ table, column: primaryKey(table), ids });
}

const countryKey = primaryKey(countriesTable);
const cityKey = primaryKey(citiesTable);

const cityToCountry = db
  .prepare(`PRAGMA foreign_key_list(${citiesTable})`)
  .all()
  .find((fk) => fk.table === countriesTable)?.from;

const deleteCountries = argValue('--delete-countries');
const deleteCities = argValue('--delete-cities');
const confirmed = args.includes('--yes');

function label(row) {
  return (
    row.name ??
    row.name_ru ??
    row.title ??
    Object.values(row)[1] ??
    ''
  );
}

if (deleteCountries.length === 0 && deleteCities.length === 0) {
  const countries = db
    .prepare(`SELECT * FROM ${countriesTable}`)
    .all();

  const cities = db
    .prepare(`SELECT * FROM ${citiesTable}`)
    .all();

  console.log(`\nСтраны (${countriesTable}):`);

  console.table(
    countries.map((country) => ({
      id: country[countryKey],
      название: label(country),
      городов: cityToCountry
        ? cities.filter(
            (city) => city[cityToCountry] === country[countryKey]
          ).length
        : '?'
    }))
  );

  console.log(`Города (${citiesTable}):`);

  console.table(
    cities.map((city) => ({
      id: city[cityKey],
      название: label(city),
      страна: cityToCountry ? city[cityToCountry] : '?'
    }))
  );

  console.log(
    'Чтобы удалить, запустите, например:\n' +
      'node scripts/cleanup-geo.js --delete-countries 1,2\n' +
      'node scripts/cleanup-geo.js --delete-cities 5,6\n' +
      'и добавьте --yes, чтобы удалить на самом деле.'
  );

  process.exit(0);
}

const steps = [];

try {
  if (deleteCountries.length > 0 && cityToCountry) {
    const marks = deleteCountries.map(() => '?').join(',');

    const cityIds = db
      .prepare(
        `SELECT ${cityKey} AS id FROM ${citiesTable}
         WHERE ${cityToCountry} IN (${marks})`
      )
      .all(...deleteCountries)
      .map((row) => row.id);

    plan(citiesTable, cityIds, steps);
  }

  plan(citiesTable, deleteCities, steps);
  plan(countriesTable, deleteCountries, steps);
} catch (planError) {
  console.log(planError.message);
  process.exit(1);
}

console.log('\nБудет удалено:');

for (const step of steps) {
  console.log(`  ${step.table}: ${step.ids.length} зап.`);
}

if (!confirmed) {
  console.log('\nЭто пробный запуск. Добавьте --yes, чтобы удалить.');
  process.exit(0);
}

const backupPath = `${db.name}.backup-${Date.now()}`;

fs.copyFileSync(db.name, backupPath);

console.log(`\nКопия базы: ${backupPath}`);

db.pragma('foreign_keys = ON');

const run = db.transaction(() => {
  for (const step of steps) {
    const marks = step.ids.map(() => '?').join(',');

    db.prepare(
      `DELETE FROM ${step.table} WHERE ${step.column} IN (${marks})`
    ).run(...step.ids);
  }
});

run();

console.log('Готово.');