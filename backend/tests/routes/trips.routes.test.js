import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../middleware/authCheck.js', () => ({
  default: (req, res, next) => {
    const raw = req.get('x-test-user');

    if (!raw) {
      return res.status(401).json({
        error: { code: 'AUTH_REQUIRED', message: 'Необходима авторизация.' }
      });
    }

    req.user = JSON.parse(decodeURIComponent(raw));

    return next();
  }
}));

vi.mock('../../models/tripRequests.js', () => ({
  createTripRequest: vi.fn(),
  deleteTripRequest: vi.fn(),
  getAllTripRequests: vi.fn(),
  getTripRequestById: vi.fn(),
  getTripRequestsByUser: vi.fn(),
  setTripRequestStatus: vi.fn()
}));

vi.mock('../../models/travel.js', () => ({
  getEvents: vi.fn(),
  getActiveCities: vi.fn(),
  getHotels: vi.fn(),
  getCarriers: vi.fn()
}));

import errorHandler from '../../middleware/errorHandler.js';
import {
  getActiveCities,
  getCarriers,
  getEvents,
  getHotels
} from '../../models/travel.js';
import {
  createTripRequest,
  deleteTripRequest,
  getAllTripRequests,
  getTripRequestById,
  getTripRequestsByUser,
  setTripRequestStatus
} from '../../models/tripRequests.js';
import router from '../../routes/trips.js';

const app = express();

app.use(express.json());
app.use('/api/v1/trips', router);
app.use(errorHandler);

const USER = { userId: 'u1', fullName: 'Иван Петров', role: 'user' };
const ADMIN = { userId: 'a1', fullName: 'Админ', role: 'admin' };

const row = (extra = {}) => ({
  requestId: 'r1',
  userId: 'u1',
  status: 'new',
  snapshot: JSON.stringify({ a: 1 }),
  ...extra
});

const contact = {
  name: 'Иван Петров',
  phone: '+79991234567',
  comment: 'Позвоните'
};

const quoteBody = (extra = {}) => ({
  countryId: 'jp',
  travelers: 2,
  tier: 'standard',
  items: [{ cityId: 'c1', nights: 3 }],
  startDate: '2027-04-01',
  contact,
  ...extra
});

function call(method, url, { user, body } = {}) {
  const req = request(app)[method](url);

  if (user) {
    req.set('x-test-user', encodeURIComponent(JSON.stringify(user)));
  }

  return body === undefined ? req : req.send(body);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 8, 12, 0, 0));
  vi.spyOn(console, 'error').mockImplementation(() => {});

  getActiveCities.mockReturnValue([
    { cityId: 'c1', nameRu: 'Токио', countryId: 'jp', countryName: 'Япония' }
  ]);
  getHotels.mockReturnValue([
    { hotelId: 'h2', cityId: 'c1', stars: 4, pricePerNight: 8000 }
  ]);
  getCarriers.mockReturnValue([
    { carrierId: 'k2', countryId: 'jp', tier: 'standard', price: 30000 }
  ]);
  getEvents.mockReturnValue([]);
  createTripRequest.mockReturnValue(row());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('POST /trips', () => {
  const send = (body, user = USER) => call('post', '/api/v1/trips', { user, body });

  it('без авторизации даёт 401', async () => {
    const res = await call('post', '/api/v1/trips', { body: quoteBody() });

    expect(res.status).toBe(401);
  });

  it('создаёт заявку и сохраняет рассчитанные суммы', async () => {
    const res = await send(quoteBody());

    expect(res.status).toBe(201);
    expect(createTripRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        countryId: 'jp',
        tier: 'standard',
        travelers: 2,
        startDate: '2027-04-01',
        endDate: '2027-04-04',
        total: 84000,
        perPerson: 42000,
        contactName: 'Иван Петров',
        contactPhone: '+79991234567',
        comment: 'Позвоните'
      })
    );
  });

  it('сохраняет снимок расчёта в JSON', async () => {
    await send(quoteBody());

    const snapshot = JSON.parse(createTripRequest.mock.calls[0][0].snapshot);

    expect(snapshot.countryName).toBe('Япония');
    expect(snapshot.nights).toBe(3);
    expect(snapshot.season.id).toBe('regular');
    expect(snapshot.current.totals.total).toBe(84000);
  });

  it('возвращает заявку с разобранным снимком', async () => {
    createTripRequest.mockReturnValue(row({ snapshot: JSON.stringify({ x: 1 }) }));

    const res = await send(quoteBody());

    expect(res.body.data.requestId).toBe('r1');
    expect(res.body.data.snapshot).toEqual({ x: 1 });
  });

  it('число путешественников и страна приводятся к нужным типам', async () => {
    await send(quoteBody({ travelers: '2' }));

    const args = createTripRequest.mock.calls[0][0];

    expect(args.travelers).toBe(2);
    expect(args.countryId).toBe('jp');
  });

  it('неизвестный уровень заменяется на standard', async () => {
    await send(quoteBody({ tier: 'luxury' }));

    expect(createTripRequest.mock.calls[0][0].tier).toBe('standard');
  });

  it.each([
    ['userId', { userId: 'u1' }, 'u1'],
    ['id', { id: 7 }, '7'],
    ['user_id', { user_id: 'z' }, 'z'],
    ['sub', { sub: 'abc' }, 'abc'],
    ['приоритет userId над id', { userId: 'u1', id: 'zzz' }, 'u1']
  ])('идентификатор пользователя из поля %s', async (_name, user, expected) => {
    await send(quoteBody(), user);

    expect(createTripRequest.mock.calls[0][0].userId).toBe(expected);
  });

  it('пользователь без идентификатора даёт 500', async () => {
    const res = await send(quoteBody(), {});

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(createTripRequest).not.toHaveBeenCalled();
  });

  describe('контакт', () => {
    const nameLength = 'Укажите имя (от 2 до 100 символов).';
    const namePattern = 'Имя может содержать только буквы, пробелы, дефис и апостроф.';
    const phoneMessage = 'Укажите номер телефона в формате +79991234567.';

    it.each([
      ['контакт отсутствует', undefined, nameLength],
      ['контакт null', null, nameLength],
      ['контакт строкой', 'Иван', nameLength],
      ['имя из одной буквы', { ...contact, name: 'А' }, nameLength],
      ['пустое имя', { ...contact, name: '' }, nameLength],
      ['имя без значения', { ...contact, name: undefined }, nameLength],
      ['слишком длинное имя', { ...contact, name: 'а'.repeat(101) }, nameLength],
      ['имя из цифр', { ...contact, name: '123' }, namePattern],
      ['имя с тегом', { ...contact, name: 'Иван<script>' }, namePattern],
      ['имя с подчёркиванием', { ...contact, name: 'Ivan_1' }, namePattern]
    ])('%s', async (_name, value, message) => {
      const res = await send(quoteBody({ contact: value }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(message);
      expect(createTripRequest).not.toHaveBeenCalled();
    });

    it.each(['89991234567', '+7999123456', '+7 999 123 45 67', '', undefined, 12345])(
      'телефон %j отклоняется',
      async (phone) => {
        const res = await send(quoteBody({ contact: { ...contact, phone } }));

        expect(res.status).toBe(400);
        expect(res.body.error.message).toBe(phoneMessage);
      }
    );

    it('комментарий длиннее 500 символов отклоняется', async () => {
      const res = await send(
        quoteBody({ contact: { ...contact, comment: 'а'.repeat(501) } })
      );

      expect(res.body.error.message).toBe('Комментарий не должен превышать 500 символов.');
    });

    it.each(['Привет <b>', 'Текст\u0000'])('комментарий %j отклоняется', async (comment) => {
      const res = await send(quoteBody({ contact: { ...contact, comment } }));

      expect(res.body.error.message).toBe('Комментарий содержит недопустимые символы.');
    });

    it.each(["О'Брайен", 'Анна-Мария', 'Д’Артаньян'])('имя %s принимается', async (name) => {
      const res = await send(quoteBody({ contact: { ...contact, name } }));

      expect(res.status).toBe(201);
    });

    it('нормализует пробелы в имени', async () => {
      await send(quoteBody({ contact: { ...contact, name: '  Иван   Петров ' } }));

      expect(createTripRequest.mock.calls[0][0].contactName).toBe('Иван Петров');
    });

    it('комментарий можно не указывать', async () => {
      await send(quoteBody({ contact: { name: contact.name, phone: contact.phone } }));

      expect(createTripRequest.mock.calls[0][0].comment).toBe('');
    });
  });

  describe('дата и расчёт', () => {
    it.each([undefined, null, ''])('дата %j: нужно выбрать дату', async (startDate) => {
      const res = await send(quoteBody({ startDate }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Выберите дату начала поездки.');
    });

    it('ошибка контакта проверяется раньше даты', async () => {
      const res = await send(quoteBody({ startDate: undefined, contact: undefined }));

      expect(res.body.error.message).toBe('Укажите имя (от 2 до 100 символов).');
    });

    it.each([
      [{ travelers: 0 }, 'Количество путешественников — от 1 до 10.'],
      [{ startDate: '2027-02-30' }, 'Некорректная дата начала поездки.'],
      [{ startDate: '2026-12-07' }, 'Дата начала не может быть в прошлом.'],
      [{ countryId: 'xx' }, 'Выберите страну.'],
      [{ items: [] }, 'Выберите от 1 до 10 городов.']
    ])('ошибка расчёта %j даёт 400', async (extra, message) => {
      const res = await send(quoteBody(extra));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe(message);
      expect(createTripRequest).not.toHaveBeenCalled();
    });
  });
});

describe('GET /trips/my', () => {
  it('без авторизации даёт 401', async () => {
    expect((await call('get', '/api/v1/trips/my')).status).toBe(401);
  });

  it('возвращает заявки пользователя с разобранными снимками', async () => {
    getTripRequestsByUser.mockReturnValue([
      row({ requestId: 'r1', snapshot: '{"a":1}' }),
      row({ requestId: 'r2', snapshot: '{"b":2}' })
    ]);

    const res = await call('get', '/api/v1/trips/my', { user: USER });

    expect(res.status).toBe(200);
    expect(getTripRequestsByUser).toHaveBeenCalledWith('u1');
    expect(res.body.data.map((item) => item.snapshot)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('повреждённый снимок превращается в null', async () => {
    getTripRequestsByUser.mockReturnValue([row({ snapshot: '{bad json' })]);

    const res = await call('get', '/api/v1/trips/my', { user: USER });

    expect(res.status).toBe(200);
    expect(res.body.data[0].snapshot).toBeNull();
  });

  it('без заявок возвращает пустой список', async () => {
    getTripRequestsByUser.mockReturnValue([]);

    const res = await call('get', '/api/v1/trips/my', { user: USER });

    expect(res.body).toEqual({ data: [] });
  });
});

describe('PATCH /trips/my/:requestId/cancel', () => {
  const cancel = (user = USER) =>
    call('patch', '/api/v1/trips/my/r1/cancel', { user });

  it('без авторизации даёт 401', async () => {
    expect((await call('patch', '/api/v1/trips/my/r1/cancel')).status).toBe(401);
  });

  it('несуществующая заявка даёт 404', async () => {
    getTripRequestById.mockReturnValue(undefined);

    const res = await cancel();

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Заявка не найдена.');
  });

  it('чужая заявка даёт 404, а не 403', async () => {
    getTripRequestById.mockReturnValue(row({ userId: 'someone-else' }));

    const res = await cancel();

    expect(res.status).toBe(404);
    expect(setTripRequestStatus).not.toHaveBeenCalled();
  });

  it.each(['confirmed', 'rejected', 'cancelled'])(
    'заявку в статусе %s отменить нельзя',
    async (status) => {
      getTripRequestById.mockReturnValue(row({ status }));

      const res = await cancel();

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Отменить можно только новую заявку.');
      expect(setTripRequestStatus).not.toHaveBeenCalled();
    }
  );

  it('отменяет новую заявку', async () => {
    getTripRequestById.mockReturnValue(row());
    setTripRequestStatus.mockReturnValue(row({ status: 'cancelled' }));

    const res = await cancel();

    expect(res.status).toBe(200);
    expect(setTripRequestStatus).toHaveBeenCalledWith('r1', 'cancelled');
    expect(res.body.data.status).toBe('cancelled');
  });
});

describe('GET /trips/admin', () => {
  it('без авторизации даёт 401', async () => {
    expect((await call('get', '/api/v1/trips/admin')).status).toBe(401);
  });

  it('обычному пользователю даёт 403', async () => {
    const res = await call('get', '/api/v1/trips/admin', { user: USER });

    expect(res.status).toBe(403);
    expect(getAllTripRequests).not.toHaveBeenCalled();
  });

  it('администратору отдаёт все заявки', async () => {
    getAllTripRequests.mockReturnValue([row({ requestId: 'r1' }), row({ requestId: 'r2' })]);

    const res = await call('get', '/api/v1/trips/admin', { user: ADMIN });

    expect(res.status).toBe(200);
    expect(res.body.data.map((item) => item.requestId)).toEqual(['r1', 'r2']);
  });
});

describe('PATCH /trips/admin/:requestId/status', () => {
  const setStatus = (body, user = ADMIN) =>
    call('patch', '/api/v1/trips/admin/r1/status', { user, body });

  it('обычному пользователю даёт 403', async () => {
    expect((await setStatus({ status: 'confirmed' }, USER)).status).toBe(403);
  });

  it('несуществующая заявка даёт 404', async () => {
    getTripRequestById.mockReturnValue(undefined);

    const res = await setStatus({ status: 'confirmed' });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Заявка не найдена.');
  });

  it('отменённую пользователем заявку менять нельзя', async () => {
    getTripRequestById.mockReturnValue(row({ status: 'cancelled' }));

    const res = await setStatus({ status: 'confirmed' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Заявка отменена пользователем.');
  });

  it('проверка отмены идёт раньше проверки статуса', async () => {
    getTripRequestById.mockReturnValue(row({ status: 'cancelled' }));

    const res = await setStatus({ status: 'bogus' });

    expect(res.body.error.message).toBe('Заявка отменена пользователем.');
  });

  it.each(['cancelled', 'done', '', 123, null])('статус %j недопустим', async (status) => {
    getTripRequestById.mockReturnValue(row());

    const res = await setStatus({ status });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Недопустимый статус.');
    expect(setTripRequestStatus).not.toHaveBeenCalled();
  });

  it('запрос без тела даёт 400', async () => {
    getTripRequestById.mockReturnValue(row());

    const res = await setStatus(undefined);

    expect(res.status).toBe(400);
  });

  it.each(['new', 'confirmed', 'rejected'])('устанавливает статус %s', async (status) => {
    getTripRequestById.mockReturnValue(row());
    setTripRequestStatus.mockReturnValue(row({ status }));

    const res = await setStatus({ status });

    expect(res.status).toBe(200);
    expect(setTripRequestStatus).toHaveBeenCalledWith('r1', status);
    expect(res.body.data.status).toBe(status);
  });
});

describe('DELETE /trips/admin/:requestId', () => {
  const remove = (user = ADMIN) => call('delete', '/api/v1/trips/admin/r1', { user });

  it('без авторизации даёт 401', async () => {
    expect((await call('delete', '/api/v1/trips/admin/r1')).status).toBe(401);
  });

  it('обычному пользователю даёт 403', async () => {
    expect((await remove(USER)).status).toBe(403);
    expect(deleteTripRequest).not.toHaveBeenCalled();
  });

  it('несуществующая заявка даёт 404', async () => {
    getTripRequestById.mockReturnValue(undefined);

    const res = await remove();

    expect(res.status).toBe(404);
    expect(deleteTripRequest).not.toHaveBeenCalled();
  });

  it('администратор удаляет заявку', async () => {
    getTripRequestById.mockReturnValue(row());

    const res = await remove();

    expect(res.status).toBe(200);
    expect(deleteTripRequest).toHaveBeenCalledWith('r1');
    expect(res.body.data).toEqual({ requestId: 'r1', deleted: true });
  });
});