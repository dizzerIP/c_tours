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

vi.mock('../../models/reviews.js', () => ({
  addReview: vi.fn(),
  getReviewById: vi.fn(),
  getReviewStats: vi.fn(),
  hasUserReview: vi.fn(),
  listPhotos: vi.fn(),
  listReviews: vi.fn(),
  removeReview: vi.fn()
}));

vi.mock('../../models/tripRequests.js', () => ({
  createTripRequest: vi.fn()
}));

vi.mock('../../services/adminTravel.js', () => ({
  ENTITIES: {
    packages: { key: 'packages' },
    hotels: { key: 'hotels' },
    carriers: { key: 'carriers' },
    events: { key: 'events' }
  },
  getRow: vi.fn()
}));

import errorHandler from '../../middleware/errorHandler.js';
import {
  addReview,
  getReviewById,
  getReviewStats,
  hasUserReview,
  listPhotos,
  listReviews,
  removeReview
} from '../../models/reviews.js';
import { createTripRequest } from '../../models/tripRequests.js';
import router from '../../routes/catalog.js';
import { ENTITIES, getRow } from '../../services/adminTravel.js';

const app = express();

app.set('trust proxy', 'loopback');
app.use(express.json());
app.use('/api/v1/catalog', router);
app.use(errorHandler);

const USER = { userId: 'u1', fullName: 'Иван Петров', role: 'user' };
const ADMIN = { userId: 'a1', fullName: 'Админ Админов', role: 'admin' };

const pkg = {
  id: 'p1',
  title: 'Золотое кольцо',
  price: 50000,
  discountPercent: 10,
  days: 5,
  season: 'summer',
  transport: 'Автобус',
  countryId: 'ru',
  countryName: 'Россия',
  imageUrl: 'img.jpg',
  isActive: true
};

const rows = {
  'packages:p1': pkg,
  'packages:p-short': { ...pkg, id: 'p-short', days: 1, transport: '' },
  'packages:p-odd': { ...pkg, id: 'p-odd', price: 999, discountPercent: 15 },
  'packages:p-off': { ...pkg, id: 'p-off', isActive: false },
  'hotels:h1': { id: 'h1', name: 'Отель', imageUrl: '', isActive: true },
  'carriers:k1': { id: 'k1', name: 'Авиа', imageUrl: 'k.jpg', isActive: true },
  'events:e1': { id: 'e1', title: 'Фестиваль', imageUrl: 'e.jpg', isActive: true },
  'hotels:off': { id: 'off', isActive: false }
};

const stats = { average: 4.5, count: 2 };
const reviewList = [{ reviewId: 'r1', rating: 5 }];
const GOOD_TEXT = 'Отличная поездка, всё понравилось.';

let ipCounter = 0;

const nextIp = () => {
  ipCounter += 1;

  return `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
};

function call(method, url, { user, body, ip = nextIp() } = {}) {
  const req = request(app)[method](url).set('X-Forwarded-For', ip);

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

  getRow.mockImplementation((entity, id) => rows[`${entity.key}:${id}`]);
  getReviewStats.mockReturnValue(stats);
  listReviews.mockReturnValue(reviewList);
  listPhotos.mockReturnValue([]);
  hasUserReview.mockReturnValue(false);
  createTripRequest.mockReturnValue({ requestId: 'r1' });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('GET /catalog/details/:type/:id', () => {
  it('возвращает карточку, фото, статистику и отзывы', async () => {
    listPhotos.mockReturnValue(['a.jpg', 'b.jpg']);

    const res = await call('get', '/api/v1/catalog/details/package/p1');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      type: 'package',
      item: pkg,
      photos: ['img.jpg', 'a.jpg', 'b.jpg'],
      stats,
      reviews: reviewList
    });
  });

  it('не добавляет в фото пустую обложку', async () => {
    listPhotos.mockReturnValue(['a.jpg']);

    const res = await call('get', '/api/v1/catalog/details/hotel/h1');

    expect(res.body.data.photos).toEqual(['a.jpg']);
  });

  it.each([
    ['package', 'packages', 'p1'],
    ['hotel', 'hotels', 'h1'],
    ['carrier', 'carriers', 'k1'],
    ['event', 'events', 'e1']
  ])('тип %s ищется в сущности %s', async (type, entityKey, id) => {
    const res = await call('get', `/api/v1/catalog/details/${type}/${id}`);

    expect(res.status).toBe(200);
    expect(getRow).toHaveBeenCalledWith(ENTITIES[entityKey], id);
    expect(getReviewStats).toHaveBeenCalledWith(type, id);
    expect(listReviews).toHaveBeenCalledWith(type, id);
  });

  it.each(['country', 'constructor', '__proto__', 'toString', 'PACKAGE'])(
    'неизвестный тип %s даёт 404 «Раздел не найден.»',
    async (type) => {
      const res = await call('get', `/api/v1/catalog/details/${type}/p1`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Раздел не найден.');
    }
  );

  it.each(['missing', 'off'])('объект %s не найден или неактивен', async (id) => {
    const res = await call('get', `/api/v1/catalog/details/hotel/${id}`);

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Не найдено.');
  });
});

describe('POST /catalog/reviews', () => {
  const body = (extra = {}) => ({
    type: 'package',
    id: 'p1',
    rating: 5,
    text: GOOD_TEXT,
    ...extra
  });

  it('без авторизации даёт 401', async () => {
    const res = await call('post', '/api/v1/catalog/reviews', { body: body() });

    expect(res.status).toBe(401);
    expect(addReview).not.toHaveBeenCalled();
  });

  it('создаёт отзыв и возвращает 201 со статистикой', async () => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ text: `   ${GOOD_TEXT}   ` })
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ stats, reviews: reviewList });
    expect(addReview).toHaveBeenCalledWith({
      type: 'package',
      id: 'p1',
      userId: 'u1',
      authorName: 'Иван',
      rating: 5,
      body: GOOD_TEXT
    });
  });

  it('приводит userId к строке', async () => {
    await call('post', '/api/v1/catalog/reviews', {
      user: { ...USER, userId: 7 },
      body: body()
    });

    expect(hasUserReview).toHaveBeenCalledWith('7', 'package', 'p1');
    expect(addReview.mock.calls[0][0].userId).toBe('7');
  });

  it.each([
    ['Анна Мария Петрова', 'Анна'],
    ['  Пётр  ', 'Пётр'],
    ['   ', 'Гость'],
    ['', 'Гость'],
    [undefined, 'Гость'],
    [123, 'Гость'],
    ['А'.repeat(50), 'А'.repeat(40)]
  ])('имя автора из %j -> %j', async (fullName, expected) => {
    await call('post', '/api/v1/catalog/reviews', {
      user: { userId: 'u1', fullName },
      body: body()
    });

    expect(addReview.mock.calls[0][0].authorName).toBe(expected);
  });

  it.each([
    [{ type: 'country' }, 'Раздел не найден.'],
    [{ type: undefined }, 'Раздел не найден.'],
    [{ id: 'missing' }, 'Не найдено.'],
    [{ id: 123 }, 'Не найдено.'],
    [{ id: undefined }, 'Не найдено.'],
    [{ id: 'off', type: 'hotel' }, 'Не найдено.']
  ])('цель %j даёт 404', async (extra, message) => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body(extra)
    });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe(message);
    expect(addReview).not.toHaveBeenCalled();
  });

  it.each([0, 6, 1.5, -1, 'x', null, undefined])(
    'оценка %j отклоняется',
    async (rating) => {
      const res = await call('post', '/api/v1/catalog/reviews', {
        user: USER,
        body: body({ rating })
      });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Оценка должна быть от 1 до 5.');
    }
  );

  it.each([1, 3, 5, '4'])('оценка %j принимается', async (rating) => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ rating })
    });

    expect(res.status).toBe(201);
  });

  it.each([
    ['короткий', 'а'.repeat(9)],
    ['только пробелы', ' '.repeat(20)],
    ['длинный', 'а'.repeat(1001)],
    ['не строка', 12345678901],
    ['пустой', undefined]
  ])('текст «%s» отклоняется', async (_name, text) => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ text })
    });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe(
      'Отзыв должен содержать от 10 до 1000 символов.'
    );
  });

  it.each([10, 1000])('текст длиной %i принимается', async (length) => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ text: 'а'.repeat(length) })
    });

    expect(res.status).toBe(201);
  });

  it.each([
    ['теги', '<script>alert(1)</script>'],
    ['угловая скобка', 'Очень хорошо > всё остальное'],
    ['нулевой символ', 'Хороший тур\u0000 очень'],
    ['управляющий символ', 'Хороший тур\u0007 очень']
  ])('недопустимые символы (%s) отклоняются', async (_name, text) => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ text })
    });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Отзыв содержит недопустимые символы.');
  });

  it('перенос строки и табуляция допустимы', async () => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ text: 'Первая строка\n\tВторая строка' })
    });

    expect(res.status).toBe(201);
  });

  it('повторный отзыв пользователя отклоняется', async () => {
    hasUserReview.mockReturnValue(true);

    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body()
    });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Вы уже оставили отзыв на этот вариант.');
    expect(addReview).not.toHaveBeenCalled();
  });

  it('оценка проверяется раньше текста', async () => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      body: body({ rating: 9, text: 'x' })
    });

    expect(res.body.error.message).toBe('Оценка должна быть от 1 до 5.');
  });

  it('после 20 запросов с одного адреса отвечает 429', async () => {
    const ip = '10.99.0.1';
    const send = () =>
      call('post', '/api/v1/catalog/reviews', {
        user: USER,
        ip,
        body: body({ rating: 0 })
      });

    for (let i = 0; i < 20; i += 1) {
      expect((await send()).status).toBe(400);
    }

    const blocked = await send();

    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toEqual({
      code: 'TOO_MANY_REQUESTS',
      message: 'Слишком много запросов. Повторите позднее.'
    });
    expect(blocked.headers['x-ratelimit-limit']).toBeUndefined();
  });

  it('лимит ведётся отдельно для каждого адреса', async () => {
    const res = await call('post', '/api/v1/catalog/reviews', {
      user: USER,
      ip: '10.99.0.2',
      body: body()
    });

    expect(res.status).toBe(201);
  });
});

describe('DELETE /catalog/reviews/:reviewId', () => {
  it('без авторизации даёт 401', async () => {
    const res = await call('delete', '/api/v1/catalog/reviews/r1');

    expect(res.status).toBe(401);
  });

  it('обычному пользователю даёт 403', async () => {
    const res = await call('delete', '/api/v1/catalog/reviews/r1', {
      user: USER
    });

    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('Доступ разрешён только администратору.');
    expect(removeReview).not.toHaveBeenCalled();
  });

  it('несуществующий отзыв даёт 404', async () => {
    getReviewById.mockReturnValue(undefined);

    const res = await call('delete', '/api/v1/catalog/reviews/nope', {
      user: ADMIN
    });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Отзыв не найден.');
    expect(removeReview).not.toHaveBeenCalled();
  });

  it('администратор удаляет отзыв', async () => {
    getReviewById.mockReturnValue({ reviewId: 'r1' });

    const res = await call('delete', '/api/v1/catalog/reviews/r1', {
      user: ADMIN
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ reviewId: 'r1', deleted: true });
    expect(getReviewById).toHaveBeenCalledWith('r1');
    expect(removeReview).toHaveBeenCalledWith('r1');
  });
});

describe('POST /catalog/packages/:packageId/request', () => {
  const contact = {
    name: 'Иван Петров',
    phone: '+79991234567',
    comment: 'Позвоните вечером'
  };

  const body = (extra = {}) => ({
    startDate: '2027-01-15',
    travelers: 2,
    contact,
    ...extra
  });

  const send = (payload, packageId = 'p1', user = USER) =>
    call('post', `/api/v1/catalog/packages/${packageId}/request`, {
      user,
      body: payload
    });

  it('без авторизации даёт 401', async () => {
    const res = await call('post', '/api/v1/catalog/packages/p1/request', {
      body: body()
    });

    expect(res.status).toBe(401);
  });

  it.each(['missing', 'p-off'])('тур %s не найден', async (packageId) => {
    const res = await send(body(), packageId);

    expect(res.status).toBe(404);
    expect(createTripRequest).not.toHaveBeenCalled();
  });

  it('создаёт заявку и считает сумму', async () => {
    const res = await send(body());

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ requestId: 'r1', total: 90000 });
    expect(createTripRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        countryId: 'ru',
        tier: 'standard',
        travelers: 2,
        startDate: '2027-01-15',
        endDate: '2027-01-19',
        total: 90000,
        perPerson: 45000,
        contactName: 'Иван Петров',
        contactPhone: '+79991234567',
        comment: 'Позвоните вечером'
      })
    );
  });

  it('сохраняет снимок тура в JSON', async () => {
    await send(body());

    const snapshot = JSON.parse(createTripRequest.mock.calls[0][0].snapshot);

    expect(snapshot).toEqual({
      countryName: 'Россия',
      nights: 4,
      season: 'summer',
      package: { packageId: 'p1', title: 'Золотое кольцо', discountPercent: 10 },
      current: {
        tier: 'standard',
        label: 'Готовый тур «Золотое кольцо»',
        carrier: { name: 'Автобус' },
        stays: [],
        events: [],
        totals: { total: 90000, perPerson: 45000 }
      }
    });
  });

  it('однодневный тур без транспорта', async () => {
    await send(body(), 'p-short');

    const args = createTripRequest.mock.calls[0][0];
    const snapshot = JSON.parse(args.snapshot);

    expect(args.endDate).toBe('2027-01-15');
    expect(snapshot.nights).toBe(0);
    expect(snapshot.current.carrier.name).toBe('Транспорт по программе');
  });

  it('цена на человека округляется до рубля', async () => {
    const res = await send(body({ travelers: 3 }), 'p-odd');

    expect(createTripRequest.mock.calls[0][0].perPerson).toBe(849);
    expect(res.body.data.total).toBe(2547);
  });

  it('пустой или нестроковый комментарий становится пустой строкой', async () => {
    await send(body({ contact: { ...contact, comment: 123 } }));

    expect(createTripRequest.mock.calls[0][0].comment).toBe('');
  });

  it('нормализует пробелы в имени и телефоне', async () => {
    await send(
      body({ contact: { ...contact, name: '  Иван   Петров ', phone: ' +79991234567 ' } })
    );

    const args = createTripRequest.mock.calls[0][0];

    expect(args.contactName).toBe('Иван Петров');
    expect(args.contactPhone).toBe('+79991234567');
  });

  describe('проверка даты', () => {
    it.each([undefined, null, '', 'завтра', '2027-02-30', 20270115])(
      'дата %j отклоняется',
      async (startDate) => {
        const res = await send(body({ startDate }));

        expect(res.status).toBe(400);
        expect(res.body.error.message).toBe('Выберите дату начала поездки.');
      }
    );

    it('дата в прошлом отклоняется', async () => {
      const res = await send(body({ startDate: '2026-12-07' }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Дата поездки не может быть в прошлом.');
    });

    it('сегодняшняя дата допустима', async () => {
      const res = await send(body({ startDate: '2026-12-08' }));

      expect(res.status).toBe(201);
    });

    it('запрос без тела даёт 400 про дату', async () => {
      const res = await send(undefined);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Выберите дату начала поездки.');
    });

    it.fails('BUG №19: слишком далёкая дата должна отклоняться', async () => {
      const res = await send(body({ startDate: '2999-01-01' }));

      expect(res.status).toBe(400);
    });
  });

  describe('число путешественников', () => {
    it.each([0, 21, 1.5, 'abc', undefined, null, -3])(
      'значение %j отклоняется',
      async (travelers) => {
        const res = await send(body({ travelers }));

        expect(res.status).toBe(400);
        expect(res.body.error.message).toBe(
          'Количество путешественников: от 1 до 20.'
        );
      }
    );

    it.each([1, 20, '5'])('значение %j принимается', async (travelers) => {
      const res = await send(body({ travelers }));

      expect(res.status).toBe(201);
    });
  });

  describe('контактные данные', () => {
    const nameError = 'Укажите имя: только буквы, пробелы, дефис и апостроф.';
    const phoneError = 'Укажите номер телефона в формате +79991234567.';
    const commentError = 'Проверьте комментарий (до 500 символов).';

    it.each([
      ['контакт отсутствует', undefined],
      ['контакт null', null],
      ['контакт строкой', 'Иван'],
      ['контакт массивом', []]
    ])('%s -> ошибка имени', async (_name, value) => {
      const res = await send(body({ contact: value }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(nameError);
    });

    it.each([
      ['А'],
      [''],
      ['а'.repeat(101)],
      ['123'],
      ['Иван<script>'],
      ['-Иван'],
      ['Ivan_1'],
      [42]
    ])('имя %j отклоняется', async (name) => {
      const res = await send(body({ contact: { ...contact, name } }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(nameError);
    });

    it.each([
      ["О'Брайен"],
      ['Анна-Мария'],
      ['Д’Артаньян'],
      ['Иван П.'],
      ['Ян']
    ])('имя %j принимается', async (name) => {
      const res = await send(body({ contact: { ...contact, name } }));

      expect(res.status).toBe(201);
    });

    it.each([
      '89991234567',
      '+7999123456',
      '+7 999 123 45 67',
      '+79991234567a',
      '',
      undefined,
      12345
    ])('телефон %j отклоняется', async (phone) => {
      const res = await send(body({ contact: { ...contact, phone } }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(phoneError);
    });

    it.each([
      ['слишком длинный', 'а'.repeat(501)],
      ['теги', 'Привет <b>всем</b>'],
      ['управляющий символ', 'Привет\u0000']
    ])('комментарий (%s) отклоняется', async (_name, comment) => {
      const res = await send(body({ contact: { ...contact, comment } }));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(commentError);
    });

    it('комментарий в 500 символов и с переносами принимается', async () => {
      const res = await send(
        body({ contact: { ...contact, comment: `${'а'.repeat(498)}\n\n` } })
      );

      expect(res.status).toBe(201);
    });

    it('без комментария заявка создаётся', async () => {
      const res = await send(
        body({ contact: { name: contact.name, phone: contact.phone } })
      );

      expect(res.status).toBe(201);
      expect(createTripRequest.mock.calls[0][0].comment).toBe('');
    });

    it('при нескольких ошибках сначала сообщает про дату', async () => {
      const res = await send({ travelers: 0, contact: {} });

      expect(res.body.error.message).toBe('Выберите дату начала поездки.');
      expect(createTripRequest).not.toHaveBeenCalled();
    });
  });
});