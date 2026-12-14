import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const templatePath = path.join(os.tmpdir(), 'ctours-test-template.db');
const databasePath = path.join(
  os.tmpdir(),
  `ctours-test-${randomUUID()}.db`
);

fs.copyFileSync(templatePath, databasePath);

process.env.DATABASE_PATH = databasePath;