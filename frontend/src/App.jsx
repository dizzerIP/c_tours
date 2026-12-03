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

  const displayName = user?.fullName || 'Профиль';
  const initial = displayName.trim().charAt(0).toUpperCase();

  return (
    <div className="ct-app">
      <header className="ct-header">
        <div className="ct-container ct-header-inner">
          <NavLink className="ct-logo" to="/">
            c<span>.</span>tours
          </NavLink>

          <nav className="ct-nav" aria-label="Основная навигация">
            <NavLink to="/" end>
              Главная
            </NavLink>

            <NavLink to="/deals">
              Акции
            </NavLink>

            <NavLink to="/tours">
              Туры
            </NavLink>
          </nav>

          <div className="ct-user">
            {isAuthenticated ? (
              <>
                {user?.role === 'admin' && (
                  <Link className="ct-admin-link" to="/admin/events">
                    Настройки
                  </Link>
                )}

                <Link className="ct-user-link" to="/profile">
                  <span className="ct-avatar" aria-hidden="true">
                    {initial}
                  </span>

                  {displayName}
                </Link>

                <span className="ct-divider" aria-hidden="true" />

                <LogoutButton onConfirm={logout} />
              </>
            ) : (
              <Link className="ct-btn" to="/login">
                Войти
              </Link>
            )}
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
              страна, города, события, перевозчик и отель. Стоимость
              считается сразу.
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
              три варианта поездки: бюджетный, комфорт и премиум.
            </p>
          </div>
        </div>

        <div className="ct-container ct-footer-bottom">
          Учебный проект системы управления туристическим бизнесом
        </div>
      </footer>
    </div>
  );
}