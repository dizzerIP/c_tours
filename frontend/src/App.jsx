import { NavLink } from 'react-router-dom';

import AppRoutes from './routes/AppRoutes';
import LogoutButton from './components/LogoutButton';
import { useAuth } from './store/useAuth';

import './styles/travel.css';

export default function App() {
  const {
    user,
    isAuthenticated,
    logout,
    sessionError
  } = useAuth();

  return (
    <div className="app">
      <header className="site-header">
        <div className="header-inner">
          <NavLink className="brand" to="/">
            c.tours
          </NavLink>

          <nav
            className="navigation"
            aria-label="Основная навигация"
          >
            <NavLink to="/" end>
              Главная
            </NavLink>

            <NavLink to="/deals">
              Акции
            </NavLink>

            <NavLink to="/tours">
              Туры
            </NavLink>

            {isAuthenticated ? (
              <div className="nav-user">
                {user?.role === 'admin' && (
                  <NavLink to="/admin/cities">
                    Администрирование
                  </NavLink>
                )}

                <NavLink to="/profile">
                  {user.fullName || 'Профиль'}
                </NavLink>

                <LogoutButton onConfirm={logout} />
              </div>
            ) : (
              <NavLink to="/login">
                Войти
              </NavLink>
            )}
          </nav>
        </div>
      </header>

      <main className="container">
        {sessionError && (
          <p className="form-error" role="alert">
            {sessionError}
          </p>
        )}

        <AppRoutes />
      </main>

      <footer className="site-footer">
        c.tours — проект системы управления туристическим бизнесом
      </footer>
    </div>
  );
}