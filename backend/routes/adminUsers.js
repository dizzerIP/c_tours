import { Router } from 'express';

import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';

import { BadRequestError, NotFoundError } from '../errors.js';

import {
  deleteUserWithData,
  getAdminUserById,
  listAdminUsers,
  setUserRole,
  setUserStatus
} from '../models/adminUsers.js';

const router = Router();

router.use(authCheck, requireAdmin);

const ROLES = ['user', 'manager', 'admin'];
const STATUSES = ['active', 'blocked'];

function getTarget(req) {
  const user = getAdminUserById(req.params.userId);

  if (!user) {
    throw new NotFoundError('Аккаунт не найден.');
  }

  return user;
}

function forbidSelf(req, action) {
  if (String(req.user.userId) === req.params.userId) {
    throw new BadRequestError(`Нельзя ${action} собственный аккаунт.`);
  }
}

router.get('/', (_req, res) => {
  return res.json({ data: listAdminUsers() });
});

router.patch('/:userId/role', (req, res) => {
  const user = getTarget(req);

  forbidSelf(req, 'изменить роль у');

  const role = req.body?.role;

  if (!ROLES.includes(role)) {
    throw new BadRequestError('Недопустимая роль.');
  }

  return res.json({ data: setUserRole(user.userId, role) });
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

  return res.json({ data: setUserStatus(user.userId, status) });
});

router.delete('/:userId', (req, res) => {
  const user = getTarget(req);

  forbidSelf(req, 'удалить');

  try {
    deleteUserWithData(user.userId);
  } catch (deleteError) {
    if (String(deleteError.code).startsWith('SQLITE_CONSTRAINT')) {
      throw new BadRequestError(
        'Аккаунт нельзя удалить: есть связанные данные.'
      );
    }

    throw deleteError;
  }

  return res.json({ data: { userId: user.userId, deleted: true } });
});

export default router;