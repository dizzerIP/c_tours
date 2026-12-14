import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import db from '../../db.js';
import {
  createTripRequest,
  deleteTripRequest,
  getAllTripRequests,
  getTripRequestById,
  getTripRequestsByUser,
  setTripRequestStatus
} from '../../models/tripRequests.js';

const data = (extra = {}) => ({
  userId: 'u1',
  countryId: 'jp',
  tier: 'standard',
  travelers: 2,
  startDate: '2027-04-01',
  endDate: '2027-04-04',
  total: 84000,
  perPerson: 42000,
  snapshot: '{"a":1}',
  contactName: 'Иван Петров',
  contactPhone: '+79991234567',
  comment: 'Позвоните',
  ...extra
});

const NOW = new Date(2026, 11, 8, 12, 0, 0);

beforeEach(() => {
  db.exec('DELETE FROM trip_requests');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createTripRequest', () => {
  it('создаёт заявку и возвращает её со всеми полями', () => {
    const request = createTripRequest(data());

    expect(request).toEqual({
      requestId: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
      userId: 'u1',
      countryId: 'jp',
      tier: 'standard',
      travelers: 2,
      startDate: '2027-04-01',
      endDate: '2027-04-04',
      total: 84000,
      perPerson: 42000,
      snapshot: '{"a":1}',
      contactName: 'Иван Петров',
      contactPhone: '+79991234567',
      comment: 'Позвоните',
      status: 'new',
      createdAt: NOW.getTime()
    });
  });

  it('новая заявка всегда получает статус new', () => {
    expect(createTripRequest(data()).status).toBe('new');
  });

  it('разные заявки получают разные идентификаторы', () => {
    const a = createTripRequest(data());
    const b = createTripRequest(data());

    expect(a.requestId).not.toBe(b.requestId);
  });

  it('комментарий может быть пустым', () => {
    expect(createTripRequest(data({ comment: null })).comment).toBeNull();
  });

  it('без обязательного поля выбрасывает ошибку', () => {
    const { contactName: _omit, ...incomplete } = data();

    expect(() => createTripRequest(incomplete)).toThrow(/contactName/);
  });

  it('контактное имя не может быть null', () => {
    expect(() => createTripRequest(data({ contactName: null }))).toThrow(/NOT NULL/);
  });
});

describe('чтение заявок', () => {
  it('getTripRequestById возвращает undefined для неизвестной заявки', () => {
    expect(getTripRequestById('nope')).toBeUndefined();
  });

  it('getTripRequestById находит созданную заявку', () => {
    const created = createTripRequest(data());

    expect(getTripRequestById(created.requestId)).toEqual(created);
  });

  it('getTripRequestsByUser возвращает только заявки пользователя, новые первыми', () => {
    const first = createTripRequest(data());

    vi.setSystemTime(new Date(NOW.getTime() + 60000));
    const second = createTripRequest(data());
    createTripRequest(data({ userId: 'u2' }));

    expect(getTripRequestsByUser('u1').map((item) => item.requestId)).toEqual([
      second.requestId,
      first.requestId
    ]);
  });

  it('getTripRequestsByUser для пользователя без заявок возвращает []', () => {
    expect(getTripRequestsByUser('nobody')).toEqual([]);
  });

  it('getAllTripRequests возвращает заявки всех пользователей, новые первыми', () => {
    const a = createTripRequest(data({ userId: 'u1' }));

    vi.setSystemTime(new Date(NOW.getTime() + 1000));
    const b = createTripRequest(data({ userId: 'u2' }));

    expect(getAllTripRequests().map((item) => item.requestId)).toEqual([
      b.requestId,
      a.requestId
    ]);
  });

  it('getAllTripRequests без заявок возвращает []', () => {
    expect(getAllTripRequests()).toEqual([]);
  });
});

describe('setTripRequestStatus', () => {
  it.each(['confirmed', 'rejected', 'cancelled', 'new'])(
    'устанавливает статус %s',
    (status) => {
      const created = createTripRequest(data());

      expect(setTripRequestStatus(created.requestId, status).status).toBe(status);
      expect(getTripRequestById(created.requestId).status).toBe(status);
    }
  );

  it('не меняет другие заявки', () => {
    const a = createTripRequest(data());
    const b = createTripRequest(data());

    setTripRequestStatus(a.requestId, 'confirmed');

    expect(getTripRequestById(b.requestId).status).toBe('new');
  });

  it('для неизвестной заявки возвращает undefined', () => {
    expect(setTripRequestStatus('nope', 'confirmed')).toBeUndefined();
  });
});

describe('deleteTripRequest', () => {
  it('удаляет только указанную заявку', () => {
    const a = createTripRequest(data());
    const b = createTripRequest(data());

    deleteTripRequest(a.requestId);

    expect(getTripRequestById(a.requestId)).toBeUndefined();
    expect(getTripRequestById(b.requestId)).toBeDefined();
  });

  it('удаление неизвестной заявки не вызывает ошибку', () => {
    expect(() => deleteTripRequest('nope')).not.toThrow();
  });
});