import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatPrice,
  formatShortDate,
  pluralDays
} from '../../src/utils/format';

const plain = (text) => text.replace(/\s/g, ' ');

describe('formatPrice', () => {
  it.each([
    [0, '0 ₽'],
    [5, '5 ₽'],
    [999, '999 ₽'],
    [1000, '1 000 ₽'],
    [15000, '15 000 ₽'],
    [1500000, '1 500 000 ₽'],
    ['5000', '5 000 ₽'],
    ['2500000', '2 500 000 ₽'],
    [1234.5, '1 234,5 ₽']
  ])('formatPrice(%p) = %s', (value, expected) => {
    expect(plain(formatPrice(value))).toBe(expected);
  });

  it.each([['abc'], [NaN], [undefined], [Infinity], [-Infinity], [{}]])(
    'возвращает пустую строку для %p',
    (value) => {
      expect(formatPrice(value)).toBe('');
    }
  );

  it.fails('BUG №30: для null (цена не задана) возвращает пустую строку', () => {
    expect(formatPrice(null)).toBe('');
  });

  it('отрицательная цена содержит модуль числа', () => {
    expect(formatPrice(-500)).toContain('500');
  });

  it('оканчивается знаком рубля', () => {
    expect(formatPrice(100).endsWith('₽')).toBe(true);
  });
});

describe('formatDuration', () => {
  it.each([
    [1, '1 мин.'],
    [45, '45 мин.'],
    [59, '59 мин.'],
    [60, '1 ч.'],
    [61, '1 ч. 1 мин.'],
    [90, '1 ч. 30 мин.'],
    [120, '2 ч.'],
    [125, '2 ч. 5 мин.'],
    [600, '10 ч.'],
    [1440, '24 ч.'],
    ['120', '2 ч.'],
    ['90', '1 ч. 30 мин.']
  ])('formatDuration(%p) = %s', (value, expected) => {
    expect(formatDuration(value)).toBe(expected);
  });

  it.each([[0], [-5], [-60], ['abc'], [NaN], [null], [undefined], [Infinity]])(
    'возвращает пустую строку для %p',
    (value) => {
      expect(formatDuration(value)).toBe('');
    }
  );
});

describe('formatShortDate', () => {
  it('форматирует день и месяц без года', () => {
    const result = formatShortDate('2026-12-15');

    expect(result).toMatch(/15\s+дек/);
    expect(result).not.toContain('2026');
  });

  it.each([
    ['2026-03-01', /^1\s+мар/],
    ['2026-05-09', /^9\s+мая/],
    ['2026-01-31', /^31\s+янв/],
    ['2026-07-04', /^4\s+июл/]
  ])('formatShortDate(%s)', (value, pattern) => {
    expect(formatShortDate(value)).toMatch(pattern);
  });

  it.each([[''], ['abc'], [undefined], [null], ['2026-13-45']])(
    'возвращает пустую строку для %p',
    (value) => {
      expect(formatShortDate(value)).toBe('');
    }
  );
});

describe('pluralDays', () => {
  it.each([
    [0, 'дней'],
    [1, 'день'],
    [2, 'дня'],
    [3, 'дня'],
    [4, 'дня'],
    [5, 'дней'],
    [9, 'дней'],
    [10, 'дней'],
    [11, 'дней'],
    [12, 'дней'],
    [13, 'дней'],
    [14, 'дней'],
    [15, 'дней'],
    [20, 'дней'],
    [21, 'день'],
    [22, 'дня'],
    [24, 'дня'],
    [25, 'дней'],
    [100, 'дней'],
    [101, 'день'],
    [102, 'дня'],
    [111, 'дней'],
    [112, 'дней'],
    [114, 'дней'],
    [121, 'день'],
    [1001, 'день']
  ])('pluralDays(%i) = %s', (count, expected) => {
    expect(pluralDays(count)).toBe(expected);
  });
});