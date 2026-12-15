import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import AdminNav from '../../src/components/AdminNav';

const TABS = [
  ['События', '/admin/events'],
  ['Отели', '/admin/hotels'],
  ['Перевозчики', '/admin/carriers'],
  ['Готовые туры', '/admin/packages'],
  ['Заявки', '/admin/requests'],
  ['Аккаунты', '/admin/users']
];

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminNav />
    </MemoryRouter>
  );
}

describe('AdminNav', () => {
  it('имеет подпись навигации', () => {
    renderAt('/');

    expect(
      screen.getByRole('navigation', { name: 'Разделы настроек' })
    ).toBeInTheDocument();
  });

  it('содержит шесть ссылок', () => {
    renderAt('/');

    expect(screen.getAllByRole('link')).toHaveLength(6);
  });

  it('сохраняет порядок вкладок', () => {
    renderAt('/');

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      TABS.map(([label]) => label)
    );
  });

  it.each(TABS)('ссылка «%s» ведёт на %s', (label, href) => {
    renderAt('/');

    expect(screen.getByRole('link', { name: label })).toHaveAttribute(
      'href',
      href
    );
  });

  it.each(TABS)('на странице «%s» (%s) активна только эта вкладка', (label, href) => {
    renderAt(href);

    screen.getAllByRole('link').forEach((link) => {
      const isActive = link.textContent === label;

      expect(link.classList.contains('ct-tab-active')).toBe(isActive);
    });
  });

  it('на вложенном адресе остаётся активной родительская вкладка', () => {
    renderAt('/admin/events/5');

    expect(screen.getByRole('link', { name: 'События' })).toHaveClass(
      'ct-tab-active'
    );
  });

  it('на посторонней странице нет активных вкладок', () => {
    renderAt('/profile');

    screen.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveClass('ct-tab-active');
    });
  });

  it('все вкладки имеют базовый класс ct-tab', () => {
    renderAt('/admin/hotels');

    screen.getAllByRole('link').forEach((link) => {
      expect(link).toHaveClass('ct-tab');
    });
  });
});