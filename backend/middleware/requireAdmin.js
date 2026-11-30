import { AuthError, NotAllowedError } from '../errors.js';

export default function requireAdmin(req, _res, next) {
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