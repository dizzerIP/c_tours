const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { execSync } = require('node:child_process');

const root = path.resolve(__dirname, '..', '..');
const backend = path.join(root, 'backend');
const frontend = path.join(root, 'frontend');
const out = path.resolve(__dirname, '..', 'build');

async function main() {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  console.log('1/4 Сборка фронтенда...');
  execSync('npm run build', { cwd: frontend, stdio: 'inherit', shell: true });

  fs.cpSync(path.join(frontend, 'dist'), path.join(out, 'frontend'), {
    recursive: true
  });

  console.log('2/4 Копирование backend...');
  fs.cpSync(backend, path.join(out, 'backend'), {
    recursive: true,
    filter: (source) => {
      const relative = path.relative(backend, source);

      return !(relative === 'data' || relative.startsWith(`data${path.sep}`));
    }
  });

  console.log('3/4 Копирование node.exe...');
  fs.mkdirSync(path.join(out, 'node'), { recursive: true });
  fs.copyFileSync(process.execPath, path.join(out, 'node', 'node.exe'));

  console.log('4/4 Снимок базы данных...');
  const requireBackend = createRequire(path.join(backend, 'package.json'));
  const Database = requireBackend('better-sqlite3');

  const sourceDb =
    process.env.SOURCE_DB || path.join(backend, 'data', 'tour-platform.db');

  const db = new Database(sourceDb, { fileMustExist: true });

  await db.backup(path.join(out, 'seed.db'));
  db.close();

  console.log('Готово: desktop/build');
}

main().catch((error) => {
  console.error('Ошибка подготовки:', error.message);
  process.exit(1);
});