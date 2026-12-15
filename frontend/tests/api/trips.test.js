import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import {
  cancelMyTrip,
  createTripRequest,
  getAdminRequests,
  getMyTrips,
  updateRequestStatus
} from '../../src/api/trips';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe('createTripRequest', () => {
  const payload = { destinationId: 1, nights: 5 };

  it('отправляет POST с данными и токеном', async () => {
    await createTripRequest({ token: 't', payload });

    expect(apiRequest).toHaveBeenCalledWith('/trips', {
      method: 'POST',
      token: 't',
      body: payload
    });
  });

  it('возвращает data', async () => {
    await expect(createTripRequest({ token: 't', payload })).resolves.toBe(
      'DATA'
    );
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('400'));

    await expect(createTripRequest({ token: 't', payload })).rejects.toThrow(
      '400'
    );
  });
});

describe('getMyTrips', () => {
  it('запрашивает /trips/my с токеном', async () => {
    await getMyTrips('t');

    expect(apiRequest).toHaveBeenCalledWith('/trips/my', { token: 't' });
  });

  it('возвращает data', async () => {
    await expect(getMyTrips('t')).resolves.toBe('DATA');
  });
});

describe('cancelMyTrip', () => {
  it('отправляет PATCH на отмену', async () => {
    await cancelMyTrip({ token: 't', requestId: 4 });

    expect(apiRequest).toHaveBeenCalledWith('/trips/my/4/cancel', {
      method: 'PATCH',
      token: 't'
    });
  });

  it('возвращает data', async () => {
    await expect(cancelMyTrip({ token: 't', requestId: 4 })).resolves.toBe(
      'DATA'
    );
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('409'));

    await expect(cancelMyTrip({ token: 't', requestId: 4 })).rejects.toThrow(
      '409'
    );
  });
});

describe('getAdminRequests', () => {
  it('запрашивает /trips/admin с токеном', async () => {
    await getAdminRequests('t');

    expect(apiRequest).toHaveBeenCalledWith('/trips/admin', { token: 't' });
  });

  it('возвращает data', async () => {
    await expect(getAdminRequests('t')).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('403'));

    await expect(getAdminRequests('t')).rejects.toThrow('403');
  });
});

describe('updateRequestStatus', () => {
  it.each(['confirmed', 'rejected', 'cancelled'])(
    'отправляет статус %s',
    async (status) => {
      await updateRequestStatus({ token: 't', requestId: 8, status });

      expect(apiRequest).toHaveBeenCalledWith('/trips/admin/8/status', {
        method: 'PATCH',
        token: 't',
        body: { status }
      });
    }
  );

  it('возвращает data', async () => {
    await expect(
      updateRequestStatus({ token: 't', requestId: 1, status: 'confirmed' })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('404'));

    await expect(
      updateRequestStatus({ token: 't', requestId: 1, status: 'x' })
    ).rejects.toThrow('404');
  });
});