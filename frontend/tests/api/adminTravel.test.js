import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import {
  createEntity,
  deleteEntity,
  getAdminMeta,
  listEntity,
  updateEntity
} from '../../src/api/adminTravel';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

const ENTITIES = ['events', 'hotels', 'carriers', 'packages'];

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe('getAdminMeta', () => {
  it('запрашивает /admin/travel/meta', async () => {
    await getAdminMeta('t');

    expect(apiRequest).toHaveBeenCalledWith('/admin/travel/meta', {
      token: 't'
    });
  });

  it('возвращает data', async () => {
    await expect(getAdminMeta('t')).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('403'));

    await expect(getAdminMeta('t')).rejects.toThrow('403');
  });
});

describe('listEntity', () => {
  it.each(ENTITIES)('запрашивает список %s', async (entity) => {
    await listEntity({ token: 't', entity });

    expect(apiRequest).toHaveBeenCalledWith(`/admin/travel/${entity}`, {
      token: 't'
    });
  });

  it('возвращает data', async () => {
    await expect(listEntity({ token: 't', entity: 'hotels' })).resolves.toBe(
      'DATA'
    );
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('500'));

    await expect(
      listEntity({ token: 't', entity: 'hotels' })
    ).rejects.toThrow('500');
  });
});

describe('createEntity', () => {
  const values = { name: 'Отель', stars: 4 };

  it.each(ENTITIES)('отправляет POST для %s', async (entity) => {
    await createEntity({ token: 't', entity, values });

    expect(apiRequest).toHaveBeenCalledWith(`/admin/travel/${entity}`, {
      method: 'POST',
      token: 't',
      body: values
    });
  });

  it('возвращает data', async () => {
    await expect(
      createEntity({ token: 't', entity: 'hotels', values })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('400'));

    await expect(
      createEntity({ token: 't', entity: 'hotels', values })
    ).rejects.toThrow('400');
  });
});

describe('updateEntity', () => {
  const values = { name: 'Новое' };

  it.each(ENTITIES)('отправляет PATCH для %s', async (entity) => {
    await updateEntity({ token: 't', entity, id: 4, values });

    expect(apiRequest).toHaveBeenCalledWith(`/admin/travel/${entity}/4`, {
      method: 'PATCH',
      token: 't',
      body: values
    });
  });

  it('возвращает data', async () => {
    await expect(
      updateEntity({ token: 't', entity: 'events', id: 1, values })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('404'));

    await expect(
      updateEntity({ token: 't', entity: 'events', id: 1, values })
    ).rejects.toThrow('404');
  });
});

describe('deleteEntity', () => {
  it.each(ENTITIES)('отправляет DELETE для %s', async (entity) => {
    await deleteEntity({ token: 't', entity, id: 8 });

    expect(apiRequest).toHaveBeenCalledWith(`/admin/travel/${entity}/8`, {
      method: 'DELETE',
      token: 't'
    });
  });

  it('ничего не возвращает', async () => {
    await expect(
      deleteEntity({ token: 't', entity: 'hotels', id: 1 })
    ).resolves.toBeUndefined();
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('409'));

    await expect(
      deleteEntity({ token: 't', entity: 'hotels', id: 1 })
    ).rejects.toThrow('409');
  });
});