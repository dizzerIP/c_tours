import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { useAuth } from '../src/store/useAuth';

vi.mock('../src/store/useAuth', () => ({ useAuth: vi.fn() }));

vi.mock('../src/routes/AppRoutes', async () => {
  const { createElement } = await import('react');

  return { default: () => createElement('div', null, 'routes-stub') };
});

let logout;

function setAuth(value = {}) {
  useAuth.mockReturnValue({
    user: null,
    isAuthenticated: false,
    logout,
    sessionError: '',
    ...value
  });
}

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

const mainNav = () =>
  screen.getByRole('navigation', { name: 'Основная навигация' });

beforeEach(() => {
  logout = vi.fn().mockResolvedValue(undefined);
  setAuth();
});

describe('App: каркас', () => {
  it('показывает логотип со ссылкой на главную', () => {
    renderApp();

    expect(screen.getByRole('link', { name: 'c.tours' })).toHaveAttribute('href', '/');
  });

  it('показывает содержимое маршрутов', () => {
    renderApp();

    expect(screen.getByText('routes-stub')).toBeInTheDocument();
  });

  it('показывает три основные ссылки', () => {
    renderApp();

    const nav = within(mainNav());

    expect(nav.getByRole('link', { name: 'Главная' })).toHaveAttribute('href', '/');
    expect(nav.getByRole('link', { name: 'Акции' })).toHaveAttribute('href', '/deals');
    expect(nav.getByRole('link', { name: 'Туры' })).toHaveAttribute('href', '/tours');
  });

  it('показывает подвал со ссылками на разделы', () => {
    renderApp();

    const footer = screen.getByRole('contentinfo');

    expect(within(footer).getByRole('link', { name: 'Собрать тур' })).toHaveAttribute(
      'href',
      '/tours'
    );
    expect(within(footer).getByRole('heading', { name: 'Как это работает' })).toBeInTheDocument();
  });

  it('отмечает активную вкладку', () => {
    renderApp('/deals');

    const nav = within(mainNav());

    expect(nav.getByRole('link', { name: 'Акции' })).toHaveClass('active');
    expect(nav.getByRole('link', { name: 'Главная' })).not.toHaveClass('active');
  });

  it('«Главная» активна только на корневом адресе', () => {
    renderApp('/');

    expect(
      within(mainNav()).getByRole('link', { name: 'Главная' })
    ).toHaveClass('active');
  });
});

describe('App: сообщение о сессии', () => {
  it('показывает ошибку сессии', () => {
    setAuth({ sessionError: 'Не удалось восстановить вход.' });

    renderApp();

    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось восстановить вход.');
  });

  it('без ошибки сообщение не показывается', () => {
    renderApp();

    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('App: гость', () => {
  it('показывает «Войти» и «Регистрация»', () => {
    renderApp();

    expect(screen.getByRole('link', { name: 'Войти' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Регистрация' })).toHaveAttribute(
      'href',
      '/register'
    );
  });

  it('не показывает профиль, настройки и выход', () => {
    renderApp();

    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Настройки' })).toBeNull();
  });
});

describe('App: вошедший пользователь', () => {
  const user = { fullName: 'Иван Петров', role: 'user' };

  it('показывает имя со ссылкой на профиль', () => {
    setAuth({ isAuthenticated: true, user });

    renderApp();

    expect(screen.getByRole('link', { name: 'Иван Петров' })).toHaveAttribute(
      'href',
      '/profile'
    );
    expect(screen.queryByRole('link', { name: 'Войти' })).toBeNull();
  });

  it('показывает первую заглавную букву имени', () => {
    setAuth({ isAuthenticated: true, user: { fullName: 'иван', role: 'user' } });

    const { container } = renderApp();

    expect(container.querySelector('.ct-avatar').textContent).toBe('И');
  });

  it('без имени показывает «Профиль»', () => {
    setAuth({ isAuthenticated: true, user: { role: 'user' } });

    const { container } = renderApp();

    expect(screen.getByRole('link', { name: 'Профиль' })).toBeInTheDocument();
    expect(container.querySelector('.ct-avatar').textContent).toBe('П');
  });

  it('обычному пользователю «Настройки» не показываются', () => {
    setAuth({ isAuthenticated: true, user });

    renderApp();

    expect(screen.queryByRole('link', { name: 'Настройки' })).toBeNull();
  });

  it('администратору показывается ссылка «Настройки»', () => {
    setAuth({ isAuthenticated: true, user: { ...user, role: 'admin' } });

    renderApp();

    expect(screen.getByRole('link', { name: 'Настройки' })).toHaveAttribute(
      'href',
      '/admin/events'
    );
  });

  it('выход вызывает logout после подтверждения', async () => {
    const u = userEvent.setup();

    setAuth({ isAuthenticated: true, user });

    renderApp();

    await u.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(logout).not.toHaveBeenCalled();

    await u.click(screen.getByRole('button', { name: 'Да, выйти' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });
});

describe('App: мобильное меню', () => {
  const burger = (name = 'Открыть меню') => screen.getByRole('button', { name });

  it('вначале меню закрыто', () => {
    const { container } = renderApp();

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
    expect(burger()).toHaveAttribute('aria-controls', 'ct-menu');
    expect(container.querySelector('#ct-menu')).not.toHaveClass('ct-menu-open');
  });

  it('кнопка открывает меню', async () => {
    const user = userEvent.setup();

    const { container } = renderApp();

    await user.click(burger());

    expect(burger('Закрыть меню')).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('#ct-menu')).toHaveClass('ct-menu-open');
  });

  it('повторный клик закрывает меню', async () => {
    const user = userEvent.setup();

    renderApp();

    await user.click(burger());
    await user.click(burger('Закрыть меню'));

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('клавиша Escape закрывает меню', async () => {
    const user = userEvent.setup();

    renderApp();

    await user.click(burger());

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('другие клавиши меню не закрывают', async () => {
    const user = userEvent.setup();

    renderApp();

    await user.click(burger());

    fireEvent.keyDown(window, { key: 'Enter' });

    expect(burger('Закрыть меню')).toHaveAttribute('aria-expanded', 'true');
  });

  it('при закрытом меню Escape ничего не меняет', () => {
    renderApp();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('клик по ссылке закрывает меню', async () => {
    const user = userEvent.setup();

    renderApp();

    await user.click(burger());
    await user.click(within(mainNav()).getByRole('link', { name: 'Акции' }));

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('клик по логотипу закрывает меню', async () => {
    const user = userEvent.setup();

    renderApp();

    await user.click(burger());
    await user.click(screen.getByRole('link', { name: 'c.tours' }));

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('подтверждение выхода закрывает меню', async () => {
    const user = userEvent.setup();

    setAuth({ isAuthenticated: true, user: { fullName: 'Иван', role: 'user' } });

    renderApp();

    await user.click(burger());
    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    await user.click(screen.getByRole('button', { name: 'Да, выйти' }));

    expect(burger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('при размонтировании снимает обработчик клавиш', async () => {
    const user = userEvent.setup();

    const removeSpy = vi.spyOn(window, 'removeEventListener');

    const { unmount } = renderApp();

    await user.click(burger());

    unmount();

    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

    removeSpy.mockRestore();
  });
});