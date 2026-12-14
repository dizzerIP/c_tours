import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Database from 'better-sqlite3';

const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..'
);

export const templatePath = path.join(
  os.tmpdir(),
  'ctours-test-template.db'
);

const steps = [
  'database/migrate.js',
  'scripts/create-travel-tables.js',
  'scripts/create-booking-tables.js',
  'scripts/create-review-tables.js',
];

export function setup() {
  for (const suffix of ['', '-wal', '-shm']) {
    fs.rmSync(templatePath + suffix, { force: true });
  }

  const env = { ...process.env, DATABASE_PATH: templatePath };

  for (const script of steps) {
    try {
      execFileSync(process.execPath, [script], {
        cwd: backendDir,
        env,
        stdio: 'pipe'
      });
    } catch (error) {
      const details =
        error.stderr?.toString() ||
        error.stdout?.toString() ||
        error.message;

      throw new Error(`Не удалось выполнить ${script}: ${details}`);
    }
  }

    const db = new Database(templatePath);

  const eventColumns = db
    .prepare('PRAGMA table_info(events)')
    .all()
    .map((column) => column.name);

  if (!eventColumns.includes('is_permanent')) {
    db.exec(
      'ALTER TABLE events ADD COLUMN is_permanent INTEGER NOT NULL DEFAULT 0'
    );
  }

  const packageColumns = db
  .prepare('PRAGMA table_info(packages)')
  .all()
  .map((column) => column.name);

  for (const column of ['carrier_name', 'hotel_name', 'program_events']) {
    if (!packageColumns.includes(column)) {
      db.exec(`ALTER TABLE packages ADD COLUMN ${column} TEXT`);
    }
  }

  db.pragma('wal_checkpoint(TRUNCATE)');
  db.pragma('journal_mode = DELETE');
  db.close();
}