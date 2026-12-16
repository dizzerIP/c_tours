import db from '../db.js';
import type { AdminUser, Role, UserStatus } from '../types.js';

interface UserDependent {
  table: string;
  column: string;
}

interface ForeignKeyRow {
  table: string;
  from: string;
}

const baseSelect = `
  SELECT
    u.user_id AS userId,
    u.phone_number AS phoneNumber,
    u.full_name AS fullName,
    u.email AS email,
    u.role AS role,
    u.status AS status,
    u.created_at AS createdAt,
    (
      SELECT COUNT(*)
      FROM trip_requests AS r
      WHERE r.user_id = u.user_id
    ) AS requestsCount
  FROM users AS u
`;

const selectAll = db.prepare<[], AdminUser>(`${baseSelect} ORDER BY u.created_at DESC`);

const selectOne = db.prepare<[string], AdminUser>(`${baseSelect} WHERE u.user_id = ?`);

const updateRoleStatement = db.prepare<[Role, string]>(`
  UPDATE users
  SET role = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE user_id = ?
`);

const updateStatusStatement = db.prepare<[UserStatus, string]>(`
  UPDATE users
  SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE user_id = ?
`);

const deleteUserStatement = db.prepare<[string]>(`
  DELETE FROM users WHERE user_id = ?
`);

export function listAdminUsers(): AdminUser[] {
  return selectAll.all();
}

export function getAdminUserById(userId: string): AdminUser | undefined {
  return selectOne.get(userId);
}

export function setUserRole(userId: string, role: Role): AdminUser | undefined {
  updateRoleStatement.run(role, userId);

  return selectOne.get(userId);
}

export function setUserStatus(
  userId: string,
  status: UserStatus
): AdminUser | undefined {
  updateStatusStatement.run(status, userId);

  return selectOne.get(userId);
}

// Находим все таблицы, которые ссылаются на users, и чистим их.
function findUserDependents(): UserDependent[] {
  const tables = (
    db
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`
      )
      .all() as { name: string }[]
  ).map((row) => row.name);

  const result: UserDependent[] = [];

  for (const table of tables) {
    const foreignKeys = db
      .prepare(`PRAGMA foreign_key_list(${table})`)
      .all() as ForeignKeyRow[];

    for (const fk of foreignKeys) {
      if (fk.table === 'users') {
        result.push({ table, column: fk.from });
      }
    }
  }

  return result;
}

export const deleteUserWithData = db.transaction((userId: string): void => {
  for (const dep of findUserDependents()) {
    db.prepare<[string]>(`DELETE FROM ${dep.table} WHERE ${dep.column} = ?`).run(
      userId
    );
  }

  deleteUserStatement.run(userId);
});