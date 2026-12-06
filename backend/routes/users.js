import { Router } from 'express';

import authCheck from '../middleware/authCheck.js';

import { saveUserProfile } from '../models/users.js';

const router = Router();

const NAME_PATTERN = /^\p{L}[\p{L}\s'’.-]*$/u;

const EMAIL_PATTERN =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function normalizeText(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim().replace(/\s+/g, ' ');
}

function badRequest(res, code, message) {
  return res.status(400).json({
    error: { code, message }
  });
}

router.get('/me', authCheck, (req, res) => {
  res.json({
    data: {
      userId: req.user.userId,
      phoneNumber: req.user.phoneNumber,
      fullName: req.user.fullName,
      email: req.user.email,
      role: req.user.role,
      createdAt: req.user.createdAt
    }
  });
});

router.patch('/me', authCheck, (req, res) => {
  const body = req.body ?? {};

  // Принимаем только разрешённые поля.
  // role, userId, status и другие поля игнорируются.
  const fullName = normalizeText(body.fullName);
  const email = normalizeText(body.email);

  if (fullName) {
    if (fullName.length < 2 || fullName.length > 100) {
      return badRequest(
        res,
        'INVALID_FULL_NAME',
        'Имя должно содержать от 2 до 100 символов.'
      );
    }

    if (!NAME_PATTERN.test(fullName)) {
      return badRequest(
        res,
        'INVALID_FULL_NAME',
        'Имя может содержать только буквы, пробелы, дефис и апостроф.'
      );
    }
  }

  if (email) {
    if (email.length > 254) {
      return badRequest(
        res,
        'INVALID_EMAIL',
        'Адрес электронной почты слишком длинный.'
      );
    }

    if (
      email.split('@')[0].length > 64 ||
      email.includes('..') ||
      !EMAIL_PATTERN.test(email)
    ) {
      return badRequest(
        res,
        'INVALID_EMAIL',
        'Введите корректный адрес электронной почты.'
      );
    }
  }

  const updatedUser = saveUserProfile({
    userId: req.user.userId,
    fullName: fullName || null,
    email: email || null
  });

  if (!updatedUser) {
    return res.status(404).json({
      error: {
        code: 'USER_NOT_FOUND',
        message: 'Пользователь не найден.'
      }
    });
  }

  return res.json({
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