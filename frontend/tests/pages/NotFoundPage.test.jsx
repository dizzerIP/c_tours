import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import NotFoundPage from '../../src/pages/NotFoundPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <NotFoundPage />
    </MemoryRouter>
  );
}

describe('NotFoundPage', () => {
  it('показывает код 404', () => {
    renderPage();

    expect(screen.getByText('404')).toBeInTheDocument();
  });

  it('показывает заголовок', () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })
    ).toBeInTheDocument();
  });

  it('показывает пояснение', () => {
    renderPage();

    expect(
      screen.getByText('Такой страницы нет или она была перемещена.')
    ).toBeInTheDocument();
  });

  it('ссылка «На главную» ведёт на корень сайта', () => {
    renderPage();

    expect(screen.getByRole('link', { name: 'На главную' })).toHaveAttribute(
      'href',
      '/'
    );
  });

  it('содержит обёртку страницы', () => {
    const { container } = renderPage();

    expect(container.querySelector('.ct-page')).not.toBeNull();
  });
});