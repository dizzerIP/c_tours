import type { NextFunction, Request, Response } from 'express';

interface HandledError extends Error {
  code?: string;
}

export default function errorHandler(
  error: HandledError,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  let type = error.name;

  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    type = 'UniqueConstraintError';
  } else if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    type = 'ForeignKeyError';
  }

  let status: number;
  let code: string;
  let message: string;

  switch (type) {
    case 'AuthError':
      status = 401;
      code = 'UNAUTHORIZED';
      message = error.message;
      break;

    case 'BadRequestError':
      status = 400;
      code = 'BAD_REQUEST';
      message = error.message;
      break;

    case 'NotAllowedError':
      status = 403;
      code = 'FORBIDDEN';
      message = error.message;
      break;

    case 'NotFoundError':
      status = 404;
      code = 'NOT_FOUND';
      message = error.message;
      break;

    case 'UniqueConstraintError':
      status = 409;
      code = 'ALREADY_EXISTS';
      message = 'Такая запись уже существует.';
      break;

    case 'ForeignKeyError':
      status = 400;
      code = 'INVALID_REFERENCE';
      message = 'Связанная запись не найдена.';
      break;

    case 'SyntaxError':
      status = 400;
      code = 'INVALID_JSON';
      message = 'Некорректный JSON в теле запроса.';
      break;

    default:
      console.error('Необработанная ошибка:', error);
      status = 500;
      code = 'INTERNAL_ERROR';
      message = 'Внутренняя ошибка сервера.';
  }

  return res.status(status).json({
    error: { code, message }
  });
}