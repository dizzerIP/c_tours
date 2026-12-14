import { beforeEach, describe, expect, it } from 'vitest';

import db from '../../db.js';
import {
  deleteUserWithData,
  getAdminUserById,
  listAdminUsers,
  setUserRole,
  setUserStatus
} from '../../models/adminUsers.js';
import {
  getRefreshTokenByHash,
  revokeAllUserTokens,
  revokeRefreshToken,
  saveRefreshToken
} from '../../models/tokens.js';
import { createTripRequest } from '../../models/tripRequests.js';
import { createUserIfMissing } from '../../models/users.js';

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const errorOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return null;
};

let alice;
let bob;

const token = (userId, hash, extra = {}) =>
  saveRefreshToken({ userId, tokenHash: hash, createdAt: 1000, expiresAt: 2000, ...extra });

const request = (userId) =>
  createTripRequest({
    userId,
    countryId: 'jp',
    tier: 'standard',
    travelers: 1,
    startDate: '2027-04-01',
    endDate: '2027-04-02',
    total: 1,
    perPerson: 1,
    snapshot: '{}',
    contactName: 'Иван',
    contactPhone: '+79990000000',
    comment: null
  });

beforeEach(() => {
  db.exec('DELETE FROM trip_requests');
  db.exec('DELETE FROM users');

  alice = createUserIfMissing('+79990000301');
  bob = createUserIfMissing('+79990000302');
});

describe('models/tokens', () => {
  it('saveRefreshToken возвращает идентификатор, getRefreshTokenByHash находит запись', () => {
    const id = token(alice.userId, 'h1');

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(getRefreshTokenByHash('h1')).toEqual({
      tokenId: id,
      userId: alice.userId,
      tokenHash: 'h1',
      createdAt: 1000,
      expiresAt: 2000,
      revokedAt: null,
      replacedByTokenId: null
    });
  });

  it('неизвестный хеш не находится', () => {
    expect(getRefreshTokenByHash('nope')).toBeUndefined();
  });

  it('хеш токена уникален', () => {
    token(alice.userId, 'h1');

    expect(errorOf(() => token(bob.userId, 'h1')).code).toBe('SQLITE_CONSTRAINT_UNIQUE');
  });

  it.each([
    ['равен созданию', { expiresAt: 1000 }],
    ['раньше создания', { expiresAt: 999 }]
  ])('срок действия %s отклоняется схемой', (_name, extra) => {
    expect(errorOf(() => token(alice.userId, 'h2', extra)).code).toBe('SQLITE_CONSTRAINT_CHECK');
  });

  it('revokeRefreshToken: отзывает токен и запоминает замену', () => {
    const oldId = token(alice.userId, 'old');
    const newId = token(alice.userId, 'new');

    expect(revokeRefreshToken({ tokenId: oldId, now: 1500, replacedByTokenId: newId })).toBe(1);
    expect(getRefreshTokenByHash('old')).toMatchObject({ revokedAt: 1500, replacedByTokenId: newId });
  });

  it('revokeRefreshToken: замена по умолчанию null', () => {
    const id = token(alice.userId, 'h1');

    revokeRefreshToken({ tokenId: id, now: 1500 });

    expect(getRefreshTokenByHash('h1').replacedByTokenId).toBeNull();
  });

  it('revokeRefreshToken: повторный отзыв ничего не меняет', () => {
    const id = token(alice.userId, 'h1');

    revokeRefreshToken({ tokenId: id, now: 1500 });

    expect(revokeRefreshToken({ tokenId: id, now: 1800 })).toBe(0);
    expect(getRefreshTokenByHash('h1').revokedAt).toBe(1500);
  });

  it('revokeRefreshToken: неизвестный токен даёт 0', () => {
    expect(revokeRefreshToken({ tokenId: 'nope', now: 1 })).toBe(0);
  });

  it('revokeAllUserTokens: отзывает только активные токены пользователя', () => {
    const first = token(alice.userId, 'a1');

    token(alice.userId, 'a2');
    token(bob.userId, 'b1');
    revokeRefreshToken({ tokenId: first, now: 1100 });

    expect(revokeAllUserTokens(alice.userId, 1500)).toBe(1);
    expect(getRefreshTokenByHash('a1').revokedAt).toBe(1100);
    expect(getRefreshTokenByHash('a2').revokedAt).toBe(1500);
    expect(getRefreshTokenByHash('b1').revokedAt).toBeNull();
  });

  it('revokeAllUserTokens: у пользователя без токенов возвращает 0', () => {
    expect(revokeAllUserTokens(alice.userId, 1500)).toBe(0);
  });
});

describe('models/adminUsers: чтение', () => {
  it('listAdminUsers: поля и счётчик заявок', () => {
    request(alice.userId);
    request(alice.userId);

    const list = listAdminUsers();
    const row = list.find((user) => user.userId === alice.userId);

    expect(row).toEqual({
      userId: alice.userId,
      phoneNumber: '+79990000301',
      fullName: null,
      email: null,
      role: 'user',
      status: 'active',
      createdAt: expect.stringMatching(ISO),
      requestsCount: 2
    });
    expect(list.find((user) => user.userId === bob.userId).requestsCount).toBe(0);
  });

  it('listAdminUsers: новые пользователи первыми', () => {
    db.prepare('UPDATE users SET created_at = ? WHERE user_id = ?').run('2026-01-01T00:00:00.000Z', alice.userId);
    db.prepare('UPDATE users SET created_at = ? WHERE user_id = ?').run('2026-02-01T00:00:00.000Z', bob.userId);

    expect(listAdminUsers().map((user) => user.userId)).toEqual([bob.userId, alice.userId]);
  });

  it('getAdminUserById: находит и не находит', () => {
    expect(getAdminUserById(alice.userId).phoneNumber).toBe('+79990000301');
    expect(getAdminUserById('nope')).toBeUndefined();
  });
});

describe('models/adminUsers: изменения', () => {
  it.each(['manager', 'admin', 'user'])('setUserRole(%s) меняет роль и updatedAt', (role) => {
    const before = db.prepare('SELECT updated_at AS u FROM users WHERE user_id = ?').get(alice.userId).u;

    expect(setUserRole(alice.userId, role).role).toBe(role);

    const after = db.prepare('SELECT updated_at AS u FROM users WHERE user_id = ?').get(alice.userId).u;

    expect(after).toMatch(ISO);
    expect(after >= before).toBe(true);
  });

  it('setUserRole: неизвестная роль отклоняется схемой', () => {
    expect(errorOf(() => setUserRole(alice.userId, 'root')).code).toBe('SQLITE_CONSTRAINT_CHECK');
  });

  it.each(['blocked', 'active', 'deleted'])('setUserStatus(%s)', (status) => {
    expect(setUserStatus(alice.userId, status).status).toBe(status);
  });

  it('setUserStatus: неизвестный статус отклоняется схемой', () => {
    expect(errorOf(() => setUserStatus(alice.userId, 'frozen')).code).toBe('SQLITE_CONSTRAINT_CHECK');
  });

  it('изменения не затрагивают других пользователей', () => {
    setUserRole(alice.userId, 'admin');

    expect(getAdminUserById(bob.userId).role).toBe('user');
  });

  it('неизвестный пользователь: undefined', () => {
    expect(setUserRole('nope', 'admin')).toBeUndefined();
    expect(setUserStatus('nope', 'blocked')).toBeUndefined();
  });
});

describe('deleteUserWithData', () => {
  const insertReview = (userId) =>
    db
      .prepare(
        `INSERT INTO reviews (review_id, target_type, target_id, user_id, author_name, rating, body)
         VALUES (?, 'hotel', 'h1', ?, 'А', 5, 'Хороший отель')`
      )
      .run(`r-${userId}`, userId);

  it('удаляет пользователя вместе с токенами и отзывами', () => {
    token(alice.userId, 'a1');
    insertReview(alice.userId);

    deleteUserWithData(alice.userId);

    expect(getAdminUserById(alice.userId)).toBeUndefined();
    expect(getRefreshTokenByHash('a1')).toBeUndefined();
    expect(db.prepare('SELECT COUNT(*) AS n FROM reviews').get().n).toBe(0);
  });

  it('не трогает данные других пользователей', () => {
    token(alice.userId, 'a1');
    token(bob.userId, 'b1');
    insertReview(bob.userId);

    deleteUserWithData(alice.userId);

    expect(getAdminUserById(bob.userId)).toBeDefined();
    expect(getRefreshTokenByHash('b1')).toBeDefined();
    expect(db.prepare('SELECT COUNT(*) AS n FROM reviews').get().n).toBe(1);
  });

  it('удаление неизвестного пользователя не вызывает ошибку', () => {
    expect(() => deleteUserWithData('nope')).not.toThrow();
  });

  it.fails('BUG №27: заявки удалённого пользователя должны удаляться', () => {
    request(alice.userId);

    deleteUserWithData(alice.userId);

    expect(db.prepare('SELECT COUNT(*) AS n FROM trip_requests WHERE user_id = ?').get(alice.userId).n).toBe(0);
  });
});