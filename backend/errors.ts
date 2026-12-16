export class AuthError extends Error {
  readonly status = 401;

  constructor(message = 'Требуется авторизация.') {
    super(message);
    this.name = 'AuthError';
  }
}

export class BadRequestError extends Error {
  readonly status = 400;

  constructor(message = 'Некорректный запрос.') {
    super(message);
    this.name = 'BadRequestError';
  }
}

export class NotAllowedError extends Error {
  readonly status = 403;

  constructor(message = 'Доступ запрещён.') {
    super(message);
    this.name = 'NotAllowedError';
  }
}

export class NotFoundError extends Error {
  readonly status = 404;

  constructor(message = 'Не найдено.') {
    super(message);
    this.name = 'NotFoundError';
  }
}