import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../middleware/authCheck.js', () => ({
  default: (req, res, next) => {
    const raw = req.get('x-test-user');

    if (!raw) {
      return res.status(401).json({
        error: { code: 'AUTH_REQUIRED', message: 'Необходима авторизация.' }
      });
    }

    req.user = JSON.parse(decodeURIComponent(raw));

    return next();
  }
}));

vi.mock('../../models/users.js', () => ({
  saveUserProfile: vi.fn()
}));

import errorHandler from '../../middleware/errorHandler.js';
import { saveUserProfile } from '../../models/users.js';
import router from '../../routes/users.js';

const app = express();

app.use(express.json());
app.use('/api/v1/users', router);
app.use(errorHandler);

const USER = {
  userId: 'u1',
  phoneNumber: '+79991234567',
  fullName: 'Старое Имя',
  email: 'old@mail.com',
  role: 'user',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z'
};

function call(method, url, { user = USER, body } = {}) {
  const req = request(app)[method](url);

  if (user) {
    req.set('x-test-user', encodeURIComponent(JSON.stringify(user)));
  }

  return body === undefined ? req : req.send(body);
}

const patch = (body) => call('patch', '/api/v1/users/me', { body });

beforeEach(() => {
  vi.resetAllMocks();

  saveUserProfile.mockImplementation(({ userId, fullName, email }) => ({
    ...USER,
    userId,
    fullName,
    email,
    updatedAt: '2026-12-08T12:00:00.000Z'
  }));
});

describe('GET /users/me', () => {
  it('без авторизации даёт 401', async () => {
    const res = await call('get', '/api/v1/users/me', { user: null });

    expect(res.status).toBe(401);
  });

  it('возвращает только публичные поля профиля', async () => {
    const res = await call('get', '/api/v1/users/me');

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual([
      'createdAt',
      'email',
      'fullName',
      'phoneNumber',
      'role',
      'userId'
    ]);
    expect(res.body.data.phoneNumber).toBe('+79991234567');
  });
});

describe('PATCH /users/me: сохранение', () => {
  it('без авторизации даёт 401', async () => {
    const res = await call('patch', '/api/v1/users/me', { user: null, body: {} });

    expect(res.status).toBe(401);
    expect(saveUserProfile).not.toHaveBeenCalled();
  });

  it('сохраняет имя и почту и возвращает обновлённый профиль', async () => {
    const res = await patch({ fullName: 'Иван Петров', email: 'ivan@mail.com' });

    expect(res.status).toBe(200);
    expect(saveUserProfile).toHaveBeenCalledWith({
      userId: 'u1',
      fullName: 'Иван Петров',
      email: 'ivan@mail.com'
    });
    expect(Object.keys(res.body.data).sort()).toEqual([
      'createdAt',
      'email',
      'fullName',
      'phoneNumber',
      'role',
      'updatedAt',
      'userId'
    ]);
    expect(res.body.data.updatedAt).toBe('2026-12-08T12:00:00.000Z');
  });

  it('нормализует пробелы', async () => {
    await patch({ fullName: '  Иван   Петров ', email: '  ivan@mail.com ' });

    const args = saveUserProfile.mock.calls[0][0];

    expect(args.fullName).toBe('Иван Петров');
    expect(args.email).toBe('ivan@mail.com');
  });

  it('передаёт в модель только разрешённые поля', async () => {
    await patch({
      fullName: 'Иван Петров',
      role: 'admin',
      userId: 'hacker',
      status: 'blocked'
    });

    const args = saveUserProfile.mock.calls[0][0];

    expect(args.userId).toBe('u1');
    expect(Object.keys(args).sort()).toEqual(['email', 'fullName', 'userId']);
  });

  it('пустые строки и не-строки превращаются в null', async () => {
    await patch({ fullName: 123, email: '   ' });

    const args = saveUserProfile.mock.calls[0][0];

    expect(args.fullName).toBeNull();
    expect(args.email).toBeNull();
  });

  it('пользователь не найден: 404 USER_NOT_FOUND', async () => {
    saveUserProfile.mockReturnValue(undefined);

    const res = await patch({ fullName: 'Иван Петров' });

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({
      code: 'USER_NOT_FOUND',
      message: 'Пользователь не найден.'
    });
  });

  it('повторяющаяся почта даёт 409 ALREADY_EXISTS', async () => {
    saveUserProfile.mockImplementation(() => {
      throw Object.assign(new Error('UNIQUE constraint failed: users.email'), {
        code: 'SQLITE_CONSTRAINT_UNIQUE'
      });
    });

    const res = await patch({ email: 'taken@mail.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_EXISTS');
  });

  it.fails('BUG №24: PATCH с одним полем не должен стирать другое', async () => {
    await patch({ fullName: 'Новое Имя' });

    expect(saveUserProfile.mock.calls[0][0].email).toBe('old@mail.com');
  });
});

describe('PATCH /users/me: имя', () => {
  const lengthMessage = 'Имя должно содержать от 2 до 100 символов.';
  const patternMessage = 'Имя может содержать только буквы, пробелы, дефис и апостроф.';

  it.each([
    ['А', lengthMessage],
    ['а'.repeat(101), lengthMessage],
    ['123', patternMessage],
    ['1Иван', patternMessage],
    ['Иван<b>', patternMessage],
    ['-Иван', patternMessage]
  ])('имя %j отклоняется', async (fullName, message) => {
    const res = await patch({ fullName });

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'INVALID_FULL_NAME', message });
    expect(saveUserProfile).not.toHaveBeenCalled();
  });

  it.each(['Ян', 'Иван Петров', "О'Брайен", 'Анна-Мария', 'Д’Артаньян', 'Иван П.', 'а'.repeat(100)])(
    'имя %j принимается',
    async (fullName) => {
      const res = await patch({ fullName });

      expect(res.status).toBe(200);
    }
  );
});

describe('PATCH /users/me: почта', () => {
  it.each([
    'abc',
    'a@b',
    'a@@b.com',
    'a b@mail.com',
    'a..b@mail.com',
    '@mail.com',
    'a@mail',
    'a@mail.c',
    `${'a'.repeat(65)}@mail.com`
  ])('почта %j отклоняется', async (email) => {
    const res = await patch({ email });

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'INVALID_EMAIL',
      message: 'Введите корректный адрес электронной почты.'
    });
    expect(saveUserProfile).not.toHaveBeenCalled();
  });

  it('слишком длинная почта даёт отдельное сообщение', async () => {
    const email = `${'a'.repeat(64)}@${'b'.repeat(190)}.com`;
    const res = await patch({ email });

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'INVALID_EMAIL',
      message: 'Адрес электронной почты слишком длинный.'
    });
  });

  it.each(['user@example.com', 'first.last+tag@mail.co.uk', 'a@b.io', 'USER@EXAMPLE.COM'])(
    'почта %j принимается',
    async (email) => {
      const res = await patch({ email });

      expect(res.status).toBe(200);
    }
  );

  it('имя проверяется раньше почты', async () => {
    const res = await patch({ fullName: 'А', email: 'abc' });

    expect(res.body.error.code).toBe('INVALID_FULL_NAME');
  });
});