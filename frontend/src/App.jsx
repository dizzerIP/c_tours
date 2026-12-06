import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

import AppRoutes from './routes/AppRoutes';
import LogoutButton from './components/LogoutButton';
import { useAuth } from './store/useAuth';

export default function App() {
  const {
    user,
    isAuthenticated,
    logout,
    sessionError
  } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);

  const displayName = user?.fullName || 'Профиль';
  const initial = displayName.trim().charAt(0).toUpperCase();

  function closeMenu() {
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    function handleKey(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <div className="ct-app">
      <header className="ct-header">
        <div className="ct-container ct-header-inner">
          <NavLink className="ct-logo" to="/" onClick={closeMenu}>
            c<span>.</span>tours
          </NavLink>

          <button
          
            className="ct-burger"
            type="button"
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={menuOpen}
            aria-controls="ct-menu"
            onClick={() => {
              setMenuOpen((current) => !current);
            }}
          >
            <span />
            <span />
            <span />
          </button>

          <div
            id="ct-menu"
            className={menuOpen ? 'ct-menu ct-menu-open' : 'ct-menu'}
          >
            <nav className="ct-nav" aria-label="Основная навигация">
              <NavLink to="/" end onClick={closeMenu}>
                Главная
              </NavLink>

              <NavLink to="/deals" onClick={closeMenu}>
                Акции
              </NavLink>

              <NavLink to="/tours" onClick={closeMenu}>
                Туры
              </NavLink>
            </nav>

            <div className="ct-user">
              {isAuthenticated ? (
                <>
                  {user?.role === 'admin' && (
                    <Link
                      className="ct-admin-link"
                      to="/admin/events"
                      onClick={closeMenu}
                    >
                      Настройки
                    </Link>
                  )}

                  <Link
                    className="ct-user-link"
                    to="/profile"
                    onClick={closeMenu}
                  >
                    <span className="ct-avatar" aria-hidden="true">
                      {initial}
                    </span>

                    {displayName}
                  </Link>

                  <span className="ct-divider" aria-hidden="true" />

                  <LogoutButton
                    onConfirm={() => {
                      closeMenu();

                      return logout();
                    }}
                  />
                </>
              ) : (
                <>
                  <Link
                    className="ct-btn ct-btn-ghost ct-btn-small"
                    to="/login"
                    onClick={closeMenu}
                  >
                    Войти
                  </Link>

                  <Link
                    className="ct-btn ct-btn-small"
                    to="/register"
                    onClick={closeMenu}
                  >
                    Регистрация
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="ct-main">
        <div className="ct-container">
          {sessionError && (
            <p className="ct-alert" role="alert">
              {sessionError}
            </p>
          )}

          <AppRoutes />
        </div>
      </main>

      <footer className="ct-footer">
        <div className="ct-container ct-footer-inner">
          <div>
            <h3>c.tours</h3>

            <p>
              Сервис, где путешествие собирается из готовых элементов:
              страна, города, события, перевозчик и отель.
            </p>
          </div>

          <div>
            <h3>Разделы</h3>

            <ul>
              <li><Link to="/">Главная</Link></li>
              <li><Link to="/deals">Акции</Link></li>
              <li><Link to="/tours">Собрать тур</Link></li>
            </ul>
          </div>

          <div>
            <h3>Как это работает</h3>

            <p>
              Выберите страну и города, добавьте события и сравните
              три варианта поездки: бюджетный, стандарт и премиум.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}