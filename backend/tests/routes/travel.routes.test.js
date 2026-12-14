import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../models/travel.js', () => ({
  getEvents: vi.fn(),
  getActiveCities: vi.fn(),
  getHotels: vi.fn(),
  getCarriers: vi.fn(),
  getPackages: vi.fn()
}));

import errorHandler from '../../middleware/errorHandler.js';
import {
  getActiveCities,
  getCarriers,
  getEvents,
  getHotels,
  getPackages
} from '../../models/travel.js';
import router from '../../routes/travel.js';

const app = express();

app.use(express.json());
app.use('/api/v1/travel', router);
app.use(errorHandler);

const makePackage = (extra = {}) => ({
  packageId: 'p1',
  title: 'Тур',
  price: 1000,
  discountPercent: 0,
  includes: '',
  ...extra
});

const makeEvent = (eventId, cityId) => ({ eventId, cityId, title: eventId });

beforeEach(() => {
  vi.resetAllMocks();

  getEvents.mockReturnValue([]);
  getActiveCities.mockReturnValue([]);
  getHotels.mockReturnValue([]);
  getCarriers.mockReturnValue([]);
  getPackages.mockReturnValue([]);
});

describe('GET /travel/events', () => {
  it('возвращает события как есть', async () => {
    const events = [makeEvent('e1', 'c1'), makeEvent('e2', 'c2')];

    getEvents.mockReturnValue(events);

    const res = await request(app).get('/api/v1/travel/events');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: events });
  });

  it('при отсутствии событий возвращает пустой список', async () => {
    const res = await request(app).get('/api/v1/travel/events');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [] });
  });
});

describe('GET /travel/packages', () => {
  it('при отсутствии туров возвращает пустой список', async () => {
    const res = await request(app).get('/api/v1/travel/packages');

    expect(res.body).toEqual({ data: [] });
  });

  it.each([
    [1000, 15, 850],
    [1000, 0, 1000],
    [1000, 100, 0],
    [999, 10, 899.1],
    [100, 33, 67],
    [1234.56, 7, 1148.14]
  ])('цена %f со скидкой %i%% = %f', async (price, discountPercent, expected) => {
    getPackages.mockReturnValue([makePackage({ price, discountPercent })]);

    const res = await request(app).get('/api/v1/travel/packages');

    expect(res.body.data[0].discountedPrice).toBe(expected);
  });

  it.each([
    ['строка с переносами', 'Перелёт\nОтель\nЗавтраки', ['Перелёт', 'Отель', 'Завтраки']],
    ['пустые строки отбрасываются', 'а\n\nб\n', ['а', 'б']],
    ['одна строка', 'Только отель', ['Только отель']],
    ['пустая строка', '', []],
    ['null', null, []],
    ['undefined', undefined, []]
  ])('includes: %s', async (_name, includes, expected) => {
    getPackages.mockReturnValue([makePackage({ includes })]);

    const res = await request(app).get('/api/v1/travel/packages');

    expect(res.body.data[0].includes).toEqual(expected);
  });

  it('сохраняет остальные поля тура', async () => {
    getPackages.mockReturnValue([
      makePackage({ title: 'Золотое кольцо', countryName: 'Россия', days: 5 })
    ]);

    const res = await request(app).get('/api/v1/travel/packages');

    expect(res.body.data[0]).toMatchObject({
      packageId: 'p1',
      title: 'Золотое кольцо',
      countryName: 'Россия',
      days: 5
    });
  });

  it('обрабатывает несколько туров', async () => {
    getPackages.mockReturnValue([
      makePackage({ packageId: 'a', price: 200, discountPercent: 50 }),
      makePackage({ packageId: 'b', price: 300, discountPercent: 0 })
    ]);

    const res = await request(app).get('/api/v1/travel/packages');

    expect(res.body.data.map((item) => item.discountedPrice)).toEqual([100, 300]);
  });
});

describe('GET /travel/destinations', () => {
  const cities = [
    { cityId: 'c1', nameRu: 'Токио', countryId: 'jp', countryName: 'Япония' },
    { cityId: 'c2', nameRu: 'Киото', countryId: 'jp', countryName: 'Япония' },
    { cityId: 'c3', nameRu: 'Париж', countryId: 'fr', countryName: 'Франция' },
    { cityId: 'c4', nameRu: 'Осака', countryId: 'jp', countryName: 'Япония' },
    { cityId: 'c5', nameRu: 'Сеул', countryId: 'kr', countryName: 'Корея' }
  ];

  const hotels = [
    { hotelId: 'h1', cityId: 'c1' },
    { hotelId: 'h3', cityId: 'c3' },
    { hotelId: 'h4', cityId: 'c4' },
    { hotelId: 'h5', cityId: 'c5' }
  ];

  const carriers = [
    { carrierId: 'k1', countryId: 'jp' },
    { carrierId: 'k5', countryId: 'kr' }
  ];

  const events = [
    makeEvent('e1', 'c1'),
    makeEvent('e2', 'c1'),
    makeEvent('e3', 'c4'),
    makeEvent('e4', 'c3')
  ];

  beforeEach(() => {
    getActiveCities.mockReturnValue(cities);
    getHotels.mockReturnValue(hotels);
    getCarriers.mockReturnValue(carriers);
    getEvents.mockReturnValue(events);
  });

  it('группирует города по странам и добавляет события', async () => {
    const res = await request(app).get('/api/v1/travel/destinations');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      {
        countryId: 'jp',
        nameRu: 'Япония',
        cities: [
          { cityId: 'c1', nameRu: 'Токио', events: [events[0], events[1]] },
          { cityId: 'c4', nameRu: 'Осака', events: [events[2]] }
        ]
      },
      {
        countryId: 'kr',
        nameRu: 'Корея',
        cities: [{ cityId: 'c5', nameRu: 'Сеул', events: [] }]
      }
    ]);
  });

  it('пропускает города без отелей', async () => {
    const res = await request(app).get('/api/v1/travel/destinations');
    const ids = res.body.data.flatMap((country) =>
      country.cities.map((city) => city.cityId)
    );

    expect(ids).not.toContain('c2');
  });

  it('пропускает страны без перевозчиков', async () => {
    const res = await request(app).get('/api/v1/travel/destinations');

    expect(res.body.data.map((country) => country.countryId)).not.toContain('fr');
  });

  it('страна без подходящих городов не попадает в список', async () => {
    getHotels.mockReturnValue([]);

    const res = await request(app).get('/api/v1/travel/destinations');

    expect(res.body).toEqual({ data: [] });
  });

  it('без городов возвращает пустой список', async () => {
    getActiveCities.mockReturnValue([]);

    const res = await request(app).get('/api/v1/travel/destinations');

    expect(res.body).toEqual({ data: [] });
  });
});

describe('POST /travel/quote', () => {
  beforeEach(() => {
    getActiveCities.mockReturnValue([
      { cityId: 'c1', nameRu: 'Токио', countryId: 'jp', countryName: 'Япония' }
    ]);
    getHotels.mockReturnValue([
      { hotelId: 'h2', cityId: 'c1', stars: 4, pricePerNight: 8000 }
    ]);
    getCarriers.mockReturnValue([
      { carrierId: 'k2', countryId: 'jp', tier: 'standard', price: 30000 }
    ]);
  });

  const body = (extra = {}) => ({
    countryId: 'jp',
    travelers: 2,
    tier: 'standard',
    items: [{ cityId: 'c1', nights: 3 }],
    ...extra
  });

  it('считает стоимость и оборачивает результат в data', async () => {
    const res = await request(app).post('/api/v1/travel/quote').send(body());

    expect(res.status).toBe(200);
    expect(res.body.data.current.totals).toEqual({
      transport: 60000,
      hotels: 24000,
      events: 0,
      total: 84000,
      perPerson: 42000
    });
    expect(res.body.data.variants).toHaveLength(3);
  });

  it('ошибка расчёта даёт 400 BAD_REQUEST с сообщением', async () => {
    const res = await request(app)
      .post('/api/v1/travel/quote')
      .send(body({ travelers: 0 }));

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'BAD_REQUEST',
      message: 'Количество путешественников — от 1 до 10.'
    });
  });

  it('пустой объект даёт 400', async () => {
    const res = await request(app).post('/api/v1/travel/quote').send({});

    expect(res.status).toBe(400);
  });

  it('запрос без тела даёт 400, а не 500', async () => {
    const res = await request(app).post('/api/v1/travel/quote');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('битый JSON даёт 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/v1/travel/quote')
      .set('Content-Type', 'application/json')
      .send('{"countryId":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('GET на /quote не обслуживается', async () => {
    const res = await request(app).get('/api/v1/travel/quote');

    expect(res.status).toBe(404);
  });
});