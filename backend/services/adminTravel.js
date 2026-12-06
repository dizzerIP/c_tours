import { randomUUID } from 'node:crypto';

import db from '../db.js';

import { BadRequestError } from '../errors.js';

import { isValidDate } from './tripDates.js';

const field = (key, column, type, label, extra = {}) => ({
  key,
  column,
  type,
  label,
  ...extra
});

const TIERS = [
  { value: 'budget', label: 'Бюджетный' },
  { value: 'standard', label: 'Комфорт' },
  { value: 'premium', label: 'Премиум' }
];

const KINDS = [
  { value: 'air', label: 'Авиа' },
  { value: 'train', label: 'Поезд' },
  { value: 'bus', label: 'Автобус' },
  { value: 'ship', label: 'Паром' }
];

const SEASONS = ['Зима', 'Весна', 'Лето', 'Осень', 'Межсезонье'].map(
  (value) => ({ value, label: value })
);

const PERMANENT_START = '2020-01-01';
const PERMANENT_END = '2099-12-31';

export const ENTITIES = {
  events: {
    title: 'События',
    singular: 'событие',
    table: 'events',
    idColumn: 'event_id',
    select: 'c.name_ru AS cityName',
    join: 'LEFT JOIN cities AS c ON c.city_id = t.city_id',
    orderBy: 't.is_permanent, t.starts_at DESC, t.title',
    fields: [
      field('cityId', 'city_id', 'city', 'Город', { required: true }),
      field('title', 'title', 'text', 'Название', {
        required: true,
        maxLength: 150
      }),
      field('category', 'category', 'text', 'Категория', { maxLength: 50 }),
      field('description', 'description', 'textarea', 'Описание', {
        maxLength: 1000
      }),
      field('imageUrl', 'image_url', 'url', 'Ссылка на фото', {
        maxLength: 1000
      }),
      field(
        'isPermanent',
        'is_permanent',
        'bool',
        'Постоянное событие (без дат)',
        { default: false }
      ),
      field('startsAt', 'starts_at', 'date', 'Начало'),
      field('endsAt', 'ends_at', 'date', 'Окончание'),
      field('price', 'price', 'number', 'Цена за человека, ₽', {
        required: true,
        min: 0,
        max: 10000000,
        default: 0
      }),
      field('isActive', 'is_active', 'bool', 'Показывать на сайте')
    ],
    columns: [
      { key: 'title', label: 'Название' },
      { key: 'cityName', label: 'Город' },
      { key: 'isPermanent', label: 'Постоянное', format: 'bool' },
      { key: 'startsAt', label: 'Начало' },
      { key: 'endsAt', label: 'Окончание' },
      { key: 'price', label: 'Цена', format: 'money' },
      { key: 'isActive', label: 'Активно', format: 'bool' }
    ],
    validate(values) {
      if (values.isPermanent) {
        values.startsAt = PERMANENT_START;
        values.endsAt = PERMANENT_END;

        return;
      }

      if (!values.startsAt || !values.endsAt) {
        throw new BadRequestError(
          'Укажите даты начала и окончания или отметьте событие как постоянное.'
        );
      }

      if (values.endsAt < values.startsAt) {
        throw new BadRequestError(
          'Дата окончания не может быть раньше даты начала.'
        );
      }
    }
  },

  hotels: {
    title: 'Отели',
    singular: 'отель',
    table: 'hotels',
    idColumn: 'hotel_id',
    select: 'c.name_ru AS cityName',
    join: 'LEFT JOIN cities AS c ON c.city_id = t.city_id',
    orderBy: 'c.name_ru, t.stars, t.name',
    fields: [
      field('cityId', 'city_id', 'city', 'Город', { required: true }),
      field('name', 'name', 'text', 'Название', {
        required: true,
        maxLength: 150
      }),
      field('stars', 'stars', 'int', 'Звёзд', {
        required: true,
        min: 1,
        max: 5,
        default: 3
      }),
      field('pricePerNight', 'price_per_night', 'number', 'Цена за ночь, ₽', {
        required: true,
        min: 1,
        max: 10000000
      }),
      field('imageUrl', 'image_url', 'url', 'Ссылка на фото', {
        maxLength: 1000
      }),
      field('isActive', 'is_active', 'bool', 'Показывать на сайте')
    ],
    columns: [
      { key: 'name', label: 'Название' },
      { key: 'cityName', label: 'Город' },
      { key: 'stars', label: 'Звёзд' },
      { key: 'pricePerNight', label: 'Цена за ночь', format: 'money' },
      { key: 'isActive', label: 'Активно', format: 'bool' }
    ]
  },

  carriers: {
    title: 'Перевозчики',
    singular: 'перевозчика',
    table: 'carriers',
    idColumn: 'carrier_id',
    select: 'co.name_ru AS countryName',
    join: 'LEFT JOIN countries AS co ON co.country_id = t.country_id',
    orderBy: 'co.name_ru, t.price',
    fields: [
      field('countryId', 'country_id', 'country', 'Страна назначения', {
        required: true
      }),
      field('name', 'name', 'text', 'Название', {
        required: true,
        maxLength: 100
      }),
      field('kind', 'kind', 'select', 'Вид транспорта', {
        required: true,
        options: KINDS,
        default: 'air'
      }),
      field('tier', 'tier', 'select', 'Класс', {
        required: true,
        options: TIERS,
        default: 'standard'
      }),
      field('price', 'price', 'number', 'Цена на человека, ₽', {
        required: true,
        min: 1,
        max: 10000000
      }),
      field('description', 'description', 'textarea', 'Описание', {
        maxLength: 500
      }),
      field('isActive', 'is_active', 'bool', 'Показывать на сайте')
    ],
    columns: [
      { key: 'name', label: 'Название' },
      { key: 'countryName', label: 'Страна' },
      { key: 'kind', label: 'Транспорт' },
      { key: 'tier', label: 'Класс' },
      { key: 'price', label: 'Цена', format: 'money' },
      { key: 'isActive', label: 'Активно', format: 'bool' }
    ]
  },

  packages: {
    title: 'Готовые туры',
    singular: 'готовый тур',
    table: 'packages',
    idColumn: 'package_id',
    select: 'co.name_ru AS countryName',
    join: 'LEFT JOIN countries AS co ON co.country_id = t.country_id',
    orderBy: 't.discount_percent DESC, t.title',
    fields: [
      field('countryId', 'country_id', 'country', 'Страна', {
        required: true
      }),
      field('title', 'title', 'text', 'Название', {
        required: true,
        maxLength: 150
      }),
      field('description', 'description', 'textarea', 'Описание', {
        maxLength: 1000
      }),
      field('days', 'days', 'int', 'Дней', {
        required: true,
        min: 1,
        max: 60,
        default: 7
      }),
      field('price', 'price', 'number', 'Цена на человека, ₽', {
        required: true,
        min: 1,
        max: 10000000
      }),
      field('discountPercent', 'discount_percent', 'int', 'Скидка, %', {
        required: true,
        min: 0,
        max: 90,
        default: 0
      }),
      field('season', 'season', 'select', 'Сезон', {
        options: SEASONS,
        default: 'Зима'
      }),
      field('includes', 'includes', 'textarea', 'Что входит (по строке)', {
        maxLength: 1000
      }),
      field('transport', 'transport', 'text', 'Как добираются', {
        maxLength: 300
      }),
      field('carrierName', 'carrier_name', 'text', 'Перевозчик (компания)', {
        maxLength: 150
      }),
      field('hotelName', 'hotel_name', 'text', 'Отель проживания', {
        maxLength: 200
      }),
      field(
        'programEvents',
        'program_events',
        'textarea',
        'Мероприятия (по строке)',
        { maxLength: 600 }
      ),
      field('imageUrl', 'image_url', 'url', 'Ссылка на фото', {
        maxLength: 1000
      }),
      field('isActive', 'is_active', 'bool', 'Показывать на сайте')
    ],
    columns: [
      { key: 'title', label: 'Название' },
      { key: 'countryName', label: 'Страна' },
      { key: 'days', label: 'Дней' },
      { key: 'price', label: 'Цена', format: 'money' },
      { key: 'discountPercent', label: 'Скидка', format: 'percent' },
      { key: 'season', label: 'Сезон' },
      { key: 'isActive', label: 'Активно', format: 'bool' }
    ]
  }
};

export function getMeta() {
  const entities = {};

  Object.entries(ENTITIES).forEach(([name, entity]) => {
    entities[name] = {
      title: entity.title,
      singular: entity.singular,
      fields: entity.fields.map(
        ({
          key,
          type,
          label,
          required,
          options,
          default: def,
          min,
          max,
          maxLength
        }) => ({
          key,
          type,
          label,
          required: Boolean(required),
          options,
          default: def,
          min,
          max,
          maxLength
        })
      ),
      columns: entity.columns
    };
  });

  const countries = db
    .prepare(
      'SELECT country_id AS id, name_ru AS name FROM countries ORDER BY name_ru'
    )
    .all();

  const cities = db
    .prepare(`
      SELECT c.city_id AS id, c.name_ru AS name, co.name_ru AS countryName
      FROM cities AS c
      JOIN countries AS co ON co.country_id = c.country_id
      ORDER BY co.name_ru, c.name_ru
    `)
    .all();

  return { entities, lookups: { countries, cities } };
}

/* ---------- Проверка значений полей ---------- */

const LINE_FORBIDDEN = /[\u0000-\u001F\u007F<>]/;
const TEXT_FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/;

const INT_PATTERN = /^\d+$/;
const NUMBER_PATTERN = /^\d+(\.\d{1,2})?$/;

const DEFAULT_LINE_MAX = 200;
const DEFAULT_TEXT_MAX = 2000;

function isSafeUrl(text) {
  if (/[\s"'`<>]/.test(text)) {
    return false;
  }

  if (text.startsWith('/') && !text.startsWith('//')) {
    return true;
  }

  try {
    const url = new URL(text);

    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function parseField(item, raw) {
  const label = item.label;

  if (item.type === 'bool') {
    if (raw === undefined && item.default !== undefined) {
      return item.default ? 1 : 0;
    }

    return raw === false || raw === 0 || raw === '0' || raw === 'false'
      ? 0
      : 1;
  }

  const isEmpty = raw === undefined || raw === null || raw === '';

  if (item.type === 'number' || item.type === 'int') {
    if (isEmpty) {
      if (item.required) {
        throw new BadRequestError(`Заполните поле «${label}».`);
      }

      return item.default ?? null;
    }

    const textValue = String(raw).trim();

    const pattern = item.type === 'int' ? INT_PATTERN : NUMBER_PATTERN;

    if (!pattern.test(textValue)) {
      throw new BadRequestError(
        item.type === 'int'
          ? `Поле «${label}» должно быть целым числом.`
          : `Поле «${label}» должно быть числом (до двух знаков после точки).`
      );
    }

    const value = Number(textValue);

    if (!Number.isFinite(value)) {
      throw new BadRequestError(`Поле «${label}» должно быть числом.`);
    }

    if (item.min !== undefined && value < item.min) {
      throw new BadRequestError(`Поле «${label}»: минимум ${item.min}.`);
    }

    if (item.max !== undefined && value > item.max) {
      throw new BadRequestError(`Поле «${label}»: максимум ${item.max}.`);
    }

    return value;
  }

  const text = typeof raw === 'string' ? raw.trim() : '';

  if (!text) {
    if (item.required) {
      throw new BadRequestError(`Заполните поле «${label}».`);
    }

    return null;
  }

  const maxLength =
    item.maxLength ??
    (item.type === 'textarea' ? DEFAULT_TEXT_MAX : DEFAULT_LINE_MAX);

  if (text.length > maxLength) {
    throw new BadRequestError(
      `Поле «${label}» не должно превышать ${maxLength} символов.`
    );
  }

  if (item.type === 'date') {
    if (!isValidDate(text)) {
      throw new BadRequestError(`Поле «${label}»: некорректная дата.`);
    }

    return text;
  }

  if (item.type === 'url') {
    if (!isSafeUrl(text)) {
      throw new BadRequestError(
        `Поле «${label}»: введите ссылку, начинающуюся с http://, https:// или /.`
      );
    }

    return text;
  }

  if (item.type === 'city') {
    if (!db.prepare('SELECT 1 FROM cities WHERE city_id = ?').get(text)) {
      throw new BadRequestError('Выберите город из списка.');
    }

    return text;
  }

  if (item.type === 'country') {
    if (!db.prepare('SELECT 1 FROM countries WHERE country_id = ?').get(text)) {
      throw new BadRequestError('Выберите страну из списка.');
    }

    return text;
  }

  if (item.type === 'select') {
    if (!item.options.some((option) => option.value === text)) {
      throw new BadRequestError(`Поле «${label}»: недопустимое значение.`);
    }

    return text;
  }

  if (item.type === 'textarea') {
    if (TEXT_FORBIDDEN.test(text)) {
      throw new BadRequestError(
        `Поле «${label}» содержит недопустимые символы.`
      );
    }

    return text;
  }

  if (LINE_FORBIDDEN.test(text)) {
    throw new BadRequestError(
      `Поле «${label}» содержит недопустимые символы.`
    );
  }

  return text.replace(/\s+/g, ' ');
}

function parseBody(entity, body = {}) {
  const values = {};

  entity.fields.forEach((item) => {
    values[item.key] = parseField(item, body[item.key]);
  });

  if (entity.validate) {
    entity.validate(values);
  }

  return values;
}

function selectSql(entity) {
  const columns = entity.fields
    .map((item) => `t.${item.column} AS ${item.key}`)
    .join(', ');

  const extra = entity.select ? `, ${entity.select}` : '';

  return `
    SELECT t.${entity.idColumn} AS id, ${columns}${extra}
    FROM ${entity.table} AS t
    ${entity.join ?? ''}
  `;
}

export function listRows(entity) {
  return db.prepare(`${selectSql(entity)} ORDER BY ${entity.orderBy}`).all();
}

export function getRow(entity, id) {
  return db
    .prepare(`${selectSql(entity)} WHERE t.${entity.idColumn} = ?`)
    .get(id);
}

export function createRow(entity, body) {
  const values = parseBody(entity, body);
  const id = randomUUID();

  const columns = [entity.idColumn, ...entity.fields.map((item) => item.column)];

  db.prepare(
    `INSERT INTO ${entity.table} (${columns.join(', ')})
     VALUES (${columns.map(() => '?').join(', ')})`
  ).run(id, ...entity.fields.map((item) => values[item.key]));

  return getRow(entity, id);
}

export function updateRow(entity, id, body) {
  const values = parseBody(entity, body);

  const assignments = entity.fields
    .map((item) => `${item.column} = ?`)
    .join(', ');

  db.prepare(
    `UPDATE ${entity.table} SET ${assignments} WHERE ${entity.idColumn} = ?`
  ).run(...entity.fields.map((item) => values[item.key]), id);

  return getRow(entity, id);
}

export function deleteRow(entity, id) {
  db.prepare(`DELETE FROM ${entity.table} WHERE ${entity.idColumn} = ?`).run(id);
}