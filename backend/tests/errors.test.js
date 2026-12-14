import { describe, expect, it } from 'vitest';

import {
  AuthError,
  BadRequestError,
  NotAllowedError,
  NotFoundError
} from '../errors.js';

const cases = [
  ['AuthError', AuthError, 401, 'Требуется авторизация.'],
  ['BadRequestError', BadRequestError, 400, 'Некорректный запрос.'],
  ['NotAllowedError', NotAllowedError, 403, 'Доступ запрещён.'],
  ['NotFoundError', NotFoundError, 404, 'Не найдено.']
];

describe.each(cases)('%s', (name, ErrorClass, status, defaultMessage) => {
  it('имеет имя, статус и сообщение по умолчанию', () => {
    const error = new ErrorClass();

    expect(error.name).toBe(name);
    expect(error.status).toBe(status);
    expect(error.message).toBe(defaultMessage);
  });

  it('принимает своё сообщение', () => {
    expect(new ErrorClass('Моё сообщение').message).toBe('Моё сообщение');
  });

  it('является Error со стеком вызовов', () => {
    const error = new ErrorClass();

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ErrorClass);
    expect(typeof error.stack).toBe('string');
  });
});