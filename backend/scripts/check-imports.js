import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') {
      return [];
    }

    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      return walk(full);
    }

    return full.endsWith('.js') ? [full] : [];
  });
}

const importPattern = /from\s+['"](\.[^'"]+)['"]/g;
const missing = new Set();

for (const file of walk(root)) {
  const source = fs.readFileSync(file, 'utf8');

  for (const match of source.matchAll(importPattern)) {
    const target = path.resolve(path.dirname(file), match[1]);

    if (!fs.existsSync(target)) {
      missing.add(
        `${path.relative(root, target)}   <- нужен файлу ${path.relative(root, file)}`
      );
    }
  }
}

if (missing.size === 0) {
  console.log('Все импорты на месте.');
} else {
  console.log('Не хватает файлов:');
  missing.forEach((line) => console.log(' -', line));
}