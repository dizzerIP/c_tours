import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiRequest } from '../../src/api/client';

function respond({ ok = true, status = 200, json = {} } = {}) {
  return {
    ok,
    status,
    json:
      json instanceof Error
        ? vi.fn().mockRejectedValue(json)
        : vi.fn().mockResolvedValue(json)
  };
}

let fetchMock;

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(respond({ json: { data: 1 } }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiRequest: формирование запроса', () => {
  it('добавляет префикс /api/v1', async () => {
    await apiRequest('/travel/events');

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/travel/events');
  });

  it('по умолчанию использует GET', async () => {
    await apiRequest('/x');

    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
  });

  it('отправляет только Accept без тела и токена', async () => {
    await apiRequest('/x');

    const options = fetchMock.mock.calls[0][1];

    expect(options.headers).toEqual({ Accept: 'application/json' });
    expect(options.body).toBeUndefined();
  });

  it('использует credentials same-origin', async () => {
    await apiRequest('/x');

    expect(fetchMock.mock.calls[0][1].credentials).toBe('same-origin');
  });

  it('сериализует тело и ставит Content-Type', async () => {
    await apiRequest('/x', { method: 'POST', body: { a: 1, b: 'в' } });

    const options = fetchMock.mock.calls[0][1];

    expect(options.method).toBe('POST');
    expect(options.body).toBe(JSON.stringify({ a: 1, b: 'в' }));
    expect(options.headers['Content-Type']).toBe('application/json');
  });

  it('пустой объект тоже отправляется как тело', async () => {
    await apiRequest('/x', { method: 'POST', body: {} });

    expect(fetchMock.mock.calls[0][1].body).toBe('{}');
  });

  it('null отправляется как тело', async () => {
    await apiRequest('/x', { method: 'POST', body: null });

    expect(fetchMock.mock.calls[0][1].body).toBe('null');
  });

  it('добавляет заголовок Authorization при токене', async () => {
    await apiRequest('/x', { token: 'abc' });

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer abc');
  });

  it('без токена заголовка Authorization нет', async () => {
    await apiRequest('/x', { token: '' });

    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty(
      'Authorization'
    );
  });

  it('передаёт signal', async () => {
    const controller = new AbortController();

    await apiRequest('/x', { signal: controller.signal });

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it.each(['PATCH', 'DELETE', 'PUT'])('поддерживает метод %s', async (method) => {
    await apiRequest('/x', { method });

    expect(fetchMock.mock.calls[0][1].method).toBe(method);
  });
});

describe('apiRequest: ответ', () => {
  it('возвращает полный payload при успехе', async () => {
    fetchMock.mockResolvedValue(respond({ json: { data: [1, 2], meta: 5 } }));

    await expect(apiRequest('/x')).resolves.toEqual({
      data: [1, 2],
      meta: 5
    });
  });

  it('при ошибке бросает Error с сообщением сервера', async () => {
    fetchMock.mockResolvedValue(
      respond({
        ok: false,
        status: 400,
        json: { error: { message: 'Плохой запрос', code: 'BAD' } }
      })
    );

    const error = await apiRequest('/x').catch((e) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Плохой запрос');
    expect(error.status).toBe(400);
    expect(error.code).toBe('BAD');
  });

  it.each([401, 403, 404, 409, 422, 500])(
    'сохраняет статус %i в ошибке',
    async (status) => {
      fetchMock.mockResolvedValue(
        respond({ ok: false, status, json: { error: { message: 'm' } } })
      );

      await expect(apiRequest('/x')).rejects.toMatchObject({ status });
    }
  );

  it('без тела ошибки использует сообщение по умолчанию', async () => {
    fetchMock.mockResolvedValue(
      respond({ ok: false, status: 500, json: new Error('bad json') })
    );

    const error = await apiRequest('/x').catch((e) => e);

    expect(error.message).toBe('Ошибка запроса: HTTP 500');
    expect(error.status).toBe(500);
    expect(error.code).toBeUndefined();
  });

  it('без поля error использует сообщение по умолчанию', async () => {
    fetchMock.mockResolvedValue(
      respond({ ok: false, status: 404, json: { message: 'нет' } })
    );

    await expect(apiRequest('/x')).rejects.toThrow('Ошибка запроса: HTTP 404');
  });

  it('при ответе null с кодом 200 бросает ошибку', async () => {
    fetchMock.mockResolvedValue(respond({ json: null }));

    await expect(apiRequest('/x')).rejects.toThrow(
      'Сервер вернул некорректный ответ'
    );
  });

  it('при невалидном JSON с кодом 200 бросает ошибку', async () => {
    fetchMock.mockResolvedValue(respond({ json: new Error('bad json') }));

    await expect(apiRequest('/x')).rejects.toThrow(
      'Сервер вернул некорректный ответ'
    );
  });

  it('пробрасывает сетевую ошибку', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiRequest('/x')).rejects.toThrow('Failed to fetch');
  });
});

describe('apiGet', () => {
  it('всегда использует GET', async () => {
    await apiGet('/cities', { method: 'POST' });

    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
  });

  it('передаёт токен', async () => {
    await apiGet('/cities', { token: 't' });

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer t');
  });

  it('работает без параметров', async () => {
    await expect(apiGet('/cities')).resolves.toEqual({ data: 1 });
  });
});