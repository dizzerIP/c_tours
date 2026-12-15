import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPackages } from '../../src/api/travel';
import DealsPage from '../../src/pages/DealsPage';

vi.mock('../../src/api/travel', () => ({ getPackages: vi.fn() }));

function deal(id, season) {
  return {
    packageId: id,
    title: `Тур ${id}`,
    countryName: 'Страна',
    season,
    days: 5,
    price: 1000,
    discountPercent: 0,
    includes: []
  };
}

const deals = [deal(1, 'зима'), deal(2, 'лето'), deal(3, 'зима'), deal(4, '')];

function renderPage() {
  return render(
    <MemoryRouter>
      <DealsPage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  getPackages.mockReset();
  getPackages.mockResolvedValue(deals);
});

describe('DealsPage', () => {
  it('показывает заголовок страницы', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Акции' })
    ).toBeInTheDocument();

    await screen.findByText('Тур 1');
  });

  it('показывает подсказку во время загрузки', () => {
    getPackages.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByText('Загружаем предложения...')).toBeInTheDocument();
  });

  it('после загрузки показывает все туры', async () => {
    renderPage();

    expect(await screen.findByText('Тур 1')).toBeInTheDocument();
    expect(screen.getByText('Тур 2')).toBeInTheDocument();
    expect(screen.getByText('Тур 3')).toBeInTheDocument();
    expect(screen.getByText('Тур 4')).toBeInTheDocument();
    expect(screen.queryByText('Загружаем предложения...')).toBeNull();
  });

  it('при пустом списке показывает сообщение', async () => {
    getPackages.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText('Предложений пока нет.')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('при ошибке показывает текст ошибки без сообщения о пустом списке', async () => {
    getPackages.mockRejectedValue(new Error('Сервер недоступен'));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Сервер недоступен'
    );
    expect(screen.queryByText('Предложений пока нет.')).toBeNull();
  });
});

describe('DealsPage: фильтр по сезонам', () => {
  it('строит вкладки из уникальных сезонов', async () => {
    renderPage();

    await screen.findByText('Тур 1');

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Все сезоны',
      'зима',
      'лето'
    ]);
  });

  it('вначале выбрана вкладка «Все сезоны»', async () => {
    renderPage();

    await screen.findByText('Тур 1');

    expect(screen.getByRole('tab', { name: 'Все сезоны' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: 'зима' })).toHaveAttribute(
      'aria-selected',
      'false'
    );
  });

  it('фильтрует туры по сезону', async () => {
    const user = userEvent.setup();

    renderPage();

    await screen.findByText('Тур 1');
    await user.click(screen.getByRole('tab', { name: 'зима' }));

    expect(screen.getByText('Тур 1')).toBeInTheDocument();
    expect(screen.getByText('Тур 3')).toBeInTheDocument();
    expect(screen.queryByText('Тур 2')).toBeNull();
    expect(screen.queryByText('Тур 4')).toBeNull();
    expect(screen.getByRole('tab', { name: 'зима' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: 'зима' })).toHaveClass('ct-tab-active');
  });

  it('«Все сезоны» сбрасывает фильтр', async () => {
    const user = userEvent.setup();

    renderPage();

    await screen.findByText('Тур 1');
    await user.click(screen.getByRole('tab', { name: 'лето' }));

    expect(screen.queryByText('Тур 1')).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Все сезоны' }));

    expect(screen.getByText('Тур 1')).toBeInTheDocument();
    expect(screen.getByText('Тур 4')).toBeInTheDocument();
  });

  it('если сезонов нет, вкладок нет', async () => {
    getPackages.mockResolvedValue([deal(1, ''), deal(2, undefined)]);

    renderPage();

    await screen.findByText('Тур 1');

    expect(screen.queryByRole('tablist')).toBeNull();
  });
});