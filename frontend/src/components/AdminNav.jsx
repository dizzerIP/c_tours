import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/admin/events', label: 'События' },
  { to: '/admin/hotels', label: 'Отели' },
  { to: '/admin/carriers', label: 'Перевозчики' },
  { to: '/admin/packages', label: 'Готовые туры' },
  { to: '/admin/requests', label: 'Заявки' },
  { to: '/admin/users', label: 'Аккаунты' }
];

export default function AdminNav() {
  return (
    <nav className="ct-tabs" aria-label="Разделы настроек">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            isActive ? 'ct-tab ct-tab-active' : 'ct-tab'
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}