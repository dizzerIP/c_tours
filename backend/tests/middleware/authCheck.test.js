import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../models/users.js', () => ({
  getUserById: vi.fn()
}));

import authCheck from '../../middleware/authCheck.js';
import { getUserById } from '../../models/users.js';

const SECRET = 'test-access-secret-0123456789-abcdefghij';
const OPTIONS = {
  algorithm: 'HS256',
  issuer: 'c.tours-api',
  audience: 'c.tours-client',
  expiresIn: '5m'
};

const originalSecret = process.env.JWT_ACCESS_SECRET;

const sign = (payload = { sub: 'u1' }, options = {}, secret = SECRET) =>
  jwt.sign(payload, secret, { ...OPTIONS, ...options });

const activeUser = { userId: 'u1', status: 'active', role: 'user' };

function run(header) {
  const req = {
    get: (name) =>
      name.toLowerCase() === 'authorization' ? header : undefined
  };

  const res = {};

  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);

  const next = vi.fn(() => 'next-result');
  const result = authCheck(req, res, next);

  return { req, res, next, result };
}

const errorOf = (res) => res.json.mock.calls[0][0].error;

beforeAll(() => {
  process.env.JWT_ACCESS_SECRET = SECRET;
});

afterAll(() => {
  if (originalSecret === undefined) {
    delete process.env.JWT_ACCESS_SECRET;
  } else {
    process.env.JWT_ACCESS_SECRET = originalSecret;
  }
});

beforeEach(() => {
  getUserById.mockReset();
  getUserById.mockReturnValue(activeUser);
});

describe('authCheck: заголовок Authorization', () => {
  it('без заголовка даёт 401 AUTH_REQUIRED', () => {
    const { res, next } = run(undefined);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(errorOf(res).code).toBe('AUTH_REQUIRED');
    expect(next).not.toHaveBeenCalled();
  });

  it.each(['', 'Basic abc', 'Token abc', 'Bearer', 'Bearer ', 'Bearer a b', 'abc'])(
    'заголовок %j отклоняется как AUTH_REQUIRED',
    (header) => {
      const { res, next } = run(header);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(errorOf(res).code).toBe('AUTH_REQUIRED');
      expect(next).not.toHaveBeenCalled();
      expect(getUserById).not.toHaveBeenCalled();
    }
  );

    it.each([
    ['Bearer', 'Bearer '],
    ['bearer', 'bearer '],
    ['BEARER', 'BEARER '],
    ['несколько пробелов', 'Bearer    '],
    ['табуляция', 'Bearer\t']
  ])('схема «%s» принимается без учёта регистра и с лишними пробелами', (_name, prefix) => {
    const { next } = run(`${prefix}${sign()}`);

    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe('authCheck: проверка токена', () => {
  const noneToken = [
    Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ sub: 'u1' })).toString('base64url'),
    ''
  ].join('.');

  it.each([
    ['мусор вместо токена', () => 'garbage'],
    ['неверный секрет', () => sign({ sub: 'u1' }, {}, 'another-secret-0123456789')],
    ['неверный issuer', () => sign({ sub: 'u1' }, { issuer: 'evil' })],
    ['неверный audience', () => sign({ sub: 'u1' }, { audience: 'evil' })],
    ['истёкший срок', () => sign({ sub: 'u1' }, { expiresIn: -10 })],
    ['алгоритм HS512', () => sign({ sub: 'u1' }, { algorithm: 'HS512' })],
    ['алгоритм none', () => noneToken]
  ])('%s даёт 401 INVALID_ACCESS_TOKEN', (_name, makeToken) => {
    const { res, next } = run(`Bearer ${makeToken()}`);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(errorOf(res).code).toBe('INVALID_ACCESS_TOKEN');
    expect(next).not.toHaveBeenCalled();
    expect(getUserById).not.toHaveBeenCalled();
  });

  it.each([
    ['без sub', {}],
    ['sub числом', { sub: 123 }]
  ])('токен %s даёт «Некорректный токен доступа.»', (_name, payload) => {
    const { res, next } = run(`Bearer ${sign(payload)}`);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(errorOf(res)).toEqual({
      code: 'INVALID_ACCESS_TOKEN',
      message: 'Некорректный токен доступа.'
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('без секрета в окружении отвечает 401, а не падает', () => {
    const token = sign();

    delete process.env.JWT_ACCESS_SECRET;

    try {
      const { res, next } = run(`Bearer ${token}`);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(errorOf(res).code).toBe('INVALID_ACCESS_TOKEN');
      expect(next).not.toHaveBeenCalled();
    } finally {
      process.env.JWT_ACCESS_SECRET = SECRET;
    }
  });
});

describe('authCheck: проверка пользователя', () => {
  it('ищет пользователя по sub из токена', () => {
    run(`Bearer ${sign({ sub: 'user-42' })}`);

    expect(getUserById).toHaveBeenCalledWith('user-42');
  });

  it.each([
    ['не найден', undefined],
    ['null', null],
    ['заблокирован', { ...activeUser, status: 'blocked' }],
    ['удалён', { ...activeUser, status: 'deleted' }],
    ['без статуса', { userId: 'u1' }]
  ])('пользователь %s даёт 401 ACCOUNT_UNAVAILABLE', (_name, user) => {
    getUserById.mockReturnValue(user);

    const { res, next, req } = run(`Bearer ${sign()}`);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(errorOf(res)).toEqual({
      code: 'ACCOUNT_UNAVAILABLE',
      message: 'Аккаунт недоступен.'
    });
    expect(next).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  it('активный пользователь кладётся в req.user, вызывается next()', () => {
    const { req, res, next, result } = run(`Bearer ${sign()}`);

    expect(req.user).toBe(activeUser);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(res.status).not.toHaveBeenCalled();
    expect(result).toBe('next-result');
  });
});