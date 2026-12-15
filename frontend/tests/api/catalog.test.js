import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import {
  deleteReview,
  getDetails,
  postReview,
  requestPackage
} from '../../src/api/catalog';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe('getDetails', () => {
  it.each([
    ['hotel', 5, '/catalog/details/hotel/5'],
    ['carrier', 1, '/catalog/details/carrier/1'],
    ['package', 12, '/catalog/details/package/12'],
    ['event', '7', '/catalog/details/event/7']
  ])('getDetails(%s, %s)', async (type, id, path) => {
    await getDetails(type, id);

    expect(apiRequest).toHaveBeenCalledWith(path);
  });

  it('возвращает data', async () => {
    await expect(getDetails('hotel', 1)).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('404'));

    await expect(getDetails('hotel', 1)).rejects.toThrow('404');
  });
});

describe('postReview', () => {
  it('отправляет только нужные поля', async () => {
    await postReview({
      token: 't',
      type: 'hotel',
      id: 3,
      rating: 5,
      text: 'Отлично',
      extra: 'лишнее'
    });

    expect(apiRequest).toHaveBeenCalledWith('/catalog/reviews', {
      method: 'POST',
      token: 't',
      body: { type: 'hotel', id: 3, rating: 5, text: 'Отлично' }
    });
  });

  it('возвращает data', async () => {
    await expect(
      postReview({ token: 't', type: 'hotel', id: 1, rating: 4, text: 'x' })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('401'));

    await expect(postReview({ token: '' })).rejects.toThrow('401');
  });
});

describe('deleteReview', () => {
  it('отправляет DELETE с токеном', async () => {
    await deleteReview({ token: 't', reviewId: 7 });

    expect(apiRequest).toHaveBeenCalledWith('/catalog/reviews/7', {
      method: 'DELETE',
      token: 't'
    });
  });

  it('возвращает data', async () => {
    await expect(deleteReview({ token: 't', reviewId: 1 })).resolves.toBe(
      'DATA'
    );
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('403'));

    await expect(deleteReview({ token: 't', reviewId: 1 })).rejects.toThrow(
      '403'
    );
  });
});

describe('requestPackage', () => {
  const args = {
    token: 't',
    packageId: 9,
    startDate: '2027-01-10',
    travelers: 2,
    contact: { phone: '+79991234567' }
  };

  it('отправляет заявку на готовый тур', async () => {
    await requestPackage(args);

    expect(apiRequest).toHaveBeenCalledWith('/catalog/packages/9/request', {
      method: 'POST',
      token: 't',
      body: {
        startDate: '2027-01-10',
        travelers: 2,
        contact: { phone: '+79991234567' }
      }
    });
  });

  it('возвращает data', async () => {
    await expect(requestPackage(args)).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('400'));

    await expect(requestPackage(args)).rejects.toThrow('400');
  });
});