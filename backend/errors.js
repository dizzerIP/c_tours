export class AuthError extends Error {
  constructor(message = 'Требуется авторизация.') {
    super(message);
    this.name = 'AuthError';
    this.status = 401;
  }
}

export class BadRequestError extends Error {
  constructor(message = 'Некорректный запрос.') {
    super(message);
    this.name = 'BadRequestError';
    this.status = 400;
  }
}

export class NotAllowedError extends Error {
  constructor(message = 'Доступ запрещён.') {
    super(message);
    this.name = 'NotAllowedError';
    this.status = 403;
  }
}

export class NotFoundError extends Error {
  constructor(message = 'Не найдено.') {
    super(message);
    this.name = 'NotFoundError';
    this.status = 404;
  }
}