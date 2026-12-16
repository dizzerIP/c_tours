import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import db from '../db.js';

const currentDirectory = path.dirname(
  fileURLToPath(import.meta.url)
);

const migrationsDirectory = path.join(
  currentDirectory,
  'migrations'
);

try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY NOT NULL,

      applied_at TEXT NOT NULL DEFAULT (
        strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      )
    );
  `);

  const files = fs
    .readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const findMigration = db.prepare(`
    SELECT name
    FROM schema_migrations
    WHERE name = ?
  `);

  const saveMigration = db.prepare(`
    INSERT INTO schema_migrations (name)
    VALUES (?)
  `);

  for (const fileName of files) {
    if (findMigration.get(fileName)) {
      console.log(`Уже применена: ${fileName}`);
      continue;
    }

    const sql = fs.readFileSync(
      path.join(migrationsDirectory, fileName),
      'utf8'
    );

    const applyMigration = db.transaction(() => {
      db.exec(sql);
      saveMigration.run(fileName);
    });

    applyMigration.immediate();

    console.log(`Применена миграция: ${fileName}`);
  }

  console.log('Миграции завершены.');
} catch (error) {
  console.error('Ошибка миграции:', (error as Error).message);
  process.exitCode = 1;
} finally {
  db.close();
}