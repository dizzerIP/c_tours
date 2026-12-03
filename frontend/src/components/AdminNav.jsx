import { NavLink } from 'react-router-dom';

const links = [
  ['/admin/events', 'События'],
  ['/admin/hotels', 'Отели'],
  ['/admin/carriers', 'Перевозчики'],
  ['/admin/packages', 'Готовые туры'],
  ['/admin/requests', 'Заявки'],
  ['/admin/countries', 'Страны'],
  ['/admin/cities', 'Города']
];

export default function AdminNav() {
  return (
    <nav className="ct-tabs" aria-label="Разделы настроек">
      {links.map(([to, label]) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            isActive ? 'ct-tab ct-tab-active' : 'ct-tab'
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}