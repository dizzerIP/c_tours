import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import {
  changeUserRole,
  changeUserStatus,
  listUsers,
  removeRequest,
  removeUser
} from '../../src/api/adminManage';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe('listUsers', () => {
  it('запрашивает /admin/users с токеном', async () => {
    await listUsers('t');

    expect(apiRequest).toHaveBeenCalledWith('/admin/users', { token: 't' });
  });

  it('возвращает data', async () => {
    await expect(listUsers('t')).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('403'));

    await expect(listUsers('t')).rejects.toThrow('403');
  });
});

describe('changeUserRole', () => {
  it.each(['admin', 'user'])('отправляет роль %s', async (role) => {
    await changeUserRole({ token: 't', userId: 5, role });

    expect(apiRequest).toHaveBeenCalledWith('/admin/users/5/role', {
      method: 'PATCH',
      token: 't',
      body: { role }
    });
  });

  it('возвращает data', async () => {
    await expect(
      changeUserRole({ token: 't', userId: 1, role: 'admin' })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('400'));

    await expect(
      changeUserRole({ token: 't', userId: 1, role: 'x' })
    ).rejects.toThrow('400');
  });
});

describe('changeUserStatus', () => {
  it.each(['active', 'blocked'])('отправляет статус %s', async (status) => {
    await changeUserStatus({ token: 't', userId: 7, status });

    expect(apiRequest).toHaveBeenCalledWith('/admin/users/7/status', {
      method: 'PATCH',
      token: 't',
      body: { status }
    });
  });

  it('возвращает data', async () => {
    await expect(
      changeUserStatus({ token: 't', userId: 1, status: 'active' })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('404'));

    await expect(
      changeUserStatus({ token: 't', userId: 1, status: 'x' })
    ).rejects.toThrow('404');
  });
});

describe('removeUser', () => {
  it('отправляет DELETE', async () => {
    await removeUser({ token: 't', userId: 9 });

    expect(apiRequest).toHaveBeenCalledWith('/admin/users/9', {
      method: 'DELETE',
      token: 't'
    });
  });

  it('возвращает data', async () => {
    await expect(removeUser({ token: 't', userId: 9 })).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('409'));

    await expect(removeUser({ token: 't', userId: 9 })).rejects.toThrow('409');
  });
});

describe('removeRequest', () => {
  it('отправляет DELETE на /trips/admin/:id', async () => {
    await removeRequest({ token: 't', requestId: 12 });

    expect(apiRequest).toHaveBeenCalledWith('/trips/admin/12', {
      method: 'DELETE',
      token: 't'
    });
  });

  it('возвращает data', async () => {
    await expect(removeRequest({ token: 't', requestId: 1 })).resolves.toBe(
      'DATA'
    );
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('404'));

    await expect(removeRequest({ token: 't', requestId: 1 })).rejects.toThrow(
      '404'
    );
  });
});