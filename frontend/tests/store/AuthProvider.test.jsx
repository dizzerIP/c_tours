import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logoutSession, refreshSession } from '../../src/api/auth';
import { updateMyProfile } from '../../src/api/users';
import AuthProvider from '../../src/store/AuthProvider';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/api/auth', () => ({
  refreshSession: vi.fn(),
  logoutSession: vi.fn()
}));

vi.mock('../../src/api/users', () => ({
  updateMyProfile: vi.fn()
}));

const RESTORE_ERROR =
  'Не удалось восстановить вход. Проверьте подключение к серверу.';

function httpError(status) {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

function validData(overrides = {}) {
  return {
    accessToken: 'tok',
    user: {
      userId: 1,
      fullName: 'Иван Петров',
      email: 'a@b.ru',
      phone: '+79991234567',
      role: 'user'
    },
    expiresInSeconds: 900,
    ...overrides
  };
}

function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

async function setup() {
  const hook = renderHook(() => useAuth(), { wrapper: AuthProvider });

  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

  return hook;
}

async function login(result, data = validData()) {
  await act(async () => {
    await result.current.completeLogin(data);
  });
}

beforeEach(() => {
  refreshSession.mockReset();
  logoutSession.mockReset();
  updateMyProfile.mockReset();

  refreshSession.mockRejectedValue(httpError(401));
  logoutSession.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AuthProvider: отображение', () => {
  it('рисует дочерние элементы', async () => {
    render(
      <AuthProvider>
        <span>содержимое</span>
      </AuthProvider>
    );

    expect(screen.getByText('содержимое')).toBeInTheDocument();

    await waitFor(() => expect(refreshSession).toHaveBeenCalled());
  });
});

describe('AuthProvider: восстановление сессии', () => {
  it('вначале идёт загрузка', async () => {
    refreshSession.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('успешное восстановление создаёт сессию', async () => {
    refreshSession.mockResolvedValue(validData());

    const { result } = await setup();

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.accessToken).toBe('tok');
    expect(result.current.user.userId).toBe(1);
    expect(result.current.sessionError).toBe('');
  });

  it('ответ 401 означает «не вошёл» без ошибки', async () => {
    const { result } = await setup();

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.accessToken).toBeNull();
    expect(result.current.sessionError).toBe('');
  });

  it.each([[500], [503], [undefined]])(
    'ошибка со статусом %p показывает сообщение',
    async (status) => {
      refreshSession.mockRejectedValue(
        status ? httpError(status) : new TypeError('Failed to fetch')
      );

      const { result } = await setup();

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.sessionError).toBe(RESTORE_ERROR);
    }
  );

  it.each([
    ['нет токена', { accessToken: '' }],
    ['нет пользователя', { user: null }],
    ['нет userId', { user: { fullName: 'x' } }],
    ['нулевой срок', { expiresInSeconds: 0 }],
    ['отрицательный срок', { expiresInSeconds: -5 }],
    ['срок строкой', { expiresInSeconds: '900' }],
    ['срок NaN', { expiresInSeconds: NaN }]
  ])('некорректный ответ (%s) не создаёт сессию', async (_name, patch) => {
    refreshSession.mockResolvedValue(validData(patch));

    const { result } = await setup();

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.sessionError).toBe(RESTORE_ERROR);
  });

  it('пустой ответ не создаёт сессию', async () => {
    refreshSession.mockResolvedValue(undefined);

    const { result } = await setup();

    expect(result.current.isAuthenticated).toBe(false);
  });

  it('вызывает refreshSession при монтировании', async () => {
    await setup();

    expect(refreshSession).toHaveBeenCalledTimes(1);
  });
});

describe('AuthProvider: вход', () => {
  it('completeLogin создаёт сессию', async () => {
    const { result } = await setup();

    await login(result);

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.accessToken).toBe('tok');
    expect(result.current.user.fullName).toBe('Иван Петров');
    expect(result.current.isLoading).toBe(false);
  });

  it('completeLogin сбрасывает прежнюю ошибку', async () => {
    refreshSession.mockRejectedValue(httpError(500));

    const { result } = await setup();

    expect(result.current.sessionError).toBe(RESTORE_ERROR);

    await login(result);

    expect(result.current.sessionError).toBe('');
  });

  it.each([
    [{ accessToken: '' }],
    [{ user: {} }],
    [{ expiresInSeconds: 0 }]
  ])('completeLogin отклоняет некорректные данные %#', async (patch) => {
    const { result } = await setup();

    let error;

    await act(async () => {
      try {
        await result.current.completeLogin(validData(patch));
      } catch (e) {
        error = e;
      }
    });

    expect(error.message).toBe('Некорректный ответ авторизации');
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('вход во время восстановления не перетирается его результатом', async () => {
    const pending = deferred();

    refreshSession.mockReturnValue(pending.promise);

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    await login(result, validData({ accessToken: 'A' }));

    expect(result.current.accessToken).toBe('A');
    expect(result.current.isLoading).toBe(false);

    await act(async () => {
      pending.resolve(validData({ accessToken: 'B' }));
    });

    expect(result.current.accessToken).toBe('A');
  });
});

describe('AuthProvider: выход', () => {
  it('logout завершает сессию', async () => {
    const { result } = await setup();

    await login(result);

    await act(async () => {
      await result.current.logout();
    });

    expect(logoutSession).toHaveBeenCalledTimes(1);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.sessionError).toBe('');
  });

  it('при ошибке сервера сессия сохраняется и показывается сообщение', async () => {
    logoutSession.mockRejectedValue(new Error('network'));

    const { result } = await setup();

    await login(result);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.sessionError).toBe(
      'Не удалось завершить сессию на сервере. Проверьте соединение и повторите выход.'
    );
  });

  it('повторный выход после ошибки очищает сообщение', async () => {
    logoutSession.mockRejectedValueOnce(new Error('network'));

    const { result } = await setup();

    await login(result);

    await act(async () => {
      await result.current.logout();
    });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.sessionError).toBe('');
  });
});

describe('AuthProvider: профиль', () => {
  it('без сессии updateProfile бросает ошибку', async () => {
    const { result } = await setup();

    let error;

    await act(async () => {
      try {
        await result.current.updateProfile({ fullName: 'Х', email: '' });
      } catch (e) {
        error = e;
      }
    });

    expect(error.message).toBe('Сессия не найдена. Войдите повторно.');
    expect(updateMyProfile).not.toHaveBeenCalled();
  });

  it('отправляет данные с токеном и обновляет пользователя', async () => {
    updateMyProfile.mockResolvedValue({
      fullName: 'Новое Имя',
      email: 'new@b.ru'
    });

    const { result } = await setup();

    await login(result);

    let returned;

    await act(async () => {
      returned = await result.current.updateProfile({
        fullName: 'Новое Имя',
        email: 'new@b.ru'
      });
    });

    expect(updateMyProfile).toHaveBeenCalledWith({
      token: 'tok',
      fullName: 'Новое Имя',
      email: 'new@b.ru'
    });
    expect(returned).toEqual({ fullName: 'Новое Имя', email: 'new@b.ru' });
    expect(result.current.user.fullName).toBe('Новое Имя');
    expect(result.current.user.email).toBe('new@b.ru');
  });

  it('сохраняет остальные поля пользователя', async () => {
    updateMyProfile.mockResolvedValue({ fullName: 'Н', email: '' });

    const { result } = await setup();

    await login(result);

    await act(async () => {
      await result.current.updateProfile({ fullName: 'Н', email: '' });
    });

    expect(result.current.user.userId).toBe(1);
    expect(result.current.user.role).toBe('user');
    expect(result.current.user.phone).toBe('+79991234567');
  });

  it('при ошибке сервера пользователь не меняется', async () => {
    updateMyProfile.mockRejectedValue(new Error('422'));

    const { result } = await setup();

    await login(result);

    let error;

    await act(async () => {
      try {
        await result.current.updateProfile({ fullName: 'Н', email: '' });
      } catch (e) {
        error = e;
      }
    });

    expect(error.message).toBe('422');
    expect(result.current.user.fullName).toBe('Иван Петров');
  });
});

describe('AuthProvider: обновление сессии', () => {
  it('при близком истечении запрашивает новый токен', async () => {
    const { result } = await setup();

    refreshSession.mockResolvedValueOnce(validData({ accessToken: 'NEW' }));

    await login(result, validData({ expiresInSeconds: 20 }));

    await waitFor(() => expect(result.current.accessToken).toBe('NEW'));

    expect(refreshSession).toHaveBeenCalledTimes(2);
  });

  it('при ответе 401 при обновлении сессия сбрасывается', async () => {
    const { result } = await setup();

    refreshSession.mockRejectedValueOnce(httpError(401));

    await login(result, validData({ expiresInSeconds: 20 }));

    await waitFor(() => expect(result.current.isAuthenticated).toBe(false));

    expect(result.current.sessionError).toBe(
      'Не удалось обновить сессию. Если вход завершился, войдите повторно.'
    );
  });

  it('при сетевой ошибке до истечения сессия остаётся', async () => {
    const { result } = await setup();

    refreshSession.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await login(result, validData({ expiresInSeconds: 20 }));

    await waitFor(() =>
      expect(result.current.sessionError).toBe(
        'Не удалось обновить сессию. Если вход завершился, войдите повторно.'
      )
    );

    expect(result.current.isAuthenticated).toBe(true);
  });

  it.each(['focus', 'online'])(
    'событие %s не обновляет сессию, пока до истечения больше 30 секунд',
    async (eventName) => {
      const { result } = await setup();

      await login(result);

      await act(async () => {
        window.dispatchEvent(new Event(eventName));
      });

      expect(refreshSession).toHaveBeenCalledTimes(1);
    }
  );

  it('при размонтировании снимает обработчики событий', async () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    const { result, unmount } = await setup();

    await login(result);

    unmount();

    expect(removeSpy).toHaveBeenCalledWith('focus', expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith('online', expect.any(Function));
  });
});