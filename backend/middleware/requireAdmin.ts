import type { NextFunction, Request, Response } from 'express';

import { AuthError, NotAllowedError } from '../errors.js';

export default function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    throw new AuthError();
  }

  if (req.user.role !== 'admin') {
    throw new NotAllowedError(
      'Доступ разрешён только администратору.'
    );
  }

  return next();
}