import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyTripsPage from '../../src/pages/MyTripsPage';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));

vi.mock('../../src/components/MyTrips', async () => {
  const { createElement } = await import('react');

  return { default: () => createElement('div', null, 'my-trips-component') };
});

beforeEach(() => {
  useAuth.mockReset();
});

describe('MyTripsPage', () => {
  it('для гостя просит войти', () => {
    useAuth.mockReturnValue({ isAuthenticated: false });

    render(<MyTripsPage />);

    expect(
      screen.getByText('Войдите в аккаунт, чтобы увидеть свои заявки.')
    ).toBeInTheDocument();
  });

  it('для гостя не показывает список заявок', () => {
    useAuth.mockReturnValue({ isAuthenticated: false });

    render(<MyTripsPage />);

    expect(screen.queryByText('my-trips-component')).toBeNull();
  });

  it('для вошедшего показывает список заявок', () => {
    useAuth.mockReturnValue({ isAuthenticated: true });

    render(<MyTripsPage />);

    expect(screen.getByText('my-trips-component')).toBeInTheDocument();
  });

  it('для вошедшего не показывает просьбу войти', () => {
    useAuth.mockReturnValue({ isAuthenticated: true });

    render(<MyTripsPage />);

    expect(
      screen.queryByText('Войдите в аккаунт, чтобы увидеть свои заявки.')
    ).toBeNull();
  });

  it.each([[false], [true]])(
    'при isAuthenticated=%s рисует обёртку страницы',
    (isAuthenticated) => {
      useAuth.mockReturnValue({ isAuthenticated });

      const { container } = render(<MyTripsPage />);

      expect(container.querySelector('.ct-page')).not.toBeNull();
    }
  );

  it('гость видит блок ct-empty', () => {
    useAuth.mockReturnValue({ isAuthenticated: false });

    const { container } = render(<MyTripsPage />);

    expect(container.querySelector('.ct-empty')).not.toBeNull();
  });
});