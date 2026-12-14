import { beforeEach, describe, expect, it } from 'vitest';

import { BadRequestError } from '../../errors.js';
import db from '../../db.js';
import {
  ENTITIES,
  createRow,
  deleteRow,
  getMeta,
  getRow,
  listRows,
  updateRow
} from '../../services/adminTravel.js';

const URL_MESSAGE = 'Поле «Ссылка на фото»: введите ссылку, начинающуюся с http://, https:// или /.';

function messageOf(fn) {
  try {
    fn();
  } catch (error) {
    return error instanceof BadRequestError ? error.message : `UNEXPECTED: ${error.message}`;
  }

  return null;
}

const bad = (entity, body) => messageOf(() => createRow(ENTITIES[entity], body));

const hotel = (extra = {}) => ({
  cityId: 'c1',
  name: 'Отель Уют',
  stars: 4,
  pricePerNight: 8000,
  imageUrl: '/img/h.jpg',
  isActive: true,
  ...extra
});

const event = (extra = {}) => ({
  cityId: 'c1',
  title: 'Фестиваль',
  category: 'Еда',
  description: 'Описание',
  imageUrl: '',
  isPermanent: false,
  startsAt: '2027-04-01',
  endsAt: '2027-04-03',
  price: 2500,
  isActive: true,
  ...extra
});

const carrier = (extra = {}) => ({
  countryId: 'jp',
  name: 'Скайлайн',
  kind: 'air',
  tier: 'standard',
  price: 32000,
  description: 'Перелёт',
  isActive: true,
  ...extra
});

const pack = (extra = {}) => ({
  countryId: 'jp',
  title: 'Классика',
  description: 'Описание',
  days: 7,
  price: 85000,
  discountPercent: 15,
  season: 'Лето',
  includes: 'Отель\nЗавтрак',
  transport: 'Перелёт',
  carrierName: 'Аэро',
  hotelName: 'Гранд',
  programEvents: 'Экскурсия\nКонцерт',
  imageUrl: '/p.jpg',
  isActive: true,
  ...extra
});

beforeEach(() => {
  for (const table of ['events', 'hotels', 'packages', 'carriers', 'cities', 'countries']) {
    db.exec(`DELETE FROM ${table}`);
  }

  db.prepare("INSERT INTO countries (country_id, name_ru, iso_code) VALUES ('jp', 'Япония', 'JP')").run();
  db.prepare("INSERT INTO cities (city_id, country_id, name_ru) VALUES ('c1', 'jp', 'Токио')").run();
});

describe('hotels: успешное создание', () => {
  it('возвращает строку с названием города', () => {
    expect(createRow(ENTITIES.hotels, hotel())).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      cityId: 'c1',
      name: 'Отель Уют',
      stars: 4,
      pricePerNight: 8000,
      imageUrl: '/img/h.jpg',
      isActive: 1,
      cityName: 'Токио'
    });
  });

  it('принимает числа строками, обрезает пробелы и схлопывает их в названии', () => {
    const row = createRow(
      ENTITIES.hotels,
      hotel({ stars: '4', pricePerNight: ' 8000.50 ', name: '  Отель   Уют  ' })
    );

    expect(row).toMatchObject({ stars: 4, pricePerNight: 8000.5, name: 'Отель Уют' });
  });

  it('пустая ссылка сохраняется как null', () => {
    expect(createRow(ENTITIES.hotels, hotel({ imageUrl: '' })).imageUrl).toBeNull();
  });

  it.each([
    [false, 0], [0, 0], ['0', 0], ['false', 0],
    [true, 1], [1, 1], ['1', 1], ['yes', 1], [null, 1], ['', 1], [undefined, 1]
  ])('isActive %j -> %i', (value, expected) => {
    expect(createRow(ENTITIES.hotels, hotel({ isActive: value })).isActive).toBe(expected);
  });

  it.each(['https://example.com/a.jpg', 'http://example.com', '/img/a.jpg', '/'])(
    'ссылка %s допустима',
    (imageUrl) => {
      expect(bad('hotels', hotel({ imageUrl }))).toBeNull();
    }
  );
});

describe('hotels: проверка полей', () => {
  it.each([
    [{ cityId: undefined }, 'Заполните поле «Город».'],
    [{ cityId: '' }, 'Заполните поле «Город».'],
    [{ cityId: 123 }, 'Заполните поле «Город».'],
    [{ cityId: 'nope' }, 'Выберите город из списка.'],
    [{ name: undefined }, 'Заполните поле «Название».'],
    [{ name: '   ' }, 'Заполните поле «Название».'],
    [{ name: 123 }, 'Заполните поле «Название».'],
    [{ name: 'а'.repeat(151) }, 'Поле «Название» не должно превышать 150 символов.'],
    [{ name: 'Отель <b>' }, 'Поле «Название» содержит недопустимые символы.'],
    [{ name: 'Отель\nУют' }, 'Поле «Название» содержит недопустимые символы.'],
    [{ stars: undefined }, 'Заполните поле «Звёзд».'],
    [{ stars: null }, 'Заполните поле «Звёзд».'],
    [{ stars: '' }, 'Заполните поле «Звёзд».'],
    [{ stars: 0 }, 'Поле «Звёзд»: минимум 1.'],
    [{ stars: 6 }, 'Поле «Звёзд»: максимум 5.'],
    [{ stars: '3.5' }, 'Поле «Звёзд» должно быть целым числом.'],
    [{ stars: 'abc' }, 'Поле «Звёзд» должно быть целым числом.'],
    [{ stars: '-1' }, 'Поле «Звёзд» должно быть целым числом.'],
    [{ pricePerNight: null }, 'Заполните поле «Цена за ночь, ₽».'],
    [{ pricePerNight: 0 }, 'Поле «Цена за ночь, ₽»: минимум 1.'],
    [{ pricePerNight: 10000001 }, 'Поле «Цена за ночь, ₽»: максимум 10000000.'],
    [{ pricePerNight: '1500.555' }, 'Поле «Цена за ночь, ₽» должно быть числом (до двух знаков после точки).'],
    [{ pricePerNight: '1,5' }, 'Поле «Цена за ночь, ₽» должно быть числом (до двух знаков после точки).'],
    [{ pricePerNight: '-5' }, 'Поле «Цена за ночь, ₽» должно быть числом (до двух знаков после точки).'],
    [{ imageUrl: 'a'.repeat(1001) }, 'Поле «Ссылка на фото» не должно превышать 1000 символов.'],
    [{ imageUrl: 'javascript:alert(1)' }, URL_MESSAGE],
    [{ imageUrl: '//evil.com/a.jpg' }, URL_MESSAGE],
    [{ imageUrl: 'ftp://x.com/a' }, URL_MESSAGE],
    [{ imageUrl: 'img.jpg' }, URL_MESSAGE],
    [{ imageUrl: 'http://' }, URL_MESSAGE],
    [{ imageUrl: '/a b.jpg' }, URL_MESSAGE],
    [{ imageUrl: '/a"b.jpg' }, URL_MESSAGE]
  ])('%j -> %s', (extra, message) => {
    expect(bad('hotels', hotel(extra))).toBe(message);
  });

  it('неудачное создание ничего не пишет в базу', () => {
    bad('hotels', hotel({ stars: 9 }));

    expect(listRows(ENTITIES.hotels)).toEqual([]);
  });
});

describe('events', () => {
  it('создаёт обычное событие', () => {
    expect(createRow(ENTITIES.events, event())).toMatchObject({
      title: 'Фестиваль',
      cityName: 'Токио',
      isPermanent: 0,
      startsAt: '2027-04-01',
      endsAt: '2027-04-03',
      imageUrl: null,
      price: 2500
    });
  });

  it('постоянное событие получает служебные даты', () => {
    const row = createRow(
      ENTITIES.events,
      event({ isPermanent: true, startsAt: '2027-01-01', endsAt: '2027-01-02' })
    );

    expect(row).toMatchObject({ isPermanent: 1, startsAt: '2020-01-01', endsAt: '2099-12-31' });
  });

  it('постоянное событие можно создать без дат', () => {
    expect(bad('events', event({ isPermanent: true, startsAt: undefined, endsAt: undefined }))).toBeNull();
  });

  it('признак постоянного по умолчанию выключен', () => {
    expect(createRow(ENTITIES.events, event({ isPermanent: undefined })).isPermanent).toBe(0);
  });

  it('одинаковые даты начала и окончания допустимы', () => {
    expect(bad('events', event({ startsAt: '2027-04-01', endsAt: '2027-04-01' }))).toBeNull();
  });

  it.each([
    [{ startsAt: undefined }, 'Укажите даты начала и окончания или отметьте событие как постоянное.'],
    [{ endsAt: '' }, 'Укажите даты начала и окончания или отметьте событие как постоянное.'],
    [{ startsAt: '2027-04-05', endsAt: '2027-04-01' }, 'Дата окончания не может быть раньше даты начала.'],
    [{ startsAt: '2027-02-30' }, 'Поле «Начало»: некорректная дата.'],
    [{ endsAt: 'завтра' }, 'Поле «Окончание»: некорректная дата.'],
    [{ startsAt: '2027-02-30', endsAt: 'завтра' }, 'Поле «Начало»: некорректная дата.'],
    [{ price: undefined }, 'Заполните поле «Цена за человека, ₽».'],
    [{ price: -1 }, 'Поле «Цена за человека, ₽» должно быть числом (до двух знаков после точки).'],
    [{ price: 10000001 }, 'Поле «Цена за человека, ₽»: максимум 10000000.'],
    [{ category: 'а'.repeat(51) }, 'Поле «Категория» не должно превышать 50 символов.'],
    [{ description: 'а'.repeat(1001) }, 'Поле «Описание» не должно превышать 1000 символов.'],
    [{ description: 'Текст <b>' }, 'Поле «Описание» содержит недопустимые символы.']
  ])('%j -> %s', (extra, message) => {
    expect(bad('events', event(extra))).toBe(message);
  });

  it('нулевая цена допустима', () => {
    expect(bad('events', event({ price: 0 }))).toBeNull();
  });

  it('описание может содержать переносы строк', () => {
    expect(createRow(ENTITIES.events, event({ description: 'Строка 1\nСтрока 2' })).description).toBe(
      'Строка 1\nСтрока 2'
    );
  });
});

describe('carriers', () => {
  it('создаёт перевозчика с названием страны', () => {
    expect(createRow(ENTITIES.carriers, carrier())).toMatchObject({
      name: 'Скайлайн',
      countryName: 'Япония',
      kind: 'air',
      tier: 'standard',
      price: 32000
    });
  });

  it.each(['air', 'train', 'bus', 'ship'])('вид транспорта %s допустим', (kind) => {
    expect(bad('carriers', carrier({ kind }))).toBeNull();
  });

  it.each([
    [{ countryId: undefined }, 'Заполните поле «Страна назначения».'],
    [{ countryId: 'nope' }, 'Выберите страну из списка.'],
    [{ kind: 'plane' }, 'Поле «Вид транспорта»: недопустимое значение.'],
    [{ kind: undefined }, 'Заполните поле «Вид транспорта».'],
    [{ tier: 'luxury' }, 'Поле «Класс»: недопустимое значение.'],
    [{ price: 0 }, 'Поле «Цена на человека, ₽»: минимум 1.'],
    [{ description: 'а'.repeat(501) }, 'Поле «Описание» не должно превышать 500 символов.']
  ])('%j -> %s', (extra, message) => {
    expect(bad('carriers', carrier(extra))).toBe(message);
  });
});

describe('packages', () => {
  it('создаёт готовый тур со всеми полями', () => {
    expect(createRow(ENTITIES.packages, pack())).toEqual({
      id: expect.any(String),
      countryId: 'jp',
      title: 'Классика',
      description: 'Описание',
      days: 7,
      price: 85000,
      discountPercent: 15,
      season: 'Лето',
      includes: 'Отель\nЗавтрак',
      transport: 'Перелёт',
      carrierName: 'Аэро',
      hotelName: 'Гранд',
      programEvents: 'Экскурсия\nКонцерт',
      imageUrl: '/p.jpg',
      isActive: 1,
      countryName: 'Япония'
    });
  });

  it.each(['Зима', 'Весна', 'Лето', 'Осень', 'Межсезонье'])('сезон %s допустим', (season) => {
    expect(bad('packages', pack({ season }))).toBeNull();
  });

  it('пустой сезон сохраняется как null', () => {
    expect(createRow(ENTITIES.packages, pack({ season: '' })).season).toBeNull();
  });

  it.each([
    [{ season: 'Дождь' }, 'Поле «Сезон»: недопустимое значение.'],
    [{ days: 0 }, 'Поле «Дней»: минимум 1.'],
    [{ days: 61 }, 'Поле «Дней»: максимум 60.'],
    [{ discountPercent: undefined }, 'Заполните поле «Скидка, %».'],
    [{ discountPercent: 91 }, 'Поле «Скидка, %»: максимум 90.'],
    [{ discountPercent: '10.5' }, 'Поле «Скидка, %» должно быть целым числом.'],
    [{ includes: 'а\u0000б' }, 'Поле «Что входит (по строке)» содержит недопустимые символы.'],
    [{ includes: 'а<б' }, 'Поле «Что входит (по строке)» содержит недопустимые символы.'],
    [{ includes: 'а'.repeat(1001) }, 'Поле «Что входит (по строке)» не должно превышать 1000 символов.'],
    [{ programEvents: 'а'.repeat(601) }, 'Поле «Мероприятия (по строке)» не должно превышать 600 символов.'],
    [{ carrierName: 'Аэро<' }, 'Поле «Перевозчик (компания)» содержит недопустимые символы.'],
    [{ hotelName: 'а'.repeat(201) }, 'Поле «Отель проживания» не должно превышать 200 символов.'],
    [{ transport: 'а'.repeat(301) }, 'Поле «Как добираются» не должно превышать 300 символов.']
  ])('%j -> %s', (extra, message) => {
    expect(bad('packages', pack(extra))).toBe(message);
  });
});

describe('updateRow, deleteRow, getRow', () => {
  it('updateRow полностью заменяет поля и сохраняет идентификатор', () => {
    const { id } = createRow(ENTITIES.hotels, hotel());
    const updated = updateRow(ENTITIES.hotels, id, hotel({ name: 'Новый', stars: 5, isActive: false }));

    expect(updated).toMatchObject({ id, name: 'Новый', stars: 5, isActive: 0 });
  });

  it('updateRow с ошибкой в данных не меняет запись', () => {
    const { id } = createRow(ENTITIES.hotels, hotel());

    expect(messageOf(() => updateRow(ENTITIES.hotels, id, hotel({ stars: 9 })))).toBe(
      'Поле «Звёзд»: максимум 5.'
    );
    expect(getRow(ENTITIES.hotels, id).stars).toBe(4);
  });

  it('updateRow для неизвестного идентификатора возвращает undefined', () => {
    expect(updateRow(ENTITIES.hotels, 'nope', hotel())).toBeUndefined();
  });

  it('getRow для неизвестного идентификатора возвращает undefined', () => {
    expect(getRow(ENTITIES.hotels, 'nope')).toBeUndefined();
  });

  it('deleteRow удаляет только выбранную запись', () => {
    const a = createRow(ENTITIES.hotels, hotel({ name: 'А' }));
    const b = createRow(ENTITIES.hotels, hotel({ name: 'Б' }));

    deleteRow(ENTITIES.hotels, a.id);

    expect(getRow(ENTITIES.hotels, a.id)).toBeUndefined();
    expect(getRow(ENTITIES.hotels, b.id)).toBeDefined();
  });

  it('deleteRow неизвестной записи не вызывает ошибку', () => {
    expect(() => deleteRow(ENTITIES.hotels, 'nope')).not.toThrow();
  });
});

describe('listRows: порядок', () => {
  it('events: обычные по дате (новые первыми), постоянные в конце', () => {
    createRow(ENTITIES.events, event({ title: 'Ранний', startsAt: '2027-04-01', endsAt: '2027-04-02' }));
    createRow(ENTITIES.events, event({ title: 'Постоянное', isPermanent: true }));
    createRow(ENTITIES.events, event({ title: 'Поздний', startsAt: '2027-05-01', endsAt: '2027-05-02' }));

    expect(listRows(ENTITIES.events).map((row) => row.title)).toEqual(['Поздний', 'Ранний', 'Постоянное']);
  });

  it('hotels: по городу, звёздам и названию', () => {
    db.prepare("INSERT INTO cities (city_id, country_id, name_ru) VALUES ('c2', 'jp', 'Киото')").run();

    createRow(ENTITIES.hotels, hotel({ name: 'Б', stars: 5 }));
    createRow(ENTITIES.hotels, hotel({ name: 'А', stars: 3 }));
    createRow(ENTITIES.hotels, hotel({ name: 'В', stars: 4, cityId: 'c2' }));

    expect(listRows(ENTITIES.hotels).map((row) => row.name)).toEqual(['В', 'А', 'Б']);
  });

  it('carriers: по стране и цене', () => {
    db.prepare("INSERT INTO countries (country_id, name_ru, iso_code) VALUES ('at', 'Австрия', 'AT')").run();

    createRow(ENTITIES.carriers, carrier({ name: 'J200', price: 200 }));
    createRow(ENTITIES.carriers, carrier({ name: 'A500', countryId: 'at', price: 500 }));
    createRow(ENTITIES.carriers, carrier({ name: 'J100', price: 100 }));

    expect(listRows(ENTITIES.carriers).map((row) => row.name)).toEqual(['A500', 'J100', 'J200']);
  });

  it('packages: по скидке (больше первой) и названию', () => {
    createRow(ENTITIES.packages, pack({ title: 'Б', discountPercent: 10 }));
    createRow(ENTITIES.packages, pack({ title: 'А', discountPercent: 10 }));
    createRow(ENTITIES.packages, pack({ title: 'В', discountPercent: 30 }));

    expect(listRows(ENTITIES.packages).map((row) => row.title)).toEqual(['В', 'А', 'Б']);
  });

  it('пустые таблицы дают пустые списки', () => {
    for (const entity of Object.values(ENTITIES)) {
      expect(listRows(entity)).toEqual([]);
    }
  });
});

describe('getMeta', () => {
  it('описывает все разделы', () => {
    const { entities } = getMeta();

    expect(Object.keys(entities)).toEqual(['events', 'hotels', 'carriers', 'packages']);
    expect(entities.hotels).toMatchObject({ title: 'Отели', singular: 'отель' });
    expect(entities.hotels.fields.map((field) => field.key)).toEqual([
      'cityId', 'name', 'stars', 'pricePerNight', 'imageUrl', 'isActive'
    ]);
    expect(entities.hotels.columns.length).toBeGreaterThan(0);
  });

  it('поля содержат только публичные свойства и признак обязательности', () => {
    const [field] = getMeta().entities.hotels.fields;

    expect(Object.keys(field)).toEqual([
      'key', 'type', 'label', 'required', 'options', 'default', 'min', 'max', 'maxLength'
    ]);
    expect(field.required).toBe(true);
    expect(getMeta().entities.hotels.fields.find((item) => item.key === 'isActive').required).toBe(false);
  });

  it('справочники стран и городов', () => {
    db.prepare("INSERT INTO countries (country_id, name_ru, iso_code) VALUES ('at', 'Австрия', 'AT')").run();
    db.prepare("INSERT INTO cities (city_id, country_id, name_ru) VALUES ('c2', 'at', 'Вена')").run();

    const { lookups } = getMeta();

    expect(lookups.countries).toEqual([
      { id: 'at', name: 'Австрия' },
      { id: 'jp', name: 'Япония' }
    ]);
    expect(lookups.cities).toEqual([
      { id: 'c2', name: 'Вена', countryName: 'Австрия' },
      { id: 'c1', name: 'Токио', countryName: 'Япония' }
    ]);
  });
});