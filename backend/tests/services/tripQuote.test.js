import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../models/travel.js', () => ({
  getEvents: vi.fn(),
  getActiveCities: vi.fn(),
  getHotels: vi.fn(),
  getCarriers: vi.fn()
}));

import { BadRequestError } from '../../errors.js';
import {
  getActiveCities,
  getCarriers,
  getEvents,
  getHotels
} from '../../models/travel.js';
import { buildQuote } from '../../services/tripQuote.js';

const cities = [
  { cityId: 'c1', nameRu: 'Токио', countryId: 'jp', countryName: 'Япония' },
  { cityId: 'c2', nameRu: 'Киото', countryId: 'jp', countryName: 'Япония' },
  { cityId: 'c9', nameRu: 'Париж', countryId: 'fr', countryName: 'Франция' }
];

const hotels = [
  { hotelId: 'h1', cityId: 'c1', stars: 3, pricePerNight: 5000 },
  { hotelId: 'h2', cityId: 'c1', stars: 4, pricePerNight: 8000 },
  { hotelId: 'h3', cityId: 'c1', stars: 5, pricePerNight: 15000 },
  { hotelId: 'h4', cityId: 'c2', stars: 4, pricePerNight: 7000 }
];

const carriers = [
  { carrierId: 'k1', countryId: 'jp', tier: 'budget', price: 20000 },
  { carrierId: 'k2', countryId: 'jp', tier: 'standard', price: 30000 },
  { carrierId: 'k3', countryId: 'jp', tier: 'premium', price: 60000 }
];

const makeEvent = (eventId, cityId, startsAt, endsAt, price = 1000) => ({
  eventId,
  countryId: 'jp',
  cityId,
  cityName: cityId === 'c1' ? 'Токио' : 'Киото',
  title: `Событие ${eventId}`,
  price,
  startsAt,
  endsAt
});

const events = [
  makeEvent('e1', 'c1', '2027-04-02', '2027-04-05', 3000),
  makeEvent('e2', 'c2', '2027-04-20', '2027-04-22', 1000)
];

const baseBody = (extra = {}) => ({
  countryId: 'jp',
  travelers: 2,
  tier: 'standard',
  items: [{ cityId: 'c1', nights: 3 }],
  ...extra
});

const twoCities = [
  { cityId: 'c1', nights: 3 },
  { cityId: 'c2', nights: 2 }
];

function expectBad(body, message) {
  let error;

  try {
    buildQuote(body);
  } catch (caught) {
    error = caught;
  }

  expect(error).toBeInstanceOf(BadRequestError);
  expect(error.message).toBe(message);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 8, 12, 0, 0));

  getActiveCities.mockReturnValue(cities);
  getHotels.mockReturnValue(hotels);
  getCarriers.mockReturnValue(carriers);
  getEvents.mockReturnValue(events);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('buildQuote: валидация', () => {
  it.each([0, 11, 1.5, -1, 'abc', undefined, null])(
    'travelers = %j отклоняется',
    (travelers) => {
      expectBad(
        baseBody({ travelers }),
        'Количество путешественников — от 1 до 10.'
      );
    }
  );

  it('вызов без аргументов отклоняется как ошибка путешественников', () => {
    expectBad(undefined, 'Количество путешественников — от 1 до 10.');
  });

  it.each([1, 10, '2'])('travelers = %j допустимо', (travelers) => {
    expect(() => buildQuote(baseBody({ travelers }))).not.toThrow();
  });

  it.each(['', 'xx', undefined, 123])('страна %j не найдена', (countryId) => {
    expectBad(baseBody({ countryId }), 'Выберите страну.');
  });

  it.each([
    undefined,
    [],
    'abc',
    {},
    Array.from({ length: 11 }, () => ({ cityId: 'c1', nights: 1 }))
  ])('список городов %j отклоняется', (items) => {
    expectBad(baseBody({ items }), 'Выберите от 1 до 10 городов.');
  });

  it.each([
    [[{ cityId: 'zzz', nights: 1 }]],
    [[null]],
    [[{ cityId: 'c9', nights: 1 }]],
    [[{ cityId: 'c1', nights: 1 }, { cityId: 'c1', nights: 2 }]]
  ])('некорректные города %j', (items) => {
    expectBad(baseBody({ items }), 'Некорректный список городов.');
  });

  it.each([0, 31, 1.5, -2, 'abc', undefined])(
    'число ночей %j отклоняется',
    (nights) => {
      expectBad(
        baseBody({ items: [{ cityId: 'c1', nights }] }),
        'Число ночей — от 1 до 30.'
      );
    }
  );

  it.each([1, 30, '5'])('число ночей %j допустимо', (nights) => {
    expect(() =>
      buildQuote(baseBody({ items: [{ cityId: 'c1', nights }] }))
    ).not.toThrow();
  });

  it('для страны без перевозчиков выдаёт сообщение', () => {
    expectBad(
      baseBody({ countryId: 'fr', items: [{ cityId: 'c9', nights: 1 }] }),
      'Для этой страны пока нет перевозчиков.'
    );
  });

  it('для города без отелей выдаёт сообщение с названием', () => {
    getHotels.mockReturnValue(hotels.filter((hotel) => hotel.cityId === 'c1'));

    expectBad(baseBody({ items: twoCities }), 'В городе Киото пока нет отелей.');
  });
});

describe('buildQuote: дата начала', () => {
  it('ошибка даты проверяется раньше страны и городов', () => {
    expectBad(
      baseBody({ countryId: 'xx', startDate: '2027-02-30' }),
      'Некорректная дата начала поездки.'
    );
  });

  it.each(['2027-02-30', 'завтра', '08.12.2027', 20270101])(
    'формат даты %j отклоняется',
    (startDate) => {
      expectBad(baseBody({ startDate }), 'Некорректная дата начала поездки.');
    }
  );

  it('дата в прошлом отклоняется', () => {
    expectBad(
      baseBody({ startDate: '2026-12-07' }),
      'Дата начала не может быть в прошлом.'
    );
  });

  it('сегодняшняя дата допустима', () => {
    expect(buildQuote(baseBody({ startDate: '2026-12-08' })).meta.startDate).toBe(
      '2026-12-08'
    );
  });

  it('последняя допустимая дата — через 730 дней', () => {
    expect(() => buildQuote(baseBody({ startDate: '2028-12-07' }))).not.toThrow();
  });

  it('дата дальше двух лет отклоняется', () => {
    expectBad(
      baseBody({ startDate: '2028-12-08' }),
      'Дату начала можно выбрать не позже чем через два года.'
    );
  });

  it.each([undefined, null, ''])(
    'без даты (%j) расчёт идёт без сезонов',
    (startDate) => {
      const { meta, current } = buildQuote(baseBody({ startDate }));

      expect(meta.startDate).toBeNull();
      expect(meta.endDate).toBeNull();
      expect(meta.season).toBeNull();
      expect(current.stays[0].arrive).toBeNull();
      expect(current.stays[0].depart).toBeNull();
    }
  );

  it('рассчитывает даты заезда и выезда по каждому городу', () => {
    const { current, meta } = buildQuote(
      baseBody({ items: twoCities, startDate: '2027-04-01' })
    );

    expect(current.stays[0]).toMatchObject({
      cityId: 'c1',
      arrive: '2027-04-01',
      depart: '2027-04-04'
    });
    expect(current.stays[1]).toMatchObject({
      cityId: 'c2',
      arrive: '2027-04-04',
      depart: '2027-04-06'
    });
    expect(meta.endDate).toBe('2027-04-06');
    expect(meta.nights).toBe(5);
  });
});

describe('buildQuote: расчёт без даты', () => {
  it('считает три варианта и текущий', () => {
    const { variants, current } = buildQuote(baseBody());

    expect(variants.map((variant) => variant.tier)).toEqual([
      'budget',
      'standard',
      'premium'
    ]);
    expect(variants.map((variant) => variant.label)).toEqual([
      'Бюджетный',
      'Комфорт',
      'Премиум'
    ]);
    expect(variants.map((variant) => variant.totals.total)).toEqual([
      55000, 84000, 165000
    ]);
    expect(current).toEqual(variants[1]);
  });

  it('раскладывает стоимость по статьям', () => {
    const { current } = buildQuote(baseBody());

    expect(current.carrier.carrierId).toBe('k2');
    expect(current.carrier.cost).toBe(60000);
    expect(current.stays[0].hotel.hotelId).toBe('h2');
    expect(current.stays[0].cost).toBe(24000);
    expect(current.totals).toEqual({
      transport: 60000,
      hotels: 24000,
      events: 0,
      total: 84000,
      perPerson: 42000
    });
  });

  it('для 3 человек берёт 2 номера', () => {
    const { current } = buildQuote(baseBody({ travelers: 3 }));

    expect(current.totals.transport).toBe(90000);
    expect(current.totals.hotels).toBe(48000);
    expect(current.totals.perPerson).toBe(46000);
  });

  it('для 1 человека берёт 1 номер', () => {
    expect(buildQuote(baseBody({ travelers: 1 })).current.totals.hotels).toBe(
      24000
    );
  });

  it('для 7 человек берёт 4 номера и округляет цену на человека', () => {
    const { current } = buildQuote(baseBody({ travelers: 7 }));

    expect(current.totals.hotels).toBe(96000);
    expect(current.totals.total).toBe(306000);
    expect(current.totals.perPerson).toBe(43714);
  });

  it('возвращает опции для выбора отелей и перевозчиков', () => {
    const { options, meta } = buildQuote(baseBody({ items: twoCities }));

    expect(options.carriers).toHaveLength(3);
    expect(Object.keys(options.hotelsByCity).sort()).toEqual(['c1', 'c2']);
    expect(options.hotelsByCity.c1).toHaveLength(3);
    expect(meta.countryName).toBe('Япония');
  });
});

describe('buildQuote: уровень комфорта', () => {
  it.each([
    ['budget', 'Бюджетный', 'k1', 'h1'],
    ['standard', 'Комфорт', 'k2', 'h2'],
    ['premium', 'Премиум', 'k3', 'h3']
  ])('уровень %s выбирает подходящие перевозчика и отель', (tier, label, carrierId, hotelId) => {
    const { current } = buildQuote(baseBody({ tier }));

    expect(current.tier).toBe(tier);
    expect(current.label).toBe(label);
    expect(current.carrier.carrierId).toBe(carrierId);
    expect(current.stays[0].hotel.hotelId).toBe(hotelId);
  });

  it.each(['luxury', undefined, null, ''])(
    'неизвестный уровень %j заменяется на standard',
    (tier) => {
      expect(buildQuote(baseBody({ tier })).current.tier).toBe('standard');
    }
  );

  it('при равной близости к уровню выбирает более дешёвый отель', () => {
    getHotels.mockReturnValue([
      { hotelId: 'h5', cityId: 'c1', stars: 3, pricePerNight: 6000 },
      { hotelId: 'h6', cityId: 'c1', stars: 5, pricePerNight: 4000 }
    ]);

    expect(buildQuote(baseBody()).current.stays[0].hotel.hotelId).toBe('h6');
  });

  it('если подходящего уровня нет, берёт ближайший', () => {
    getCarriers.mockReturnValue([carriers[0]]);

    expect(buildQuote(baseBody({ tier: 'premium' })).current.carrier.carrierId).toBe(
      'k1'
    );
  });
});

describe('buildQuote: сезонные цены', () => {
  it('весной коэффициенты равны 1', () => {
    const { current, meta } = buildQuote(baseBody({ startDate: '2027-04-01' }));

    expect(meta.season.id).toBe('regular');
    expect(current.totals.transport).toBe(60000);
    expect(current.totals.hotels).toBe(24000);
  });

  it('летом отели дороже на 25%, транспорт на 15%', () => {
    const { current, meta } = buildQuote(baseBody({ startDate: '2027-07-01' }));

    expect(meta.season).toEqual({
      id: 'high',
      label: 'Высокий сезон',
      hotelFactor: 1.25,
      transportFactor: 1.15
    });
    expect(current.stays[0].cost).toBe(30000);
    expect(current.totals.transport).toBe(69000);
    expect(current.totals.total).toBe(99000);
  });

  it('цена отеля считается по каждой ночи отдельно', () => {
    const { current } = buildQuote(
      baseBody({ startDate: '2027-12-18', items: [{ cityId: 'c1', nights: 4 }] })
    );

    expect(current.stays[0].cost).toBe(34400);
    expect(current.totals.transport).toBe(57000);
    expect(current.totals.total).toBe(91400);
  });

  it('сезон транспорта определяется по дате начала', () => {
    expect(buildQuote(baseBody({ startDate: '2027-02-10' })).meta.season.id).toBe(
      'low'
    );
  });
});

describe('buildQuote: переопределения', () => {
  it('позволяет выбрать перевозчика, не меняя три базовых варианта', () => {
    const { current, variants } = buildQuote(
      baseBody({ overrides: { carrierId: 'k3' } })
    );

    expect(current.carrier.carrierId).toBe('k3');
    expect(current.totals.transport).toBe(120000);
    expect(variants[1].carrier.carrierId).toBe('k2');
  });

  it('позволяет выбрать отель в городе', () => {
    const { current } = buildQuote(
      baseBody({ overrides: { hotels: { c1: 'h3' } } })
    );

    expect(current.stays[0].hotel.hotelId).toBe('h3');
    expect(current.stays[0].cost).toBe(45000);
  });

  it('игнорирует отель из другого города', () => {
    const { current } = buildQuote(
      baseBody({ overrides: { hotels: { c1: 'h4' } } })
    );

    expect(current.stays[0].hotel.hotelId).toBe('h2');
  });

  it.each([
    ['неизвестный перевозчик', { carrierId: 'nope' }],
    ['перевозчик не строкой', { carrierId: 123 }],
    ['отели не объектом', { hotels: 'abc' }],
    ['пустой объект', {}],
    ['null', null],
    ['строка вместо объекта', 'abc']
  ])('%s не ломает расчёт', (_name, overrides) => {
    const { current } = buildQuote(baseBody({ overrides }));

    expect(current.carrier.carrierId).toBe('k2');
    expect(current.stays[0].hotel.hotelId).toBe('h2');
  });
});

describe('buildQuote: события', () => {
  it('без даты включает события выбранных городов', () => {
    const { current, meta } = buildQuote(
      baseBody({ items: twoCities, eventIds: ['e1', 'e2'] })
    );

    expect(current.events.map((event) => event.eventId)).toEqual(['e1', 'e2']);
    expect(current.events.map((event) => event.cost)).toEqual([6000, 2000]);
    expect(current.totals.events).toBe(8000);
    expect(meta.skippedEvents).toBe(0);
  });

  it('с датой отбрасывает события вне дат пребывания', () => {
    const { current, meta } = buildQuote(
      baseBody({
        items: twoCities,
        startDate: '2027-04-01',
        eventIds: ['e1', 'e2']
      })
    );

    expect(current.events.map((event) => event.eventId)).toEqual(['e1']);
    expect(current.totals.events).toBe(6000);
    expect(current.totals.total).toBe(104000);
    expect(meta.skippedEvents).toBe(1);
  });

  it('отбрасывает события городов, которых нет в маршруте', () => {
    const { current, meta } = buildQuote(baseBody({ eventIds: ['e1', 'e2'] }));

    expect(current.events.map((event) => event.eventId)).toEqual(['e1']);
    expect(meta.skippedEvents).toBe(1);
  });

  it('игнорирует неизвестные идентификаторы событий', () => {
    const { current, meta } = buildQuote(
      baseBody({ eventIds: ['nope', 'e1'] })
    );

    expect(current.events).toHaveLength(1);
    expect(meta.skippedEvents).toBe(0);
  });

  it.each([undefined, 'e1', {}, null])(
    'eventIds = %j трактуется как пустой список',
    (eventIds) => {
      expect(buildQuote(baseBody({ eventIds })).current.events).toEqual([]);
    }
  );

  it('стоимость события умножается на число путешественников', () => {
    const { current } = buildQuote(baseBody({ travelers: 3, eventIds: ['e1'] }));

    expect(current.events[0].cost).toBe(9000);
  });

  it.each([
    ['заканчивается в день заезда', '2027-03-25', '2027-04-01', 1],
    ['закончилось за день до заезда', '2027-03-25', '2027-03-31', 0],
    ['начинается в день выезда', '2027-04-04', '2027-04-06', 1],
    ['начинается после выезда', '2027-04-05', '2027-04-06', 0],
    ['целиком внутри поездки', '2027-04-02', '2027-04-02', 1]
  ])('событие %s', (_name, startsAt, endsAt, expectedCount) => {
    getEvents.mockReturnValue([makeEvent('ex', 'c1', startsAt, endsAt)]);

    const { current } = buildQuote(
      baseBody({ startDate: '2027-04-01', eventIds: ['ex'] })
    );

    expect(current.events).toHaveLength(expectedCount);
  });

  it.fails('BUG №15: повторный eventId не должен удваивать стоимость', () => {
    const { current } = buildQuote(baseBody({ eventIds: ['e1', 'e1'] }));

    expect(current.events).toHaveLength(1);
  });
});