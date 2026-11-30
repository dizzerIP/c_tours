import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'src'
);

const extensions = ['', '.js', '.jsx', '.css', '/index.js', '/index.jsx'];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      return walk(full);
    }

    return /\.(js|jsx)$/.test(full) ? [full] : [];
  });
}

const importPattern = /(?:from|import)\s+['"](\.[^'"]+)['"]/g;
const missing = new Set();

for (const file of walk(src)) {
  const source = fs.readFileSync(file, 'utf8');

  for (const match of source.matchAll(importPattern)) {
    const base = path.resolve(path.dirname(file), match[1]);

    const exists = extensions.some((ext) => {
      const candidate = base + ext;

      return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
    });

    if (!exists) {
      missing.add(
        `${path.relative(src, base)}   <- нужен файлу ${path.relative(src, file)}`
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