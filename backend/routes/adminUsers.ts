import { Router } from 'express';
import type { Request } from 'express';

import { BadRequestError, NotFoundError } from '../errors.js';
import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';
import {
  deleteUserWithData,
  getAdminUserById,
  listAdminUsers,
  setUserRole,
  setUserStatus
} from '../models/adminUsers.js';
import type { User } from '../types.js';

const router = Router();

router.use(authCheck, requireAdmin);

const ROLES = ['user', 'manager', 'admin'];
const STATUSES = ['active', 'blocked'];

function getTarget(req: Request) {
  const user = getAdminUserById(req.params.userId as string);

  if (!user) {
    throw new NotFoundError('Аккаунт не найден.');
  }

  return user;
}

function forbidSelf(req: Request, action: string): void {
  if (String((req.user as User).userId) === req.params.userId) {
    throw new BadRequestError(`Нельзя ${action} собственный аккаунт.`);
  }
}

router.get('/', (_req, res) => {
  res.json({ data: listAdminUsers() });
});

router.patch('/:userId/role', (req, res) => {
  const user = getTarget(req);

  forbidSelf(req, 'изменить роль у');

  const role = req.body?.role;

  if (!ROLES.includes(role)) {
    throw new BadRequestError('Недопустимая роль.');
  }

  res.json({ data: setUserRole(user.userId, role) });
});

router.patch('/:userId/status', (req, res) => {
  const user = getTarget(req);

  forbidSelf(req, 'заблокировать');

  const status = req.body?.status;

  if (!STATUSES.includes(status)) {
    throw new BadRequestError('Недопустимый статус.');
  }

  if (user.status === 'deleted') {
    throw new BadRequestError('Аккаунт помечен как удалённый.');
  }

  res.json({ data: setUserStatus(user.userId, status) });
});

router.delete('/:userId', (req, res) => {
  const user = getTarget(req);

  forbidSelf(req, 'удалить');

  try {
    deleteUserWithData(user.userId);
  } catch (deleteError) {
    const dbError = deleteError as { code?: unknown };

    if (String(dbError.code).startsWith('SQLITE_CONSTRAINT')) {
      throw new BadRequestError(
        'Аккаунт нельзя удалить: есть связанные данные.'
      );
    }

    throw deleteError;
  }

  res.json({ data: { userId: user.userId, deleted: true } });
});

export default router;