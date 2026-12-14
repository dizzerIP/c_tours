import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AuthError,
  BadRequestError,
  NotAllowedError,
  NotFoundError
} from '../../errors.js';
import errorHandler from '../../middleware/errorHandler.js';

function call(error) {
  const res = {};

  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);

  const result = errorHandler(error, {}, res, vi.fn());

  return { res, result, body: res.json.mock.calls[0][0] };
}

function sqliteError(code, message = 'sqlite error') {
  return Object.assign(new Error(message), { code });
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('errorHandler: известные ошибки', () => {
  it.each([
    [new AuthError(), 401, 'UNAUTHORIZED', 'Требуется авторизация.'],
    [new AuthError('Нужен вход'), 401, 'UNAUTHORIZED', 'Нужен вход'],
    [new BadRequestError('Плохо'), 400, 'BAD_REQUEST', 'Плохо'],
    [new NotAllowedError(), 403, 'FORBIDDEN', 'Доступ запрещён.'],
    [new NotFoundError('Нет такого'), 404, 'NOT_FOUND', 'Нет такого']
  ])('%s -> %i %s', (error, status, code, message) => {
    const { res, body } = call(error);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(body).toEqual({ error: { code, message } });
  });

  it('не пишет известные ошибки в консоль', () => {
    call(new BadRequestError());

    expect(console.error).not.toHaveBeenCalled();
  });

  it('возвращает результат res.json', () => {
    const { res, result } = call(new NotFoundError());

    expect(result).toBe(res);
  });
});

describe('errorHandler: ошибки базы данных', () => {
  it('нарушение уникальности даёт 409 и скрывает текст SQL', () => {
    const { res, body } = call(
      sqliteError(
        'SQLITE_CONSTRAINT_UNIQUE',
        'UNIQUE constraint failed: users.phone_number'
      )
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(body.error.code).toBe('ALREADY_EXISTS');
    expect(body.error.message).toBe('Такая запись уже существует.');
    expect(JSON.stringify(body)).not.toContain('phone_number');
  });

  it('нарушение внешнего ключа даёт 400', () => {
    const { res, body } = call(sqliteError('SQLITE_CONSTRAINT_FOREIGNKEY'));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(body.error).toEqual({
      code: 'INVALID_REFERENCE',
      message: 'Связанная запись не найдена.'
    });
  });

  it.each(['SQLITE_CONSTRAINT_NOTNULL', 'SQLITE_CONSTRAINT_CHECK', 'SQLITE_BUSY'])(
    'другая ошибка SQLite (%s) даёт 500',
    (code) => {
      const { res } = call(sqliteError(code));

      expect(res.status).toHaveBeenCalledWith(500);
    }
  );
});

describe('errorHandler: прочие ошибки', () => {
  it('SyntaxError даёт 400 INVALID_JSON', () => {
    const { res, body } = call(new SyntaxError('Unexpected token'));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(body.error).toEqual({
      code: 'INVALID_JSON',
      message: 'Некорректный JSON в теле запроса.'
    });
  });

  it.each([
    ['Error', new Error('секретная причина')],
    ['TypeError', new TypeError('x is not a function')],
    ['RangeError', new RangeError('out of range')]
  ])('%s даёт 500 без подробностей', (_name, error) => {
    const { res, body } = call(error);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Внутренняя ошибка сервера.'
    });
    expect(JSON.stringify(body)).not.toContain(error.message);
  });

  it('неизвестную ошибку пишет в консоль', () => {
    const error = new Error('boom');

    call(error);

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(
      'Необработанная ошибка:',
      error
    );
  });
});