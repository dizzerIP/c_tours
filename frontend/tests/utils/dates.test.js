import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, formatDate, todayString } from '../../src/utils/dates';

describe('todayString', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [2026, 11, 15, 12, 0, 0, '2026-12-15'],
    [2026, 0, 1, 0, 0, 1, '2026-01-01'],
    [2026, 11, 31, 23, 59, 59, '2026-12-31'],
    [2024, 1, 29, 8, 30, 0, '2024-02-29'],
    [2026, 8, 5, 9, 5, 5, '2026-09-05']
  ])('возвращает локальную дату (%#)', (y, m, d, h, mi, s, expected) => {
    vi.setSystemTime(new Date(y, m, d, h, mi, s));

    expect(todayString()).toBe(expected);
  });

  it('возвращает формат ГГГГ-ММ-ДД', () => {
    expect(todayString()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-15', 1, '2026-12-16'],
    ['2026-12-15', 0, '2026-12-15'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-01-01', -1, '2025-12-31'],
    ['2024-02-28', 1, '2024-02-29'],
    ['2024-02-29', 1, '2024-03-01'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2026-01-01', 365, '2027-01-01'],
    ['2024-01-01', 366, '2025-01-01'],
    ['2026-12-15', 30, '2027-01-14'],
    ['2026-12-15', -15, '2026-11-30'],
    ['2026-10-25', 1, '2026-10-26']
  ])('addDays(%s, %i) = %s', (value, days, expected) => {
    expect(addDays(value, days)).toBe(expected);
  });

  it('не зависит от перехода на летнее время', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });

  it('выбрасывает ошибку для некорректной даты', () => {
    expect(() => addDays('не-дата', 1)).toThrow(RangeError);
  });
});

describe('formatDate', () => {
  it.each([[''], [null], [undefined]])(
    'возвращает пустую строку для %p',
    (value) => {
      expect(formatDate(value)).toBe('');
    }
  );

  it('форматирует дату по-русски', () => {
    expect(formatDate('2026-12-15')).toMatch(/15\s+дек\.?\s+2026/);
  });

  it('форматирует однозначный день без нуля', () => {
    expect(formatDate('2026-03-01')).toMatch(/^1\s+мар/);
  });

  it('содержит год', () => {
    expect(formatDate('2027-07-20')).toContain('2027');
  });

  it.fails('BUG №29: для некорректной даты возвращает пустую строку', () => {
    expect(formatDate('abc')).toBe('');
  });
});