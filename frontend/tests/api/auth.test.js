import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/api/client';
import {
  getMyProfile,
  logoutSession,
  refreshSession,
  register,
  sendOtp,
  sendRegisterOtp,
  verifyOtp
} from '../../src/api/auth';

vi.mock('../../src/api/client', () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ data: 'DATA' });
});

describe('sendOtp', () => {
  it('отправляет телефон', async () => {
    await sendOtp('+79991234567');

    expect(apiRequest).toHaveBeenCalledWith('/auth/otp/send', {
      method: 'POST',
      body: { phone: '+79991234567' }
    });
  });

  it('возвращает data', async () => {
    await expect(sendOtp('+79991234567')).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('fail'));

    await expect(sendOtp('+79991234567')).rejects.toThrow('fail');
  });
});

describe('verifyOtp', () => {
  it('отправляет телефон и код', async () => {
    await verifyOtp('+79991234567', '123456');

    expect(apiRequest).toHaveBeenCalledWith('/auth/otp/verify', {
      method: 'POST',
      body: { phone: '+79991234567', code: '123456' }
    });
  });

  it('возвращает data', async () => {
    await expect(verifyOtp('+7', '1')).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('Неверный код'));

    await expect(verifyOtp('+7', '1')).rejects.toThrow('Неверный код');
  });
});

describe('getMyProfile', () => {
  it('передаёт токен', async () => {
    await getMyProfile('tok');

    expect(apiRequest).toHaveBeenCalledWith('/users/me', { token: 'tok' });
  });

  it('возвращает data', async () => {
    await expect(getMyProfile('tok')).resolves.toBe('DATA');
  });
});

describe('refreshSession', () => {
  it('отправляет POST на /auth/refresh', async () => {
    await refreshSession();

    expect(apiRequest).toHaveBeenCalledWith('/auth/refresh', {
      method: 'POST',
      body: {}
    });
  });

  it('возвращает data', async () => {
    await expect(refreshSession()).resolves.toBe('DATA');
  });

  it('объединяет одновременные вызовы в один запрос', async () => {
    const first = refreshSession();
    const second = refreshSession();

    expect(first).toBe(second);

    await first;

    expect(apiRequest).toHaveBeenCalledTimes(1);
  });

  it('после завершения делает новый запрос', async () => {
    await refreshSession();
    await refreshSession();

    expect(apiRequest).toHaveBeenCalledTimes(2);
  });

  it('после ошибки позволяет повторить запрос', async () => {
    apiRequest.mockRejectedValueOnce(new Error('expired'));

    await expect(refreshSession()).rejects.toThrow('expired');
    await expect(refreshSession()).resolves.toBe('DATA');

    expect(apiRequest).toHaveBeenCalledTimes(2);
  });
});

describe('logoutSession', () => {
  it('отправляет POST на /auth/logout', async () => {
    await logoutSession();

    expect(apiRequest).toHaveBeenCalledWith('/auth/logout', {
      method: 'POST',
      body: {}
    });
  });

  it('ничего не возвращает', async () => {
    await expect(logoutSession()).resolves.toBeUndefined();
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('fail'));

    await expect(logoutSession()).rejects.toThrow('fail');
  });
});

describe('sendRegisterOtp', () => {
  it('отправляет телефон', async () => {
    await sendRegisterOtp('+79991234567');

    expect(apiRequest).toHaveBeenCalledWith('/auth/register/send', {
      method: 'POST',
      body: { phone: '+79991234567' }
    });
  });

  it('возвращает data', async () => {
    await expect(sendRegisterOtp('+7')).resolves.toBe('DATA');
  });
});

describe('register', () => {
  const payload = { phone: '+79991234567', code: '1', fullName: 'Иван' };

  it('отправляет данные регистрации', async () => {
    await register(payload);

    expect(apiRequest).toHaveBeenCalledWith('/auth/register', {
      method: 'POST',
      body: payload
    });
  });

  it('возвращает data', async () => {
    await expect(register(payload)).resolves.toBe('DATA');
  });

  it('пробрасывает ошибку', async () => {
    apiRequest.mockRejectedValue(new Error('exists'));

    await expect(register(payload)).rejects.toThrow('exists');
  });
});