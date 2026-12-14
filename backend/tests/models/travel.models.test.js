import { beforeEach, describe, expect, it } from 'vitest';

import db from '../../db.js';
import {
  getActiveCities,
  getCarriers,
  getEvents,
  getHotels,
  getPackages
} from '../../models/travel.js';

const day = (offset) =>
  new Date(Date.now() + offset * 86400000).toLocaleDateString('sv-SE');

const run = (sql, ...params) => db.prepare(sql).run(...params);

const addCountry = (id, name, iso, active = 1) =>
  run(
    'INSERT INTO countries (country_id, name_ru, iso_code, is_active) VALUES (?, ?, ?, ?)',
    id, name, iso, active
  );

const addCity = (id, countryId, name, active = 1) =>
  run(
    'INSERT INTO cities (city_id, country_id, name_ru, is_active) VALUES (?, ?, ?, ?)',
    id, countryId, name, active
  );

function addEvent(id, cityId, extra = {}) {
  const e = {
    title: id,
    starts: day(1),
    ends: day(2),
    price: 100,
    permanent: 0,
    active: 1,
    ...extra
  };

  run(
    `INSERT INTO events (event_id, city_id, title, description, category, image_url,
       starts_at, ends_at, price, is_permanent, is_active)
     VALUES (?, ?, ?, 'Описание', 'Еда', 'img.jpg', ?, ?, ?, ?, ?)`,
    id, cityId, e.title, e.starts, e.ends, e.price, e.permanent, e.active
  );
}

const addHotel = (id, cityId, stars, price, active = 1) =>
  run(
    `INSERT INTO hotels (hotel_id, city_id, name, stars, price_per_night, image_url, is_active)
     VALUES (?, ?, ?, ?, ?, 'h.jpg', ?)`,
    id, cityId, `Отель ${id}`, stars, price, active
  );

const addCarrier = (id, countryId, tier, price, active = 1) =>
  run(
    `INSERT INTO carriers (carrier_id, country_id, name, tier, price, description, is_active)
     VALUES (?, ?, ?, ?, ?, 'Описание', ?)`,
    id, countryId, `Перевозчик ${id}`, tier, price, active
  );

const addPackage = (id, countryId, title, discount, active = 1) =>
  run(
    `INSERT INTO packages (package_id, country_id, title, description, days, price,
       discount_percent, season, includes, transport, image_url, is_active)
     VALUES (?, ?, ?, 'Описание', 7, 85000, ?, 'Зима', 'Отель\nЗавтрак', 'Перелёт', 'p.jpg', ?)`,
    id, countryId, title, discount, active
  );

beforeEach(() => {
  for (const table of ['events', 'hotels', 'packages', 'carriers', 'cities', 'countries']) {
    db.exec(`DELETE FROM ${table}`);
  }

  addCountry('jp', 'Япония', 'JP');
  addCity('c1', 'jp', 'Токио');
});

describe('getEvents', () => {
  it('возвращает событие со всеми полями и названиями города и страны', () => {
    addEvent('e1', 'c1', { title: 'Фестиваль', price: 2500 });

    expect(getEvents()).toEqual([
      {
        eventId: 'e1',
        title: 'Фестиваль',
        description: 'Описание',
        category: 'Еда',
        imageUrl: 'img.jpg',
        startsAt: day(1),
        endsAt: day(2),
        isPermanent: 0,
        price: 2500,
        cityId: 'c1',
        cityName: 'Токио',
        countryId: 'jp',
        countryName: 'Япония'
      }
    ]);
  });

  it('без событий возвращает пустой список', () => {
    expect(getEvents()).toEqual([]);
  });

  it('скрывает неактивные события', () => {
    addEvent('e1', 'c1', { active: 0 });

    expect(getEvents()).toEqual([]);
  });

  it('скрывает события неактивного города', () => {
    addCity('c2', 'jp', 'Киото', 0);
    addEvent('e1', 'c2');

    expect(getEvents()).toEqual([]);
  });

  it('скрывает события неактивной страны', () => {
    addCountry('xx', 'Страна', 'XX', 0);
    addCity('c3', 'xx', 'Город');
    addEvent('e1', 'c3');

    expect(getEvents()).toEqual([]);
  });

  it('показывает событие, которое заканчивается сегодня', () => {
    addEvent('e1', 'c1', { starts: day(-3), ends: day(0) });

    expect(getEvents().map((event) => event.eventId)).toEqual(['e1']);
  });

  it('скрывает событие, закончившееся вчера', () => {
    addEvent('e1', 'c1', { starts: day(-3), ends: day(-1) });

    expect(getEvents()).toEqual([]);
  });

  it('сортирует: сначала обычные по дате и названию, постоянные в конце', () => {
    addEvent('perm', 'c1', { title: 'Постоянная', starts: day(1), permanent: 1 });
    addEvent('far', 'c1', { title: 'Б', starts: day(5) });
    addEvent('b', 'c1', { title: 'В', starts: day(2) });
    addEvent('a', 'c1', { title: 'А', starts: day(2) });

    expect(getEvents().map((event) => event.eventId)).toEqual(['a', 'b', 'far', 'perm']);
  });
});

describe('getActiveCities', () => {
  it('возвращает пустой список без городов', () => {
    db.exec('DELETE FROM cities');

    expect(getActiveCities()).toEqual([]);
  });

  it('возвращает поля города и страны', () => {
    expect(getActiveCities()).toEqual([
      { cityId: 'c1', nameRu: 'Токио', countryId: 'jp', countryName: 'Япония' }
    ]);
  });

  it('сортирует по стране, затем по городу', () => {
    addCountry('at', 'Австрия', 'AT');
    addCity('c2', 'at', 'Грац');
    addCity('c3', 'at', 'Вена');
    addCity('c4', 'jp', 'Киото');

    expect(getActiveCities().map((city) => city.nameRu)).toEqual([
      'Вена',
      'Грац',
      'Киото',
      'Токио'
    ]);
  });

  it('скрывает неактивные города и города неактивных стран', () => {
    addCity('c2', 'jp', 'Киото', 0);
    addCountry('xx', 'Страна', 'XX', 0);
    addCity('c3', 'xx', 'Город');

    expect(getActiveCities().map((city) => city.cityId)).toEqual(['c1']);
  });
});

describe('getHotels', () => {
  it('без отелей возвращает пустой список', () => {
    expect(getHotels()).toEqual([]);
  });

  it('возвращает поля отеля', () => {
    addHotel('h1', 'c1', 4, 8000);

    expect(getHotels()).toEqual([
      {
        hotelId: 'h1',
        cityId: 'c1',
        name: 'Отель h1',
        stars: 4,
        pricePerNight: 8000,
        imageUrl: 'h.jpg'
      }
    ]);
  });

  it('сортирует по звёздам, затем по цене', () => {
    addHotel('a', 'c1', 3, 5000);
    addHotel('b', 'c1', 3, 4000);
    addHotel('c', 'c1', 5, 1000);
    addHotel('d', 'c1', 4, 9000);

    expect(getHotels().map((hotel) => hotel.hotelId)).toEqual(['b', 'a', 'd', 'c']);
  });

  it('скрывает неактивные отели', () => {
    addHotel('a', 'c1', 3, 5000, 0);

    expect(getHotels()).toEqual([]);
  });

  it.each([0, 6])('схема отклоняет %i звёзд', (stars) => {
    expect(() => addHotel('x', 'c1', stars, 100)).toThrow(/CHECK constraint/);
  });
});

describe('getCarriers', () => {
  it('без перевозчиков возвращает пустой список', () => {
    expect(getCarriers()).toEqual([]);
  });

  it('возвращает поля и вид транспорта по умолчанию', () => {
    addCarrier('k1', 'jp', 'standard', 30000);

    expect(getCarriers()).toEqual([
      {
        carrierId: 'k1',
        countryId: 'jp',
        name: 'Перевозчик k1',
        kind: 'air',
        tier: 'standard',
        price: 30000,
        description: 'Описание'
      }
    ]);
  });

  it('сортирует по цене', () => {
    addCarrier('a', 'jp', 'premium', 70000);
    addCarrier('b', 'jp', 'budget', 18000);
    addCarrier('c', 'jp', 'standard', 32000);

    expect(getCarriers().map((carrier) => carrier.carrierId)).toEqual(['b', 'c', 'a']);
  });

  it('скрывает неактивных перевозчиков', () => {
    addCarrier('a', 'jp', 'budget', 100, 0);

    expect(getCarriers()).toEqual([]);
  });

  it('схема отклоняет неизвестный уровень', () => {
    expect(() => addCarrier('a', 'jp', 'luxury', 100)).toThrow(/CHECK constraint/);
  });
});

describe('getPackages', () => {
  it('без туров возвращает пустой список', () => {
    expect(getPackages()).toEqual([]);
  });

  it('возвращает поля тура и название страны', () => {
    addPackage('p1', 'jp', 'Классика', 15);

    expect(getPackages()).toEqual([
      {
        packageId: 'p1',
        title: 'Классика',
        description: 'Описание',
        days: 7,
        price: 85000,
        discountPercent: 15,
        season: 'Зима',
        includes: 'Отель\nЗавтрак',
        transport: 'Перелёт',
        imageUrl: 'p.jpg',
        countryId: 'jp',
        countryName: 'Япония'
      }
    ]);
  });

  it('сортирует по скидке (больше первой), затем по названию', () => {
    addPackage('a', 'jp', 'Б', 10);
    addPackage('b', 'jp', 'А', 10);
    addPackage('c', 'jp', 'В', 25);

    expect(getPackages().map((item) => item.packageId)).toEqual(['c', 'b', 'a']);
  });

  it('скрывает неактивные туры и туры неактивных стран', () => {
    addPackage('off', 'jp', 'Выключен', 0, 0);
    addCountry('xx', 'Страна', 'XX', 0);
    addPackage('country-off', 'xx', 'Страна выключена', 0);

    expect(getPackages()).toEqual([]);
  });
});