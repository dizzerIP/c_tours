import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import EventCard from '../../src/components/EventCard';

const baseEvent = {
  eventId: 5,
  countryId: 2,
  title: 'Фестиваль огней',
  description: 'Описание события',
  cityName: 'Сочи',
  countryName: 'Россия',
  startsAt: '2027-03-10',
  endsAt: '2027-03-10',
  price: 1500,
  category: 'Музыка',
  imageUrl: '/event.jpg'
};

function renderCard(overrides = {}) {
  return render(
    <MemoryRouter>
      <ul>
        <EventCard event={{ ...baseEvent, ...overrides }} />
      </ul>
    </MemoryRouter>
  );
}

describe('EventCard', () => {
  it('показывает название в заголовке', () => {
    renderCard();

    expect(
      screen.getByRole('heading', { level: 3, name: 'Фестиваль огней' })
    ).toBeInTheDocument();
  });

  it('показывает описание', () => {
    renderCard();

    expect(screen.getByText('Описание события')).toBeInTheDocument();
  });

  it('показывает город и страну', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-meta').textContent).toContain(
      'Сочи, Россия'
    );
  });

  it('показывает день в плашке даты', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-chip strong').textContent).toBe('10');
  });

  it('показывает день без ведущего нуля', () => {
    const { container } = renderCard({ startsAt: '2027-03-01', endsAt: '2027-03-01' });

    expect(container.querySelector('.ct-chip strong').textContent).toBe('1');
  });

  it('показывает месяц в плашке даты', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-chip span').textContent).toMatch(/мар/);
  });

  it('для однодневного события не показывает диапазон', () => {
    const { container } = renderCard();

    expect(container.querySelector('.ct-meta').textContent).not.toContain('·');
  });

  it('для многодневного события показывает диапазон', () => {
    const { container } = renderCard({ endsAt: '2027-03-12' });

    expect(container.querySelector('.ct-meta').textContent).toMatch(
      /·\s10\sмар\.?\s–\s12\sмар/
    );
  });

  it('показывает цену', () => {
    renderCard({ price: 1500 });

    expect(screen.getByText(/1\s500\s₽/)).toBeInTheDocument();
  });

  it.each([[0], ['0'], [-1], [null], [undefined]])(
    'при цене %p показывает «Бесплатно»',
    (price) => {
      renderCard({ price });

      expect(screen.getByText('Бесплатно')).toBeInTheDocument();
    }
  );

  it('показывает категорию', () => {
    renderCard();

    expect(screen.getByText('Музыка')).toBeInTheDocument();
  });

  it('без категории её не показывает', () => {
    renderCard({ category: '' });

    expect(screen.queryByText('Музыка')).toBeNull();
  });

  it('рисует картинку', () => {
    const { container } = renderCard();

    expect(container.querySelector('img')).toHaveAttribute('src', '/event.jpg');
  });

  it('без картинки не рисует img', () => {
    const { container } = renderCard({ imageUrl: '' });

    expect(container.querySelector('img')).toBeNull();
  });

  it('ссылка ведёт в конструктор тура с параметрами', () => {
    renderCard();

    expect(
      screen.getByRole('link', { name: 'Собрать тур с этим событием' })
    ).toHaveAttribute('href', '/tours?country=2&event=5');
  });

  it('является элементом списка', () => {
    renderCard();

    expect(screen.getByRole('listitem')).toHaveClass('ct-card');
  });
});