import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import DealCard from '../../src/components/DealCard';

const baseDeal = {
  packageId: 7,
  title: 'Отдых в Египте',
  countryName: 'Египет',
  season: 'зима',
  days: 7,
  price: 100000,
  discountPercent: 10,
  includes: ['Перелёт', 'Отель', 'Питание', 'Экскурсии'],
  transport: 'Самолёт',
  imageUrl: '/egypt.jpg'
};

function renderCard(overrides = {}) {
  return render(
    <MemoryRouter>
      <ul>
        <DealCard deal={{ ...baseDeal, ...overrides }} />
      </ul>
    </MemoryRouter>
  );
}

describe('DealCard: основные данные', () => {
  it('показывает название', () => {
    renderCard();

    expect(
      screen.getByRole('heading', { level: 3, name: 'Отдых в Египте' })
    ).toBeInTheDocument();
  });

  it('показывает страну, сезон и длительность', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-meta').textContent).toBe(
      'Египет · зима · 7 дн.'
    );
  });

  it('без сезона не показывает его', () => {
    const { container } = renderCard({ season: '' });

    expect(container.querySelector('.ct-meta').textContent).toBe(
      'Египет · 7 дн.'
    );
  });

  it('рисует картинку с alt из названия', () => {
    renderCard();

    expect(screen.getByAltText('Отдых в Египте')).toHaveAttribute(
      'src',
      '/egypt.jpg'
    );
  });

  it('без картинки не рисует img', () => {
    const { container } = renderCard({ imageUrl: '' });

    expect(container.querySelector('img')).toBeNull();
  });

  it('показывает транспорт', () => {
    renderCard();

    expect(screen.getByText('Самолёт')).toBeInTheDocument();
    expect(screen.getByText('Как добираются')).toBeInTheDocument();
  });

  it('без транспорта блок не показывается', () => {
    renderCard({ transport: '' });

    expect(screen.queryByText('Как добираются')).toBeNull();
  });

  it('показывает подпись «на человека»', () => {
    renderCard();

    expect(screen.getByText('на человека')).toBeInTheDocument();
  });

  it('ссылка «Подробнее» ведёт на страницу тура', () => {
    renderCard();

    expect(screen.getByRole('link', { name: 'Подробнее' })).toHaveAttribute(
      'href',
      '/deals/7'
    );
  });
});

describe('DealCard: цена и скидка', () => {
  it('со скидкой показывает старую и итоговую цену', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-price-old').textContent).toMatch(
      /100\s000\s₽/
    );
    expect(container.querySelector('.ct-price').textContent).toMatch(
      /90\s000\s₽/
    );
  });

  it('со скидкой показывает значок скидки', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-sale-badge').textContent).toMatch(/10%/);
  });

  it('со скидкой добавляет класс ct-price-sale', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-price')).toHaveClass('ct-price-sale');
  });

  it('без скидки нет старой цены и значка', () => {
    const { container } = renderCard({ discountPercent: 0 });

    expect(container.querySelector('.ct-price-old')).toBeNull();
    expect(container.querySelector('.ct-sale-badge')).toBeNull();
    expect(container.querySelector('.ct-price')).not.toHaveClass(
      'ct-price-sale'
    );
  });

  it('без скидки показывает полную цену', () => {
    const { container } = renderCard({ discountPercent: 0 });

    expect(container.querySelector('.ct-price').textContent).toMatch(
      /100\s000\s₽/
    );
  });

  it.each([[undefined], [null], ['abc'], [NaN], [-5]])(
    'скидка %p считается отсутствующей',
    (discountPercent) => {
      const { container } = renderCard({ discountPercent });

      expect(container.querySelector('.ct-sale-badge')).toBeNull();
    }
  );

  it('принимает скидку строкой', () => {
    const { container } = renderCard({ discountPercent: '25' });

    expect(container.querySelector('.ct-price').textContent).toMatch(
      /75\s000\s₽/
    );
  });

  it.each([
    [999, 15, /849\s₽/],
    [1005, 50, /503\s₽/],
    [2000, 100, /^0\s₽/],
    [50000, 1, /49\s500\s₽/]
  ])('цена %i со скидкой %i%% округляется', (price, discountPercent, pattern) => {
    const { container } = renderCard({ price, discountPercent });

    expect(container.querySelector('.ct-price').textContent).toMatch(pattern);
  });

  it.fails('BUG №31: скидка больше 100% не даёт отрицательную цену', () => {
    const { container } = renderCard({ discountPercent: 150 });

    expect(container.querySelector('.ct-price').textContent).not.toMatch(/[-−]/);
  });
});

describe('DealCard: список «включено»', () => {
  const items = (container) =>
    Array.from(container.querySelectorAll('.ct-checks li')).map(
      (li) => li.textContent
    );

  it('показывает не больше трёх пунктов', () => {
    const { container } = renderCard();

    expect(items(container)).toEqual(['Перелёт', 'Отель', 'Питание']);
  });

  it('принимает строку с переносами', () => {
    const { container } = renderCard({ includes: 'Перелёт\nОтель' });

    expect(items(container)).toEqual(['Перелёт', 'Отель']);
  });

  it('убирает пустые строки и пробелы', () => {
    const { container } = renderCard({ includes: '  Перелёт  \n\n  \nОтель' });

    expect(items(container)).toEqual(['Перелёт', 'Отель']);
  });

  it.each([[undefined], [null], [''], [[]], [['', '  ']]])(
    'при includes = %p список не рисуется',
    (includes) => {
      const { container } = renderCard({ includes });

      expect(container.querySelector('.ct-checks')).toBeNull();
    }
  );
});