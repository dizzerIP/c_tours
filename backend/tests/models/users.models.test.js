import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import db from '../../db.js';
import {
  createUserIfMissing,
  getUserById,
  getUserByPhone,
  saveUserProfile
} from '../../models/users.js';

const PHONE = '+79990000201';
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const errorOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return null;
};

beforeEach(() => {
  db.exec('DELETE FROM users');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createUserIfMissing', () => {
  it('создаёт пользователя со значениями по умолчанию', () => {
    const user = createUserIfMissing(PHONE);

    expect(user).toMatchObject({
      phoneNumber: PHONE,
      fullName: null,
      email: null,
      role: 'user',
      status: 'active'
    });
    expect(user.userId).toMatch(/^[0-9a-f-]{36}$/);
    expect(user.createdAt).toMatch(ISO);
    expect(user.updatedAt).toMatch(ISO);
  });

  it('повторный вызов возвращает того же пользователя', () => {
    const first = createUserIfMissing(PHONE);
    const second = createUserIfMissing(PHONE);

    expect(second.userId).toBe(first.userId);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(1);
  });

  it('разные номера дают разных пользователей', () => {
    const a = createUserIfMissing('+79990000201');
    const b = createUserIfMissing('+79990000202');

    expect(a.userId).not.toBe(b.userId);
  });

  it.each(['89990000201', '+7999000020', '+799900002011', '+7999000020a', ''])(
    'схема отклоняет номер %j',
    (phone) => {
      expect(() => createUserIfMissing(phone)).toThrow(/CHECK constraint/);
    }
  );
});

describe('getUserById и getUserByPhone', () => {
  it('находят созданного пользователя', () => {
    const user = createUserIfMissing(PHONE);

    expect(getUserById(user.userId)).toEqual(user);
    expect(getUserByPhone(PHONE)).toEqual(user);
  });

  it('для неизвестных данных возвращают undefined', () => {
    expect(getUserById('nope')).toBeUndefined();
    expect(getUserByPhone('+79990009999')).toBeUndefined();
  });
});

describe('saveUserProfile', () => {
  it('сохраняет имя и почту', () => {
    const user = createUserIfMissing(PHONE);

    const saved = saveUserProfile({
      userId: user.userId,
      fullName: 'Иван Петров',
      email: 'Ivan@Mail.com'
    });

    expect(saved).toMatchObject({
      userId: user.userId,
      fullName: 'Иван Петров',
      email: 'Ivan@Mail.com',
      phoneNumber: PHONE,
      role: 'user'
    });
    expect(getUserById(user.userId).fullName).toBe('Иван Петров');
  });

  it('позволяет очистить поля', () => {
    const user = createUserIfMissing(PHONE);

    saveUserProfile({ userId: user.userId, fullName: 'Иван', email: 'a@b.io' });

    const cleared = saveUserProfile({ userId: user.userId, fullName: null, email: null });

    expect(cleared.fullName).toBeNull();
    expect(cleared.email).toBeNull();
  });

  it('не меняет другого пользователя', () => {
    const a = createUserIfMissing('+79990000201');
    const b = createUserIfMissing('+79990000202');

    saveUserProfile({ userId: a.userId, fullName: 'Анна', email: null });

    expect(getUserById(b.userId).fullName).toBeNull();
  });

  it('для неизвестного пользователя возвращает undefined', () => {
    expect(
      saveUserProfile({ userId: 'nope', fullName: 'Анна', email: null })
    ).toBeUndefined();
  });

  it('почта уникальна без учёта регистра', () => {
    const a = createUserIfMissing('+79990000201');
    const b = createUserIfMissing('+79990000202');

    saveUserProfile({ userId: a.userId, fullName: null, email: 'User@Mail.com' });

    const error = errorOf(() =>
      saveUserProfile({ userId: b.userId, fullName: null, email: 'user@mail.COM' })
    );

    expect(error.code).toBe('SQLITE_CONSTRAINT_UNIQUE');
  });

  it('несколько пользователей без почты допустимы', () => {
    createUserIfMissing('+79990000201');
    createUserIfMissing('+79990000202');

    expect(db.prepare('SELECT COUNT(*) AS n FROM users WHERE email IS NULL').get().n).toBe(2);
  });

  it('обновляет updatedAt', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 8, 12, 0, 0)));

    const user = createUserIfMissing(PHONE);
    const saved = saveUserProfile({ userId: user.userId, fullName: 'Иван', email: null });

    expect(String(saved.updatedAt)).not.toBe(String(user.updatedAt));
  });

  it.fails('BUG №23: updatedAt после сохранения профиля должен оставаться ISO-датой', () => {
    const user = createUserIfMissing(PHONE);
    const saved = saveUserProfile({ userId: user.userId, fullName: 'Иван', email: null });

    expect(saved.updatedAt).toMatch(ISO);
  });
});