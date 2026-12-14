import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

import app from '../../app.js';

const API = '/api/v1';
const ORIGIN = 'http://localhost:5173';

let counter = 0;

const nextPhone = () => `+7998${String(1000000 + ++counter)}`;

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

function refreshCookie(res) {
  const cookies = res.headers['set-cookie'] || [];

  return cookies.find((item) => item.startsWith('ctours_refresh='));
}

function cookieHeader(setCookie) {
  return setCookie.split(';')[0];
}

async function registerNew(overrides = {}) {
  const phone = overrides.phone ?? nextPhone();

  await request(app)
    .post(`${API}/auth/register/send`)
    .send({ phone })
    .expect(202);

  const res = await request(app)
    .post(`${API}/auth/register`)
    .set('Origin', ORIGIN)
    .send({
      phone,
      code: lastCode(phone),
      fullName: 'Иван Петров',
      email: '',
      consent: true,
      ...overrides
    });

  return { phone, res };
}

async function login(phone, cookie) {
  await request(app)
    .post(`${API}/auth/otp/send`)
    .send({ phone })
    .expect(202);

  const req = request(app)
    .post(`${API}/auth/otp/verify`)
    .set('Origin', ORIGIN);

  if (cookie) {
    req.set('Cookie', cookie);
  }

  return req.send({ phone, code: lastCode(phone) });
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Общие заголовки и маршруты', () => {
  it('health отвечает 200', async () => {
    const res = await request(app).get(`${API}/health`);

    expect(res.status).toBe(200);
  });

  it('не отдаёт заголовок X-Powered-By', async () => {
    const res = await request(app).get(`${API}/health`);

    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('добавляет заголовки helmet', async () => {
    const res = await request(app).get(`${API}/health`);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('политика CSP разрешает https-картинки', async () => {
    const res = await request(app).get(`${API}/health`);

    expect(res.headers['content-security-policy']).toMatch(
      /img-src[^;]*https:/
    );
  });

  it('политика CSP не содержит upgrade-insecure-requests', async () => {
    const res = await request(app).get(`${API}/health`);

    expect(res.headers['content-security-policy']).not.toMatch(
      /upgrade-insecure-requests/
    );
  });

  it.each(['get', 'post', 'put', 'delete'])(
    'неизвестный маршрут (%s) даёт 404 ROUTE_NOT_FOUND',
    async (method) => {
      const res = await request(app)[method](`${API}/no-such-route`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    }
  );
});

describe('POST /auth/otp/send', () => {
  it('возвращает 202 и сроки', async () => {
    const res = await request(app)
      .post(`${API}/auth/otp/send`)
      .send({ phone: nextPhone() });

    expect(res.status).toBe(202);
    expect(res.body.data.expiresInSeconds).toBe(120);
    expect(res.body.data.resendAfterSeconds).toBe(60);
  });

  it('запрещает кэширование ответа', async () => {
    const res = await request(app)
      .post(`${API}/auth/otp/send`)
      .send({ phone: nextPhone() });

    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('не требует заголовка Origin', async () => {
    const res = await request(app)
      .post(`${API}/auth/otp/send`)
      .send({ phone: nextPhone() });

    expect(res.status).toBe(202);
  });

  it('не возвращает код в теле ответа', async () => {
    const phone = nextPhone();
    const res = await request(app)
      .post(`${API}/auth/otp/send`)
      .send({ phone });

    expect(JSON.stringify(res.body)).not.toContain(lastCode(phone));
  });

  it.each(['', '123', '89991234567'])(
    'неверный номер %j даёт 400 INVALID_PHONE',
    async (phone) => {
      const res = await request(app)
        .post(`${API}/auth/otp/send`)
        .send({ phone });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PHONE');
    }
  );

  it('запрос без тела даёт 400 INVALID_PHONE', async () => {
    const res = await request(app).post(`${API}/auth/otp/send`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PHONE');
  });

  it('повтор раньше 60 секунд даёт 429 OTP_RESEND_LIMIT', async () => {
    const phone = nextPhone();

    await request(app).post(`${API}/auth/otp/send`).send({ phone });

    const res = await request(app)
      .post(`${API}/auth/otp/send`)
      .send({ phone });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('OTP_RESEND_LIMIT');
  });
});

describe('Проверка Origin', () => {
  const endpoints = [
    '/auth/otp/verify',
    '/auth/register',
    '/auth/refresh',
    '/auth/logout'
  ];

  const origins = [
    ['без Origin', null],
    ['чужой сайт', 'http://evil.example'],
    ['другой порт', 'http://localhost:3000']
  ];

  describe.each(endpoints)('%s', (endpoint) => {
    it.each(origins)('%s даёт 403 ORIGIN_NOT_ALLOWED', async (_name, origin) => {
      const req = request(app).post(`${API}${endpoint}`);

      if (origin) {
        req.set('Origin', origin);
      }

      const res = await req.send({});

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
    });
  });

  it.each(['http://localhost:5173', 'http://127.0.0.1:5173'])(
    'Origin %s пропускается',
    async (origin) => {
      const res = await request(app)
        .post(`${API}/auth/refresh`)
        .set('Origin', origin);

      expect(res.status).toBe(401);
    }
  );
});

describe('Регистрация', () => {
  it('создаёт пользователя и выдаёт cookie', async () => {
    const { phone, res } = await registerNew();

    expect(res.status).toBe(200);
    expect(res.body.data.user.phoneNumber).toBe(phone);
    expect(refreshCookie(res)).toBeDefined();
  });

  it('cookie обновления имеет защитные атрибуты', async () => {
    const { res } = await registerNew();
    const cookie = refreshCookie(res);

    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('cookie не выдаётся при ошибке', async () => {
    const { res } = await registerNew({ consent: false });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CONSENT_REQUIRED');
    expect(refreshCookie(res)).toBeUndefined();
  });

  it('неверный код даёт 401 OTP_INVALID', async () => {
    const { res } = await registerNew({ code: '000000' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  it('повторная отправка кода для занятого номера даёт 409', async () => {
    const { phone } = await registerNew();

    const res = await request(app)
      .post(`${API}/auth/register/send`)
      .send({ phone });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PHONE_TAKEN');
  });

  it('register/send принимает новый номер без Origin', async () => {
    const res = await request(app)
      .post(`${API}/auth/register/send`)
      .send({ phone: nextPhone() });

    expect(res.status).toBe(202);
  });

  it('некорректное имя даёт 400 INVALID_NAME', async () => {
    const { res } = await registerNew({ fullName: '123' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_NAME');
  });

  it('некорректная почта даёт 400 INVALID_EMAIL', async () => {
    const { res } = await registerNew({ email: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
  });
});

describe('Вход по коду', () => {
  it('существующий пользователь входит и получает cookie', async () => {
    const { phone } = await registerNew();
    const res = await login(phone);

    expect(res.status).toBe(200);
    expect(res.body.data.user.phoneNumber).toBe(phone);
    expect(refreshCookie(res)).toBeDefined();
  });

  it('неверный код даёт 401 OTP_INVALID', async () => {
    const { phone } = await registerNew();

    await request(app).post(`${API}/auth/otp/send`).send({ phone });

    const res = await request(app)
      .post(`${API}/auth/otp/verify`)
      .set('Origin', ORIGIN)
      .send({ phone, code: '000000' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  it('незарегистрированный номер даёт 404 USER_NOT_FOUND', async () => {
    const res = await login(nextPhone());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('неверный формат кода даёт 400 INVALID_OTP_CODE', async () => {
    const res = await request(app)
      .post(`${API}/auth/otp/verify`)
      .set('Origin', ORIGIN)
      .send({ phone: nextPhone(), code: '12' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_OTP_CODE');
  });

  it('повторный вход отзывает прежнюю сессию', async () => {
    const { phone, res: registered } = await registerNew();
    const first = cookieHeader(refreshCookie(registered));

    const second = await login(phone, first);
    const secondCookie = cookieHeader(refreshCookie(second));

    const oldRefresh = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Origin', ORIGIN)
      .set('Cookie', first);

    const newRefresh = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Origin', ORIGIN)
      .set('Cookie', secondCookie);

    expect(oldRefresh.status).toBe(401);
    expect(newRefresh.status).toBe(200);
  });
});

describe('Обновление сессии и выход', () => {
  it('refresh с действующей cookie даёт 200', async () => {
    const { res: registered } = await registerNew();

    const res = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookieHeader(refreshCookie(registered)));

    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  it('refresh без cookie даёт 401 SESSION_EXPIRED', async () => {
    const res = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Origin', ORIGIN);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('refresh с поддельной cookie даёт 401 и очищает её', async () => {
    const res = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Origin', ORIGIN)
      .set('Cookie', 'ctours_refresh=fake-token');

    expect(res.status).toBe(401);
    expect(refreshCookie(res)).toMatch(/ctours_refresh=;/);
  });

  it('logout отвечает 200 с сообщением', async () => {
    const { res: registered } = await registerNew();

    const res = await request(app)
      .post(`${API}/auth/logout`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookieHeader(refreshCookie(registered)));

    expect(res.status).toBe(200);
    expect(res.body.data.message).toBe('Вы вышли из аккаунта.');
  });

  it('logout очищает cookie', async () => {
    const res = await request(app)
      .post(`${API}/auth/logout`)
      .set('Origin', ORIGIN);

    expect(refreshCookie(res)).toMatch(/ctours_refresh=;/);
  });

  it('logout без cookie тоже даёт 200', async () => {
    const res = await request(app)
      .post(`${API}/auth/logout`)
      .set('Origin', ORIGIN);

    expect(res.status).toBe(200);
  });

  it('после logout прежняя cookie не работает', async () => {
    const { res: registered } = await registerNew();
    const cookie = cookieHeader(refreshCookie(registered));

    await request(app)
      .post(`${API}/auth/logout`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie);

    const res = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie);

    expect(res.status).toBe(401);
  });
});