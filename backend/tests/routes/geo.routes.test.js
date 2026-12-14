import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../middleware/authCheck.js', () => ({
  default: (req, res, next) => {
    const raw = req.get('x-test-user');

    if (!raw) {
      return res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Необходима авторизация.' } });
    }

    req.user = JSON.parse(decodeURIComponent(raw));

    return next();
  }
}));

vi.mock('../../models/cities.js', () => ({
  getCities: vi.fn(),
  getCityById: vi.fn(),
  getCountries: vi.fn(),
  getAdminCities: vi.fn(),
  getAdminCityById: vi.fn(),
  createCity: vi.fn(),
  saveCity: vi.fn()
}));

vi.mock('../../models/countries.js', () => ({
  getCountries: vi.fn(),
  getAdminCountries: vi.fn(),
  getCountryById: vi.fn(),
  createCountry: vi.fn(),
  saveCountry: vi.fn()
}));

import errorHandler from '../../middleware/errorHandler.js';
import {
  createCity,
  getAdminCities,
  getAdminCityById,
  getCities,
  getCityById,
  getCountries as getCityCountries,
  saveCity
} from '../../models/cities.js';
import {
  createCountry,
  getAdminCountries,
  getCountries,
  getCountryById,
  saveCountry
} from '../../models/countries.js';
import citiesRouter from '../../routes/cities.js';
import countriesRouter from '../../routes/countries.js';

const app = express();

app.use(express.json());
app.use('/api/v1/catalog/cities', citiesRouter);
app.use('/api/v1/catalog/countries', countriesRouter);
app.use(errorHandler);

const USER = { userId: 'u1', role: 'user' };
const ADMIN = { userId: 'a1', role: 'admin' };

function call(method, url, { user, body } = {}) {
  const req = request(app)[method](url);

  if (user) {
    req.set('x-test-user', encodeURIComponent(JSON.stringify(user)));
  }

  return body === undefined ? req : req.send(body);
}

const CITIES = '/api/v1/catalog/cities';
const COUNTRIES = '/api/v1/catalog/countries';

beforeEach(() => {
  vi.resetAllMocks();
  getAdminCityById.mockReturnValue({ cityId: 'c1' });
  createCity.mockImplementation((data) => ({ cityId: 'new', ...data }));
  saveCity.mockImplementation((data) => ({ ...data }));
  getCountryById.mockReturnValue({ countryId: 'jp', nameRu: 'Япония' });
  createCountry.mockImplementation(({ nameRu }) => ({ countryId: 'new', nameRu, isActive: 1 }));
  saveCountry.mockImplementation((data) => ({ ...data }));
});

describe('GET /catalog/cities (публичные)', () => {
  it('список без авторизации', async () => {
    getCities.mockReturnValue([{ cityId: 'c1' }]);

    const res = await call('get', CITIES);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [{ cityId: 'c1' }] });
  });

  it('город по идентификатору', async () => {
    getCityById.mockReturnValue({ cityId: 'c1', nameRu: 'Токио' });

    const res = await call('get', `${CITIES}/c1`);

    expect(res.body.data.nameRu).toBe('Токио');
    expect(getCityById).toHaveBeenCalledWith('c1');
  });

  it('неизвестный город даёт 404', async () => {
    getCityById.mockReturnValue(undefined);

    const res = await call('get', `${CITIES}/nope`);

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Город не найден.');
  });
});

describe('GET /catalog/cities/admin', () => {
  it('без авторизации 401, обычному пользователю 403', async () => {
    expect((await call('get', `${CITIES}/admin`)).status).toBe(401);
    expect((await call('get', `${CITIES}/admin`, { user: USER })).status).toBe(403);
  });

  it('администратор получает города и страны, а не карточку города', async () => {
    getAdminCities.mockReturnValue([{ cityId: 'c1' }]);
    getCityCountries.mockReturnValue([{ countryId: 'jp' }]);

    const res = await call('get', `${CITIES}/admin`, { user: ADMIN });

    expect(res.body.data).toEqual({ cities: [{ cityId: 'c1' }], countries: [{ countryId: 'jp' }] });
    expect(getCityById).not.toHaveBeenCalled();
  });
});

describe('POST /catalog/cities/admin', () => {
  const body = (extra = {}) => ({ nameRu: 'Осака', countryId: 'jp', description: 'Город', ...extra });
  const post = (payload, user = ADMIN) => call('post', `${CITIES}/admin`, { user, body: payload });

  it('без авторизации 401, обычному пользователю 403', async () => {
    expect((await post(body(), null)).status).toBe(401);
    expect((await post(body(), USER)).status).toBe(403);
    expect(createCity).not.toHaveBeenCalled();
  });

  it('создаёт город и возвращает 201', async () => {
    const res = await post(body({ latitude: '34.69', longitude: 135.5 }));

    expect(res.status).toBe(201);
    expect(createCity).toHaveBeenCalledWith({
      nameRu: 'Осака',
      description: 'Город',
      countryId: 'jp',
      latitude: 34.69,
      longitude: 135.5
    });
  });

  it('без описания и координат передаёт null', async () => {
    await post({ nameRu: 'Осака', countryId: 'jp' });

    expect(createCity).toHaveBeenCalledWith({
      nameRu: 'Осака',
      description: null,
      countryId: 'jp',
      latitude: null,
      longitude: null
    });
  });

  it('нормализует пробелы в названии и сохраняет переносы в описании', async () => {
    await post(body({ nameRu: '  Новый   Город ', description: ' Строка 1\n\nСтрока 2 ' }));

    const args = createCity.mock.calls[0][0];

    expect(args.nameRu).toBe('Новый Город');
    expect(args.description).toBe('Строка 1\n\nСтрока 2');
  });

  it.each([
    [{ nameRu: '' }, 'Введите название города.'],
    [{ nameRu: undefined }, 'Введите название города.'],
    [{ nameRu: '   ' }, 'Введите название города.'],
    [{ nameRu: 123 }, 'Введите название города.'],
    [{ nameRu: 'а'.repeat(121) }, 'Название города не должно превышать 120 символов.'],
    [{ description: 'а'.repeat(2001) }, 'Описание не должно превышать 2000 символов.'],
    [{ countryId: '' }, 'Выберите страну.'],
    [{ countryId: undefined }, 'Выберите страну.'],
    [{ latitude: 91 }, 'Широта должна быть от -90 до 90.'],
    [{ latitude: -91 }, 'Широта должна быть от -90 до 90.'],
    [{ longitude: 181 }, 'Долгота должна быть от -180 до 180.'],
    [{ longitude: '-181' }, 'Долгота должна быть от -180 до 180.']
  ])('%j -> 400 «%s»', async (extra, message) => {
    const res = await post(body(extra));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toBe(message);
    expect(createCity).not.toHaveBeenCalled();
  });

  it('границы координат допустимы', async () => {
    for (const [latitude, longitude] of [[-90, -180], [90, 180], [0, 0]]) {
      expect((await post(body({ latitude, longitude }))).status).toBe(201);
    }
  });

  it.each([null, '', undefined, 'abc'])('координата %j превращается в null', async (value) => {
    await post(body({ latitude: value, longitude: value }));

    const args = createCity.mock.calls[0][0];

    expect(args.latitude).toBeNull();
    expect(args.longitude).toBeNull();
  });

  it('порядок проверок: название, затем страна, затем широта', async () => {
    expect((await post({})).body.error.message).toBe('Введите название города.');
    expect((await post({ nameRu: 'X', latitude: 91 })).body.error.message).toBe('Выберите страну.');
  });

  it('повторяющийся город даёт 409', async () => {
    createCity.mockImplementation(() => {
      throw Object.assign(new Error('UNIQUE'), { code: 'SQLITE_CONSTRAINT_UNIQUE' });
    });

    expect((await post(body())).status).toBe(409);
  });
});

describe('PATCH /catalog/cities/admin/:id', () => {
  const patch = (payload, user = ADMIN) => call('patch', `${CITIES}/admin/c1`, { user, body: payload });
  const body = (extra = {}) => ({ nameRu: 'Токио', countryId: 'jp', ...extra });

  it('без прав 401 и 403', async () => {
    expect((await patch(body(), null)).status).toBe(401);
    expect((await patch(body(), USER)).status).toBe(403);
  });

  it('неизвестный город даёт 404 раньше проверки данных', async () => {
    getAdminCityById.mockReturnValue(undefined);

    const res = await patch({});

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Город не найден.');
  });

  it('невалидные данные дают 400', async () => {
    const res = await patch({ nameRu: '' });

    expect(res.status).toBe(400);
    expect(saveCity).not.toHaveBeenCalled();
  });

  it.each([
    [false, 0],
    [true, 1],
    [undefined, 1]
  ])('isActive %j -> %i', async (isActive, expected) => {
    const res = await patch(body({ isActive }));

    expect(res.status).toBe(200);
    expect(saveCity.mock.calls[0][0]).toMatchObject({ cityId: 'c1', nameRu: 'Токио', isActive: expected });
  });
});

describe('/catalog/countries', () => {
  const body = (nameRu) => ({ nameRu });

  it('публичный список без авторизации', async () => {
    getCountries.mockReturnValue([{ countryId: 'jp' }]);

    expect((await call('get', COUNTRIES)).body).toEqual({ data: [{ countryId: 'jp' }] });
  });

  it('админский список требует прав', async () => {
    getAdminCountries.mockReturnValue([{ countryId: 'jp', isActive: 0 }]);

    expect((await call('get', `${COUNTRIES}/admin`)).status).toBe(401);
    expect((await call('get', `${COUNTRIES}/admin`, { user: USER })).status).toBe(403);
    expect((await call('get', `${COUNTRIES}/admin`, { user: ADMIN })).body.data).toEqual([
      { countryId: 'jp', isActive: 0 }
    ]);
  });

  it('создание: 201 и нормализованное название', async () => {
    const res = await call('post', `${COUNTRIES}/admin`, { user: ADMIN, body: body('  Новая   страна ') });

    expect(res.status).toBe(201);
    expect(createCountry).toHaveBeenCalledWith({ nameRu: 'Новая страна' });
  });

  it.each([
    [undefined, 'Введите название страны.'],
    ['', 'Введите название страны.'],
    ['   ', 'Введите название страны.'],
    [123, 'Введите название страны.'],
    ['а'.repeat(101), 'Название не должно превышать 100 символов.']
  ])('создание с названием %j -> 400', async (nameRu, message) => {
    const res = await call('post', `${COUNTRIES}/admin`, { user: ADMIN, body: body(nameRu) });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe(message);
    expect(createCountry).not.toHaveBeenCalled();
  });

  it('создание без тела даёт 400', async () => {
    expect((await call('post', `${COUNTRIES}/admin`, { user: ADMIN })).status).toBe(400);
  });

  it('создание без прав: 401 и 403', async () => {
    expect((await call('post', `${COUNTRIES}/admin`, { body: body('X') })).status).toBe(401);
    expect((await call('post', `${COUNTRIES}/admin`, { user: USER, body: body('X') })).status).toBe(403);
  });

  it('изменение: 404 для неизвестной страны', async () => {
    getCountryById.mockReturnValue(undefined);

    const res = await call('patch', `${COUNTRIES}/admin/nope`, { user: ADMIN, body: body('X') });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Страна не найдена.');
  });

  it('изменение: название проверяется после поиска страны', async () => {
    const res = await call('patch', `${COUNTRIES}/admin/jp`, { user: ADMIN, body: body('') });

    expect(res.status).toBe(400);
    expect(saveCountry).not.toHaveBeenCalled();
  });

  it.each([
    [false, 0],
    [true, 1],
    [undefined, 1]
  ])('изменение: isActive %j -> %i', async (isActive, expected) => {
    const res = await call('patch', `${COUNTRIES}/admin/jp`, {
      user: ADMIN,
      body: { nameRu: 'Нихон', isActive }
    });

    expect(res.status).toBe(200);
    expect(saveCountry).toHaveBeenCalledWith({ countryId: 'jp', nameRu: 'Нихон', isActive: expected });
  });

  it('изменение без прав: 401 и 403', async () => {
    expect((await call('patch', `${COUNTRIES}/admin/jp`, { body: body('X') })).status).toBe(401);
    expect((await call('patch', `${COUNTRIES}/admin/jp`, { user: USER, body: body('X') })).status).toBe(403);
  });
});