import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addDays,
  getSeason,
  isValidDate,
  todayString
} from '../../services/tripDates.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('isValidDate', () => {
  it.each(['2026-12-08', '2024-02-29', '2000-02-29', '2026-01-01', '2026-12-31'])(
    'принимает %s',
    (value) => {
      expect(isValidDate(value)).toBe(true);
    }
  );

  it.each([
    '2026-02-29',
    '2100-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '2026-1-1',
    '26-01-01',
    '2026/12/08',
    '2026-12-08T00:00:00Z',
    '2026-12-08\n',
    ' 2026-12-08',
    ''
  ])('отклоняет строку %j', (value) => {
    expect(isValidDate(value)).toBe(false);
  });

  it.each([null, undefined, 20261208, {}, [], true])(
    'отклоняет не-строку %j',
    (value) => {
      expect(isValidDate(value)).toBe(false);
    }
  );
});

describe('addDays', () => {
  it.each([
    ['2026-12-08', 1, '2026-12-09'],
    ['2026-12-08', 0, '2026-12-08'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2024-02-28', 1, '2024-02-29'],
    ['2024-02-28', 2, '2024-03-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2026-11-01', 30, '2026-12-01'],
    ['2026-01-01', 365, '2027-01-01'],
    ['2024-01-01', 730, '2025-12-31']
  ])('%s + %i дн. = %s', (start, days, expected) => {
    expect(addDays(start, days)).toBe(expected);
  });

  it('не зависит от часового пояса сервера', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
  });
});

describe('todayString', () => {
  it('возвращает дату в формате ГГГГ-ММ-ДД', () => {
    expect(todayString()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each([
    [new Date(2026, 11, 8, 12, 0, 0), '2026-12-08'],
    [new Date(2026, 0, 1, 0, 5, 0), '2026-01-01'],
    [new Date(2026, 11, 31, 23, 55, 0), '2026-12-31'],
    [new Date(2028, 1, 29, 9, 0, 0), '2028-02-29']
  ])('для локального времени %s даёт %s', (now, expected) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);

    expect(todayString()).toBe(expected);
  });
});

describe('getSeason', () => {
  const HIGH = {
    id: 'high',
    label: 'Высокий сезон',
    hotelFactor: 1.25,
    transportFactor: 1.15
  };

  const LOW = {
    id: 'low',
    label: 'Низкий сезон',
    hotelFactor: 0.9,
    transportFactor: 0.95
  };

  const REGULAR = {
    id: 'regular',
    label: 'Обычный сезон',
    hotelFactor: 1,
    transportFactor: 1
  };

  it.each([
    ['2026-06-01', HIGH],
    ['2026-07-15', HIGH],
    ['2026-08-31', HIGH],
    ['2026-12-20', HIGH],
    ['2026-12-31', HIGH],
    ['2027-01-01', HIGH],
    ['2027-01-10', HIGH],
    ['2027-01-11', LOW],
    ['2027-02-15', LOW],
    ['2027-03-31', LOW],
    ['2026-11-01', LOW],
    ['2026-11-30', LOW],
    ['2026-12-01', LOW],
    ['2026-12-19', LOW],
    ['2026-04-01', REGULAR],
    ['2026-05-31', REGULAR],
    ['2026-09-01', REGULAR],
    ['2026-10-31', REGULAR]
  ])('%s -> %o', (date, expected) => {
    expect(getSeason(date)).toEqual(expected);
  });

  it('каждый месяц года относится к какому-то сезону', () => {
    for (let month = 1; month <= 12; month += 1) {
      const date = `2026-${String(month).padStart(2, '0')}-15`;

      expect(['high', 'low', 'regular']).toContain(getSeason(date).id);
    }
  });

  it('возвращает только публичные поля', () => {
    expect(Object.keys(getSeason('2026-07-01')).sort()).toEqual([
      'hotelFactor',
      'id',
      'label',
      'transportFactor'
    ]);
  });
});