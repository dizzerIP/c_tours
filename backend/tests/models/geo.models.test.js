import { beforeEach, describe, expect, it } from 'vitest';

import db from '../../db.js';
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

const errorOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return null;
};

const addCountry = (id, name, iso, active = 1) =>
  db
    .prepare('INSERT INTO countries (country_id, name_ru, iso_code, is_active) VALUES (?, ?, ?, ?)')
    .run(id, name, iso, active);

const addCity = (id, countryId, name, active = 1, lat = null, lon = null) =>
  db
    .prepare(
      `INSERT INTO cities (city_id, country_id, name_ru, description, latitude, longitude, is_active)
       VALUES (?, ?, ?, 'Описание', ?, ?, ?)`
    )
    .run(id, countryId, name, lat, lon, active);

beforeEach(() => {
  db.exec('DELETE FROM cities');
  db.exec('DELETE FROM countries');

  addCountry('jp', 'Япония', 'JP');
  addCountry('at', 'Австрия', 'AT');
  addCountry('xx', 'Скрытая', 'XX', 0);

  addCity('c1', 'jp', 'Токио', 1, 35.68, 139.69);
  addCity('c2', 'at', 'Вена');
  addCity('c3', 'jp', 'Киото', 0);
  addCity('c4', 'xx', 'Город');
});

describe('models/cities: публичное чтение', () => {
  it('getCities: только активные, по названию, без координат', () => {
    expect(getCities()).toEqual([
      { cityId: 'c2', nameRu: 'Вена', description: 'Описание', countryId: 'at', countryName: 'Австрия' },
      { cityId: 'c1', nameRu: 'Токио', description: 'Описание', countryId: 'jp', countryName: 'Япония' }
    ]);
  });

  it('getCityById: возвращает город с координатами', () => {
    expect(getCityById('c1')).toEqual({
      cityId: 'c1',
      nameRu: 'Токио',
      description: 'Описание',
      latitude: 35.68,
      longitude: 139.69,
      countryId: 'jp',
      countryName: 'Япония'
    });
  });

  it.each(['c3', 'c4', 'nope'])('getCityById(%s): не найден', (id) => {
    expect(getCityById(id)).toBeUndefined();
  });

  it('getCountries: только активные страны по названию', () => {
    expect(getCityCountries()).toEqual([
      { countryId: 'at', nameRu: 'Австрия' },
      { countryId: 'jp', nameRu: 'Япония' }
    ]);
  });
});

describe('models/cities: админское чтение и запись', () => {
  it('getAdminCities: все города, включая скрытые', () => {
    const list = getAdminCities();

    expect(list.map((city) => city.nameRu)).toEqual(['Вена', 'Город', 'Киото', 'Токио']);
    expect(list.find((city) => city.cityId === 'c3').isActive).toBe(0);
  });

  it('getAdminCityById: скрытый город доступен', () => {
    expect(getAdminCityById('c3')).toMatchObject({ cityId: 'c3', isActive: 0 });
    expect(getAdminCityById('nope')).toBeUndefined();
  });

  it('createCity: создаёт активный город и возвращает его', () => {
    const city = createCity({
      countryId: 'jp',
      nameRu: 'Осака',
      description: 'Описание города',
      latitude: 34.69,
      longitude: 135.5
    });

    expect(city).toMatchObject({
      nameRu: 'Осака',
      description: 'Описание города',
      latitude: 34.69,
      longitude: 135.5,
      isActive: 1,
      countryName: 'Япония'
    });
    expect(city.cityId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('createCity: название уникально в пределах страны', () => {
    const data = { countryId: 'jp', nameRu: 'Токио', description: 'x', latitude: null, longitude: null };

    expect(errorOf(() => createCity(data)).code).toBe('SQLITE_CONSTRAINT_UNIQUE');
  });

  it('createCity: одинаковое название в разных странах допустимо', () => {
    expect(() =>
      createCity({ countryId: 'at', nameRu: 'Токио', description: 'x', latitude: null, longitude: null })
    ).not.toThrow();
  });

  it.each([
    ['широта 91', { latitude: 91 }],
    ['широта -91', { latitude: -91 }],
    ['долгота 181', { longitude: 181 }],
    ['долгота -181', { longitude: -181 }]
  ])('createCity: схема отклоняет %s', (_name, extra) => {
    const data = { countryId: 'jp', nameRu: 'Новый', description: 'x', latitude: null, longitude: null, ...extra };

    expect(errorOf(() => createCity(data)).code).toBe('SQLITE_CONSTRAINT_CHECK');
  });

  it('saveCity: обновляет поля и скрывает город', () => {
    const city = saveCity({
      cityId: 'c1',
      countryId: 'at',
      nameRu: 'Токио 2',
      description: 'Новое описание',
      latitude: 1,
      longitude: 2,
      isActive: 0
    });

    expect(city).toMatchObject({
      countryId: 'at',
      nameRu: 'Токио 2',
      description: 'Новое описание',
      latitude: 1,
      longitude: 2,
      isActive: 0
    });
    expect(getCityById('c1')).toBeUndefined();
  });

  it('saveCity: неизвестный город возвращает undefined', () => {
    expect(
      saveCity({ cityId: 'nope', countryId: 'jp', nameRu: 'X', description: 'x', latitude: null, longitude: null, isActive: 1 })
    ).toBeUndefined();
  });

  it.fails('BUG №26: createCity без описания должен создавать город', () => {
    expect(() =>
      createCity({ countryId: 'jp', nameRu: 'Нара', description: null, latitude: null, longitude: null })
    ).not.toThrow();
  });

  it.fails('BUG №26: saveCity без описания должен сохранять город', () => {
    expect(() =>
      saveCity({ cityId: 'c1', countryId: 'jp', nameRu: 'Токио', description: null, latitude: null, longitude: null, isActive: 1 })
    ).not.toThrow();
  });
});

describe('models/countries', () => {
  it('getCountries: только активные, по названию', () => {
    expect(getCountries()).toEqual([
      { countryId: 'at', nameRu: 'Австрия' },
      { countryId: 'jp', nameRu: 'Япония' }
    ]);
  });

  it('getAdminCountries: все страны с признаком активности', () => {
    expect(getAdminCountries()).toEqual([
      { countryId: 'at', nameRu: 'Австрия', isActive: 1 },
      { countryId: 'xx', nameRu: 'Скрытая', isActive: 0 },
      { countryId: 'jp', nameRu: 'Япония', isActive: 1 }
    ]);
  });

  it('getCountryById: находит и не находит', () => {
    expect(getCountryById('jp')).toEqual({ countryId: 'jp', nameRu: 'Япония', isActive: 1 });
    expect(getCountryById('nope')).toBeUndefined();
  });

  it('saveCountry: меняет название и активность', () => {
    expect(saveCountry({ countryId: 'jp', nameRu: 'Нихон', isActive: 0 })).toEqual({
      countryId: 'jp',
      nameRu: 'Нихон',
      isActive: 0
    });
    expect(getCountries().map((country) => country.countryId)).toEqual(['at']);
  });

  it('saveCountry: неизвестная страна возвращает undefined', () => {
    expect(saveCountry({ countryId: 'nope', nameRu: 'X', isActive: 1 })).toBeUndefined();
  });

  it.fails('BUG №25: createCountry должен создавать страну', () => {
    const country = createCountry({ nameRu: 'Новая страна' });

    expect(country).toMatchObject({ nameRu: 'Новая страна', isActive: 1 });
  });
});