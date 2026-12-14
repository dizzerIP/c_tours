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

  console.log('Пользователей:', db.prepare(`
    SELECT COUNT(*) AS total FROM users
  `).get().total);

  console.log('Городов:', db.prepare(`
    SELECT COUNT(*) AS total FROM cities
  `).get().total);
} catch (error) {
  console.error('Ошибка проверки:', error.message);
  process.exitCode = 1;
} finally {
  db.close();
}