import db from '../db.js';

try {
  const tables = db.prepare(`
    SELECT name
    FROM sqlite_schema
    WHERE
      type = 'table'
      AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all();

  console.log('Открытая база:', db.name);
  console.table(tables);

  // Импорт моделей проверяет подготовку SQL-запросов.
  await import('../models/users.js');
  await import('../models/otp.js');
  await import('../models/tokens.js');

  console.log('Модели авторизации загружены без ошибок.');

  const users = db
    .prepare('SELECT COUNT(*) AS total FROM users')
    .get() as { total: number };

  const cities = db
    .prepare('SELECT COUNT(*) AS total FROM cities')
    .get() as { total: number };

  console.log('Пользователей:', users.total);
  console.log('Городов:', cities.total);
} catch (error) {
  console.error('Ошибка проверки:', (error as Error).message);
  process.exitCode = 1;
} finally {
  db.close();
}