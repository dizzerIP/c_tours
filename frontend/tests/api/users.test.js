import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import { getMyProfile, updateMyProfile } from '../../src/api/users';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe('getMyProfile', () => {
  it('запрашивает /users/me с токеном', async () => {
    await getMyProfile('t');

    expect(apiRequest).toHaveBeenCalledWith('/users/me', { token: 't' });
  });

  it('возвращает data', async () => {
    await expect(getMyProfile('t')).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('401'));

    await expect(getMyProfile('t')).rejects.toThrow('401');
  });
});

describe('updateMyProfile', () => {
  it('отправляет PATCH с именем и почтой', async () => {
    await updateMyProfile({
      token: 't',
      fullName: 'Иван Петров',
      email: 'a@b.ru',
      role: 'admin'
    });

    expect(apiRequest).toHaveBeenCalledWith('/users/me', {
      method: 'PATCH',
      token: 't',
      body: { fullName: 'Иван Петров', email: 'a@b.ru' }
    });
  });

  it('возвращает data', async () => {
    await expect(
      updateMyProfile({ token: 't', fullName: 'И', email: '' })
    ).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('422'));

    await expect(
      updateMyProfile({ token: 't', fullName: '', email: '' })
    ).rejects.toThrow('422');
  });
});