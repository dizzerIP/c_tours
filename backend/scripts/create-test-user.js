import { randomUUID } from 'node:crypto';

import db from '../db.js';

const TEST_PHONE = '+79991234568';

const existingUser = db
  .prepare(
    `
      SELECT
        user_id
      FROM users
      WHERE phone_number = ?
      LIMIT 1
    `
  )
  .get(TEST_PHONE);

if (existingUser) {
  console.log('Тестовый пользователь уже существует.');
  process.exit(0);
}

const now = Date.now();

db.prepare(
  `
    INSERT INTO users (
      user_id,
      phone_number,
      full_name,
      email,
      role,
      status,
      created_at,
      updated_at
    )
    VALUES (
      ?,
      ?,
      ?,
      ?,
      ?,
      ?,
      ?,
      ?
    )
  `
).run(
  randomUUID(),
  TEST_PHONE,
  'Тестовый Пользователь',
  'user@ctours.local',
  'user',
  'active',
  now,
  now
);

console.log('Тестовый пользователь создан:');
console.log(`Телефон: ${TEST_PHONE}`);
console.log('Роль: user');