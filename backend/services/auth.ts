import { createHash, randomInt, randomUUID } from 'node:crypto';

import db from '../db.js';
import {
  saveOtp,
  getLatestOtp,
  countRecentOtp,
  invalidateOutstandingOtp,
  increaseOtpAttempts,
  markOtpConsumed
} from '../models/otp.js';
import type { OtpRow } from '../types.js';

const OTP_TTL_MS = 2 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_REQUEST_LIMIT = 3;

const DEMO_PHONE = '+79991234567';

const NAME_PATTERN = /^\p{L}[\p{L}\s'’.-]*$/u;

const EMAIL_PATTERN =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export interface Failure {
  error: { status: number; code: string; message: string };
}

interface DbUser {
  user_id: string;
  phone_number: string;
  full_name: string | null;
  email: string | null;
  role: string;
  status: string;
}

interface RegisterPayload {
  phone?: unknown;
  fullName?: unknown;
  email?: unknown;
  consent?: unknown;
  code?: unknown;
}

function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const phone = value.trim();

  if (!/^\+7\d{10}$/.test(phone)) {
    return null;
  }

  return phone;
}

function hashCode(code: string): string {
  return createHash('sha256')
    .update(code)
    .digest('hex');
}

function failure(status: number, code: string, message: string): Failure {
  return { error: { status, code, message } };
}

const invalidPhone = (): Failure =>
  failure(
    400,
    'INVALID_PHONE',
    'Введите номер в формате +79991234567.'
  );

const selectUserByPhone = db.prepare(`
  SELECT
    user_id,
    phone_number,
    full_name,
    email,
    role,
    status
  FROM users
  WHERE phone_number = ?
  LIMIT 1
`);

const insertUser = db.prepare(`
  INSERT INTO users (user_id, phone_number, full_name, email, role, status)
  VALUES (?, ?, ?, ?, 'user', 'active')
`);

const findUserByPhone = (phoneNumber: string): DbUser | undefined =>
  selectUserByPhone.get(phoneNumber) as DbUser | undefined;

function publicUser(user: DbUser) {
  return {
    userId: user.user_id,
    phoneNumber: user.phone_number,
    fullName: user.full_name,
    email: user.email,
    role: user.role
  };
}

export function requestOtp(phone: unknown) {
  const phoneNumber = normalizePhone(phone);

  if (!phoneNumber) {
    return invalidPhone();
  }

  const now = Date.now();
  const recentCount = countRecentOtp(
    phoneNumber,
    now - 10 * 60 * 1000
  );

  if (recentCount >= OTP_REQUEST_LIMIT) {
    return failure(
      429,
      'OTP_REQUEST_LIMIT',
      'Слишком много запросов кода. Повторите попытку позже.'
    );
  }

  const latestOtp = getLatestOtp(phoneNumber);

  if (
    latestOtp &&
    latestOtp.consumedAt === null &&
    latestOtp.expiresAt > now &&
    latestOtp.createdAt + OTP_RESEND_MS > now
  ) {
    const secondsLeft = Math.ceil(
      (latestOtp.createdAt + OTP_RESEND_MS - now) / 1000
    );

    return failure(
      429,
      'OTP_RESEND_LIMIT',
      `Новый код можно запросить через ${secondsLeft} сек.`
    );
  }

  invalidateOutstandingOtp(phoneNumber, now);

  const code = String(randomInt(100000, 1000000));

  saveOtp({
    phoneNumber,
    codeHash: hashCode(code),
    createdAt: now,
    expiresAt: now + OTP_TTL_MS
  });

  console.log(
    `[DEV OTP] ${phoneNumber}: код ${code} (действует 2 минуты)`
  );

  return {
    data: {
      message: 'Код подтверждения создан.',
      resendAfterSeconds: Math.ceil(OTP_RESEND_MS / 1000),
      expiresInSeconds: Math.ceil(OTP_TTL_MS / 1000)
    }
  };
}

export function requestRegistrationOtp(phone: unknown) {
  const phoneNumber = normalizePhone(phone);

  if (!phoneNumber) {
    return invalidPhone();
  }

  if (findUserByPhone(phoneNumber)) {
    return failure(
      409,
      'PHONE_TAKEN',
      'Этот номер уже зарегистрирован. Перейдите на вкладку «Вход».'
    );
  }

  return requestOtp(phoneNumber);
}

// Общая проверка кода. Код не гасится: это делает вызывающая функция.
function checkOtp(
  phoneNumber: string,
  code: unknown
): Failure | { otp: OtpRow } {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return failure(400, 'INVALID_OTP_CODE', 'Введите 6 цифр кода.');
  }

  const now = Date.now();
  const otp = getLatestOtp(phoneNumber);

  if (!otp || otp.consumedAt !== null || otp.expiresAt <= now) {
    return failure(
      401,
      'OTP_INVALID_OR_EXPIRED',
      'Код недействителен или истёк. Запросите новый.'
    );
  }

  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    markOtpConsumed(otp.otpId, now);

    return failure(
      429,
      'OTP_ATTEMPTS_EXCEEDED',
      'Слишком много попыток. Запросите новый код.'
    );
  }

  if (otp.codeHash !== hashCode(code)) {
    increaseOtpAttempts(otp.otpId);

    return failure(
      401,
      'OTP_INVALID',
      'Неверный код подтверждения.'
    );
  }

  return { otp };
}

export function verifyOtp(phone: unknown, code: unknown) {
  const phoneNumber = normalizePhone(phone);

  if (!phoneNumber) {
    return invalidPhone();
  }

  const checked = checkOtp(phoneNumber, code);

  if ('error' in checked) {
    return checked;
  }

  const now = Date.now();
  const user = findUserByPhone(phoneNumber);

  if (!user) {
    markOtpConsumed(checked.otp.otpId, now);

    return failure(
      404,
      'USER_NOT_FOUND',
      'Аккаунт с таким номером не найден. ' +
        'Перейдите на вкладку «Регистрация».'
    );
  }

  if (user.status !== 'active') {
    markOtpConsumed(checked.otp.otpId, now);

    return failure(403, 'USER_INACTIVE', 'Аккаунт недоступен.');
  }

  markOtpConsumed(checked.otp.otpId, now);

  return {
    data: {
      user: publicUser(user)
    }
  };
}

export function registerUser(payload: RegisterPayload | null | undefined) {
  const input: RegisterPayload = payload ?? {};
  const phoneNumber = normalizePhone(input.phone);

  if (!phoneNumber) {
    return invalidPhone();
  }

  const fullName =
    typeof input.fullName === 'string'
      ? input.fullName.trim()
      : '';

  const email =
    typeof input.email === 'string' ? input.email.trim() : '';

  if (
    fullName.length < 2 ||
    fullName.length > 100 ||
    !NAME_PATTERN.test(fullName)
  ) {
    return failure(
      400,
      'INVALID_NAME',
      'Имя может содержать только буквы, пробелы, дефис и апостроф (2–100 символов).'
    );
  }

  if (
    email &&
    (email.length > 254 ||
      (email.split('@')[0] ?? '').length > 64 ||
      email.includes('..') ||
      !EMAIL_PATTERN.test(email))
  ) {
    return failure(
      400,
      'INVALID_EMAIL',
      'Введите корректный адрес электронной почты.'
    );
  }

  if (input.consent !== true) {
    return failure(
      400,
      'CONSENT_REQUIRED',
      'Подтвердите согласие на обработку данных.'
    );
  }

  if (findUserByPhone(phoneNumber)) {
    return failure(
      409,
      'PHONE_TAKEN',
      'Этот номер уже зарегистрирован. Перейдите на вкладку «Вход».'
    );
  }

  const checked = checkOtp(phoneNumber, input.code);

  if ('error' in checked) {
    return checked;
  }

  try {
    insertUser.run(
      randomUUID(),
      phoneNumber,
      fullName,
      email || null
    );
  } catch (insertError) {
    const dbError = insertError as { code?: unknown; message?: unknown };

    if (String(dbError.code).startsWith('SQLITE_CONSTRAINT')) {
      const emailTaken = String(dbError.message).includes(
        'users.email'
      );

      return failure(
        409,
        emailTaken ? 'EMAIL_TAKEN' : 'USER_EXISTS',
        emailTaken
          ? 'Эта электронная почта уже используется.'
          : 'Пользователь с такими данными уже есть.'
      );
    }

    throw insertError;
  }

  markOtpConsumed(checked.otp.otpId, Date.now());

  const user = findUserByPhone(phoneNumber) as DbUser;

  return {
    data: {
      user: publicUser(user)
    }
  };
}

export { normalizePhone, DEMO_PHONE };