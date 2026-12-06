import db from '../db.js';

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

const selectAll = db.prepare(`${baseSelect} ORDER BY u.created_at DESC`);

const selectOne = db.prepare(`${baseSelect} WHERE u.user_id = ?`);

const updateRoleStatement = db.prepare(`
  UPDATE users
  SET role = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE user_id = ?
`);

const updateStatusStatement = db.prepare(`
  UPDATE users
  SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE user_id = ?
`);

const deleteUserStatement = db.prepare(`
  DELETE FROM users WHERE user_id = ?
`);

export function listAdminUsers() {
  return selectAll.all();
}

export function getAdminUserById(userId) {
  return selectOne.get(userId);
}

export function setUserRole(userId, role) {
  updateRoleStatement.run(role, userId);

  return selectOne.get(userId);
}

export function setUserStatus(userId, status) {
  updateStatusStatement.run(status, userId);

  return selectOne.get(userId);
}

// Находим все таблицы, которые ссылаются на users, и чистим их.
function findUserDependents() {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`
    )
    .all()
    .map((row) => row.name);

  const result = [];

  for (const table of tables) {
    for (const fk of db
      .prepare(`PRAGMA foreign_key_list(${table})`)
      .all()) {
      if (fk.table === 'users') {
        result.push({ table, column: fk.from });
      }
    }
  }

  return result;
}

export const deleteUserWithData = db.transaction((userId) => {
  for (const dep of findUserDependents()) {
    db.prepare(`DELETE FROM ${dep.table} WHERE ${dep.column} = ?`).run(
      userId
    );
  }

  deleteUserStatement.run(userId);
});