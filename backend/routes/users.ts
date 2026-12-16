import { Router } from 'express';
import type { Response } from 'express';

import authCheck from '../middleware/authCheck.js';
import { saveUserProfile } from '../models/users.js';
import type { User } from '../types.js';

const router = Router();

const NAME_PATTERN = /^\p{L}[\p{L}\s'’.-]*$/u;

const EMAIL_PATTERN =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function normalizeText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim().replace(/\s+/g, ' ');
}

function badRequest(res: Response, code: string, message: string): void {
  res.status(400).json({
    error: { code, message }
  });
}

router.get('/me', authCheck, (req, res) => {
  const user = req.user as User;

  res.json({
    data: {
      userId: user.userId,
      phoneNumber: user.phoneNumber,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt
    }
  });
});

router.patch('/me', authCheck, (req, res) => {
  const user = req.user as User;
  const body = (req.body ?? {}) as { fullName?: unknown; email?: unknown };

  // Принимаем только разрешённые поля.
  // role, userId, status и другие поля игнорируются.
  const fullName = normalizeText(body.fullName);
  const email = normalizeText(body.email);

  if (fullName) {
    if (fullName.length < 2 || fullName.length > 100) {
      badRequest(
        res,
        'INVALID_FULL_NAME',
        'Имя должно содержать от 2 до 100 символов.'
      );
      return;
    }

    if (!NAME_PATTERN.test(fullName)) {
      badRequest(
        res,
        'INVALID_FULL_NAME',
        'Имя может содержать только буквы, пробелы, дефис и апостроф.'
      );
      return;
    }
  }

  if (email) {
    if (email.length > 254) {
      badRequest(
        res,
        'INVALID_EMAIL',
        'Адрес электронной почты слишком длинный.'
      );
      return;
    }

    if (
      (email.split('@')[0] ?? '').length > 64 ||
      email.includes('..') ||
      !EMAIL_PATTERN.test(email)
    ) {
      badRequest(
        res,
        'INVALID_EMAIL',
        'Введите корректный адрес электронной почты.'
      );
      return;
    }
  }

  const updatedUser = saveUserProfile({
    userId: user.userId,
    fullName: fullName || null,
    email: email || null
  });

  if (!updatedUser) {
    res.status(404).json({
      error: {
        code: 'USER_NOT_FOUND',
        message: 'Пользователь не найден.'
      }
    });
    return;
  }

  res.json({
    data: {
      userId: updatedUser.userId,
      phoneNumber: updatedUser.phoneNumber,
      fullName: updatedUser.fullName,
      email: updatedUser.email,
      role: updatedUser.role,
      createdAt: updatedUser.createdAt,
      updatedAt: updatedUser.updatedAt
    }
  });
});

export default router;