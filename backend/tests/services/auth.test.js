import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import db from '../../db.js';
import {
  normalizePhone,
  requestOtp,
  requestRegistrationOtp,
  registerUser,
  verifyOtp
} from '../../services/auth.js';

let counter = 0;

const nextPhone = () => `+7999${String(1000000 + ++counter)}`;

function lastCode(phone) {
  const lines = console.log.mock.calls
    .map((call) => String(call[0]))
    .reverse();

  for (const line of lines) {
    if (line.includes(phone)) {
      const match = /код (\d{6})/.exec(line);

      if (match) {
        return match[1];
      }
    }
  }

  return null;
}

function advance(ms) {
  vi.setSystemTime(Date.now() + ms);
}

function register(overrides = {}) {
  const phone = overrides.phone ?? nextPhone();
  const sent = requestRegistrationOtp(phone);

  expect(sent.error).toBeUndefined();

  const result = registerUser({
    phone,
    code: lastCode(phone),
    fullName: 'Иван Петров',
    email: '',
    consent: true,
    ...overrides
  });

  return { phone, result };
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('normalizePhone', () => {
  it.each([
    ['+79991234567', '+79991234567'],
    ['  +79991234567  ', '+79991234567']
  ])('принимает %j', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each([
    '89991234567',
    '+7999123456',
    '+799912345678',
    '+7999123456a',
    '',
    '+7 999 123 45 67',
    '+19991234567',
    null,
    undefined,
    79991234567,
    {}
  ])('отклоняет %j', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe('requestOtp', () => {
  it.each(['', '123', '89991234567', null, undefined, 42])(
    'неверный номер %j даёт INVALID_PHONE',
    (phone) => {
      const result = requestOtp(phone);

      expect(result.error.status).toBe(400);
      expect(result.error.code).toBe('INVALID_PHONE');
    }
  );

  it('создаёт код и возвращает сроки', () => {
    const result = requestOtp(nextPhone());

    expect(result.data.resendAfterSeconds).toBe(60);
    expect(result.data.expiresInSeconds).toBe(120);
  });

  it('генерирует шестизначный код', () => {
    const phone = nextPhone();

    requestOtp(phone);

    expect(lastCode(phone)).toMatch(/^[1-9]\d{5}$/);
  });

  it('не отдаёт сам код в ответе', () => {
    const phone = nextPhone();
    const result = requestOtp(phone);

    expect(JSON.stringify(result)).not.toContain(lastCode(phone));
  });

  it('блокирует повторный запрос раньше 60 секунд', () => {
    const phone = nextPhone();

    requestOtp(phone);
    advance(10_000);

    const result = requestOtp(phone);

    expect(result.error.status).toBe(429);
    expect(result.error.code).toBe('OTP_RESEND_LIMIT');
    expect(result.error.message).toMatch(/\d+ сек/);
  });

  it('разрешает повторный запрос через 61 секунду', () => {
    const phone = nextPhone();

    requestOtp(phone);
    advance(61_000);

    expect(requestOtp(phone).error).toBeUndefined();
  });

  it('ограничивает 3 кода за 10 минут', () => {
    const phone = nextPhone();

    for (let i = 0; i < 3; i += 1) {
      expect(requestOtp(phone).error).toBeUndefined();
      advance(61_000);
    }

    const result = requestOtp(phone);

    expect(result.error.status).toBe(429);
    expect(result.error.code).toBe('OTP_REQUEST_LIMIT');
  });

  it('новый код аннулирует предыдущий', () => {
    const phone = nextPhone();

    requestOtp(phone);

    const first = lastCode(phone);

    advance(61_000);
    requestOtp(phone);

    const result = verifyOtp(phone, first);

    expect(result.error.status).toBe(401);
  });
});

describe('verifyOtp', () => {
  it('отклоняет неверный номер', () => {
    expect(verifyOtp('123', '123456').error.code).toBe('INVALID_PHONE');
  });

  it.each(['12345', '1234567', 'abcdef', 123456, null, '12 456', ''])(
    'формат кода %j даёт INVALID_OTP_CODE',
    (code) => {
      const result = verifyOtp(nextPhone(), code);

      expect(result.error.status).toBe(400);
      expect(result.error.code).toBe('INVALID_OTP_CODE');
    }
  );

  it('без запрошенного кода даёт OTP_INVALID_OR_EXPIRED', () => {
    const result = verifyOtp(nextPhone(), '123456');

    expect(result.error.status).toBe(401);
    expect(result.error.code).toBe('OTP_INVALID_OR_EXPIRED');
  });

  it('неверный код даёт OTP_INVALID', () => {
    const phone = nextPhone();

    requestOtp(phone);

    const result = verifyOtp(phone, '000000');

    expect(result.error.status).toBe(401);
    expect(result.error.code).toBe('OTP_INVALID');
  });

  it('код истекает через 2 минуты', () => {
    const phone = nextPhone();

    requestOtp(phone);

    const code = lastCode(phone);

    advance(121_000);

    expect(verifyOtp(phone, code).error.code).toBe('OTP_INVALID_OR_EXPIRED');
  });

  it('после 5 неверных попыток блокирует даже верный код', () => {
    const phone = nextPhone();

    requestOtp(phone);

    const code = lastCode(phone);

    for (let i = 0; i < 5; i += 1) {
      expect(verifyOtp(phone, '000000').error.code).toBe('OTP_INVALID');
    }

    const result = verifyOtp(phone, code);

    expect(result.error.status).toBe(429);
    expect(result.error.code).toBe('OTP_ATTEMPTS_EXCEEDED');
  });

  it('для незарегистрированного номера даёт USER_NOT_FOUND', () => {
    const phone = nextPhone();

    requestOtp(phone);

    const result = verifyOtp(phone, lastCode(phone));

    expect(result.error.status).toBe(404);
    expect(result.error.code).toBe('USER_NOT_FOUND');
  });

  it('код гасится даже при USER_NOT_FOUND', () => {
    const phone = nextPhone();

    requestOtp(phone);

    const code = lastCode(phone);

    verifyOtp(phone, code);

    expect(verifyOtp(phone, code).error.code).toBe('OTP_INVALID_OR_EXPIRED');
  });

  it('пускает зарегистрированного пользователя', () => {
    const { phone, result: registered } = register();

    requestOtp(phone);

    const result = verifyOtp(phone, lastCode(phone));

    expect(result.error).toBeUndefined();
    expect(result.data.user.userId).toBe(registered.data.user.userId);
    expect(result.data.user.phoneNumber).toBe(phone);
  });

  it('код одноразовый', () => {
    const { phone } = register();

    requestOtp(phone);

    const code = lastCode(phone);

    verifyOtp(phone, code);

    expect(verifyOtp(phone, code).error.status).toBe(401);
  });

  it('не пускает неактивного пользователя', () => {
    const { phone } = register();

    // Значение статуса при необходимости поправьте под схему базы.
    db.prepare(
      "UPDATE users SET status = 'blocked' WHERE phone_number = ?"
    ).run(phone);

    requestOtp(phone);

    const result = verifyOtp(phone, lastCode(phone));

    expect(result.error.status).toBe(403);
    expect(result.error.code).toBe('USER_INACTIVE');
  });
});

describe('requestRegistrationOtp', () => {
  it('отправляет код новому номеру', () => {
    expect(requestRegistrationOtp(nextPhone()).data.expiresInSeconds).toBe(120);
  });

  it('отказывает уже зарегистрированному номеру', () => {
    const { phone } = register();
    const result = requestRegistrationOtp(phone);

    expect(result.error.status).toBe(409);
    expect(result.error.code).toBe('PHONE_TAKEN');
  });
});

describe('registerUser: имя', () => {
  it.each([
    '',
    'А',
    'а'.repeat(101),
    '123',
    'Иван<script>',
    'Ivan_1'
  ])('имя %j отклоняется', (fullName) => {
    const { result } = register({ fullName });

    expect(result.error.status).toBe(400);
    expect(result.error.code).toBe('INVALID_NAME');
  });

  it.each(['Иван Петров', "O'Brien", 'Анна-Мария'])(
    'имя %j принимается',
    (fullName) => {
      const { result } = register({ fullName });

      expect(result.error).toBeUndefined();
      expect(result.data.user.fullName).toBe(fullName);
    }
  );
});

describe('registerUser: почта', () => {
  it.each([
    'abc',
    'a@b',
    'a@@b.com',
    'a..b@c.com',
    'a@b.c',
    `${'x'.repeat(65)}@mail.com`,
    'a b@mail.com'
  ])('почта %j отклоняется', (email) => {
    const { result } = register({ email });

    expect(result.error.status).toBe(400);
    expect(result.error.code).toBe('INVALID_EMAIL');
  });

  it.each(['user@example.com', 'first.last+tag@mail.co.uk'])(
    'почта %j принимается',
    (email) => {
      const { result } = register({ email: `${counter}${email}` });

      expect(result.error).toBeUndefined();
    }
  );

  it('пустая почта сохраняется как null', () => {
    const { result } = register({ email: '' });

    expect(result.data.user.email).toBeNull();
  });

  it('повторная почта даёт EMAIL_TAKEN', () => {
    const email = `dup${Date.now()}@example.com`;

    register({ email });

    const { result } = register({ email });

    expect(result.error.status).toBe(409);
    expect(result.error.code).toBe('EMAIL_TAKEN');
  });
});

describe('registerUser: прочее', () => {
  it.each([false, undefined, 'true'])(
    'согласие %j даёт CONSENT_REQUIRED',
    (consent) => {
      const { result } = register({ consent });

      expect(result.error.status).toBe(400);
      expect(result.error.code).toBe('CONSENT_REQUIRED');
    }
  );

  it('без payload даёт INVALID_PHONE', () => {
    expect(registerUser(undefined).error.code).toBe('INVALID_PHONE');
  });

  it('повторная регистрация номера даёт PHONE_TAKEN', () => {
    const { phone } = register();
    const result = registerUser({
      phone,
      code: '123456',
      fullName: 'Иван Петров',
      consent: true
    });

    expect(result.error.status).toBe(409);
    expect(result.error.code).toBe('PHONE_TAKEN');
  });

  it('без запроса кода даёт OTP_INVALID_OR_EXPIRED', () => {
    const result = registerUser({
      phone: nextPhone(),
      code: '123456',
      fullName: 'Иван Петров',
      consent: true
    });

    expect(result.error.status).toBe(401);
  });

  it('неверный код даёт OTP_INVALID', () => {
    const { result } = register({ code: '000000' });

    expect(result.error.code).toBe('OTP_INVALID');
  });

  it('создаёт пользователя с ролью user', () => {
    const { phone, result } = register();

    expect(result.data.user.role).toBe('user');
    expect(result.data.user.phoneNumber).toBe(phone);
  });
});