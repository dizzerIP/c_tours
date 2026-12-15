import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import {
  getDestinations,
  getEvents,
  getPackages,
  requestQuote
} from '../../src/api/travel';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe.each([
  ['getEvents', getEvents, '/travel/events'],
  ['getPackages', getPackages, '/travel/packages'],
  ['getDestinations', getDestinations, '/travel/destinations']
])('%s', (_name, fn, path) => {
  it('запрашивает нужный адрес', async () => {
    await fn();

    expect(apiRequest).toHaveBeenCalledTimes(1);
    expect(apiRequest).toHaveBeenCalledWith(path);
  });

  it('возвращает поле data', async () => {
    await expect(fn()).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('fail'));

    await expect(fn()).rejects.toThrow('fail');
  });
});

describe('requestQuote', () => {
  const payload = { packageId: 3, nights: 7, travelers: 2 };

  it('отправляет POST с данными', async () => {
    await requestQuote(payload);

    expect(apiRequest).toHaveBeenCalledWith('/travel/quote', {
      method: 'POST',
      body: payload
    });
  });

  it('возвращает поле data', async () => {
    await expect(requestQuote(payload)).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('fail'));

    await expect(requestQuote(payload)).rejects.toThrow('fail');
  });
});