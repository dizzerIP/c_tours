import { renderHook } from '@testing-library/react';
import { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../../src/store/authContext';
import { useAuth } from '../../src/store/useAuth';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AuthContext', () => {
  it('по умолчанию равен null', () => {
    const { result } = renderHook(() => useContext(AuthContext));

    expect(result.current).toBeNull();
  });
});

describe('useAuth', () => {
  it('вне провайдера бросает понятную ошибку', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth должен использоваться внутри AuthProvider'
    );
  });

  it('внутри провайдера возвращает значение контекста', () => {
    const value = { user: { userId: 1 }, isAuthenticated: true };

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
      )
    });

    expect(result.current).toBe(value);
  });

  it('отражает смену значения контекста', () => {
    let value = { isAuthenticated: false };

    const wrapper = ({ children }) => (
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );

    const { result, rerender } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(false);

    value = { isAuthenticated: true };
    rerender();

    expect(result.current.isAuthenticated).toBe(true);
  });
});