import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDetails } from '../../src/api/catalog';
import DetailsDialog from '../../src/components/DetailsDialog';

vi.mock('../../src/api/catalog', () => ({ getDetails: vi.fn() }));

vi.mock('../../src/components/ReviewsBlock', async () => {
  const { createElement } = await import('react');

  return {
    default: (props) =>
      createElement(
        'button',
        { type: 'button', onClick: props.onChanged },
        `reviews:${props.type}:${props.id}`
      )
  };
});

const stats = { count: 3, average: 4.5 };

const hotel = {
  item: {
    name: 'Hotel Roma',
    cityName: 'Рим',
    stars: 4,
    pricePerNight: 8000,
    description: 'Уютный отель в центре.'
  },
  stats,
  photos: ['/a.jpg', '/b.jpg'],
  reviews: []
};

function carrier(overrides = {}) {
  return {
    item: {
      name: 'Аэрофлот',
      countryName: 'Италия',
      kind: 'air',
      tier: 'standard',
      price: 25000,
      description: ''
    },
    stats: { count: 0, average: 0 },
    photos: [],
    reviews: [],
    ...overrides
  };
}

function event(itemOverrides = {}) {
  return {
    item: {
      title: 'Фестиваль огней',
      cityName: 'Сочи',
      category: 'Музыка',
      isPermanent: false,
      startsAt: '2027-03-10',
      endsAt: '2027-03-10',
      price: 1500,
      ...itemOverrides
    },
    stats: { count: 0, average: 0 },
    photos: [],
    reviews: []
  };
}

let onClose;

function renderDialog(type = 'hotel', id = 5) {
  return render(<DetailsDialog type={type} id={id} onClose={onClose} />);
}

function fact(label) {
  return screen.getByText(label).parentElement.querySelector('dd').textContent;
}

beforeEach(() => {
  getDetails.mockReset();
  getDetails.mockResolvedValue(hotel);
  onClose = vi.fn();
});

describe('DetailsDialog: загрузка', () => {
  it('сначала показывает «Загрузка...»', async () => {
    getDetails.mockReturnValue(new Promise(() => {}));

    renderDialog();

    expect(screen.getByRole('heading', { name: 'Загрузка...' })).toBeInTheDocument();
  });

  it('запрашивает данные по типу и идентификатору', async () => {
    renderDialog('hotel', 5);

    await screen.findByText('Hotel Roma');

    expect(getDetails).toHaveBeenCalledWith('hotel', 5);
  });

  it('после загрузки показывает название', async () => {
    renderDialog();

    expect(await screen.findByRole('dialog', { name: 'Hotel Roma' })).toBeInTheDocument();
  });

  it('при ошибке показывает её текст', async () => {
    getDetails.mockRejectedValue(new Error('Не найдено'));

    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent('Не найдено');
    expect(screen.getByRole('heading', { name: 'Загрузка...' })).toBeInTheDocument();
  });

  it.each([
    ['hotel', 'Отель'],
    ['carrier', 'Перевозчик'],
    ['event', 'Событие']
  ])('для типа %s показывает метку «%s»', async (type, label) => {
    getDetails.mockResolvedValue(type === 'event' ? event() : type === 'carrier' ? carrier() : hotel);

    renderDialog(type, 1);

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it('для события использует поле title', async () => {
    getDetails.mockResolvedValue(event());

    renderDialog('event', 1);

    expect(await screen.findByRole('heading', { name: 'Фестиваль огней' })).toBeInTheDocument();
  });
});

describe('DetailsDialog: содержимое', () => {
  it('показывает рейтинг и число отзывов', async () => {
    const { container } = renderDialog();

    await screen.findByText('Hotel Roma');

    expect(container.querySelector('.ct-rating-line strong').textContent).toBe('4.5');
    expect(container.querySelector('.ct-rating-line .ct-meta').textContent).toBe('3 отзыва');
  });

  it('без отзывов рейтинг не показывается', async () => {
    getDetails.mockResolvedValue(carrier());

    const { container } = renderDialog('carrier', 1);

    await screen.findByText('Аэрофлот');

    expect(container.querySelector('.ct-rating-line')).toBeNull();
  });

  it('показывает галерею при наличии фото', async () => {
    renderDialog();

    await screen.findByText('Hotel Roma');

    expect(screen.getByRole('button', { name: 'Фото 2' })).toBeInTheDocument();
  });

  it('без фото галереи нет', async () => {
    getDetails.mockResolvedValue(carrier());

    const { container } = renderDialog('carrier', 1);

    await screen.findByText('Аэрофлот');

    expect(container.querySelector('.ct-gallery')).toBeNull();
  });

  it('показывает описание', async () => {
    renderDialog();

    expect(await screen.findByText('Уютный отель в центре.')).toBeInTheDocument();
  });

  it('без описания абзаца нет', async () => {
    getDetails.mockResolvedValue(carrier());

    const { container } = renderDialog('carrier', 1);

    await screen.findByText('Аэрофлот');

    expect(container.querySelector('.ct-modal > p')).toBeNull();
  });

  it('передаёт тип и идентификатор в блок отзывов', async () => {
    renderDialog('hotel', 5);

    expect(await screen.findByRole('button', { name: 'reviews:hotel:5' })).toBeInTheDocument();
  });

  it('обновление отзывов перезагружает данные', async () => {
    const user = userEvent.setup();

    renderDialog();

    await user.click(await screen.findByRole('button', { name: 'reviews:hotel:5' }));

    expect(getDetails).toHaveBeenCalledTimes(2);
  });
});

describe('DetailsDialog: характеристики отеля', () => {
  it('показывает город, категорию и цену за ночь', async () => {
    renderDialog();

    await screen.findByText('Hotel Roma');

    expect(fact('Город')).toBe('Рим');
    expect(fact('Категория')).toBe('4★');
    expect(fact('Цена за ночь')).toMatch(/8\s000\s₽/);
  });
});

describe('DetailsDialog: характеристики перевозчика', () => {
  it.each([
    ['air', 'Авиа'],
    ['train', 'Поезд'],
    ['bus', 'Автобус'],
    ['ship', 'Паром'],
    ['rocket', 'rocket']
  ])('вид транспорта %s отображается как «%s»', async (kind, label) => {
    const data = carrier();

    data.item.kind = kind;

    getDetails.mockResolvedValue(data);

    renderDialog('carrier', 1);

    await screen.findByText('Аэрофлот');

    expect(fact('Транспорт')).toBe(label);
  });

  it.each([
    ['budget', 'Бюджетный'],
    ['standard', 'Комфорт'],
    ['premium', 'Премиум'],
    ['vip', 'vip']
  ])('класс %s отображается как «%s»', async (tier, label) => {
    const data = carrier();

    data.item.tier = tier;

    getDetails.mockResolvedValue(data);

    renderDialog('carrier', 1);

    await screen.findByText('Аэрофлот');

    expect(fact('Класс')).toBe(label);
  });

  it('показывает страну и цену', async () => {
    getDetails.mockResolvedValue(carrier());

    renderDialog('carrier', 1);

    await screen.findByText('Аэрофлот');

    expect(fact('Страна назначения')).toBe('Италия');
    expect(fact('Цена на человека')).toMatch(/25\s000\s₽/);
  });
});

describe('DetailsDialog: характеристики события', () => {
  it('однодневное событие показывает одну дату', async () => {
    getDetails.mockResolvedValue(event());

    renderDialog('event', 1);

    await screen.findByText('Фестиваль огней');

    expect(fact('Даты')).toMatch(/10\sмар/);
    expect(fact('Даты')).not.toContain('–');
  });

  it('многодневное событие показывает диапазон', async () => {
    getDetails.mockResolvedValue(event({ endsAt: '2027-03-12' }));

    renderDialog('event', 1);

    await screen.findByText('Фестиваль огней');

    expect(fact('Даты')).toMatch(/10\sмар.*–.*12\sмар/);
  });

  it('постоянное событие идёт круглый год', async () => {
    getDetails.mockResolvedValue(event({ isPermanent: true }));

    renderDialog('event', 1);

    await screen.findByText('Фестиваль огней');

    expect(fact('Даты')).toBe('Круглый год');
  });

  it('без категории показывает прочерк', async () => {
    getDetails.mockResolvedValue(event({ category: '' }));

    renderDialog('event', 1);

    await screen.findByText('Фестиваль огней');

    expect(fact('Категория')).toBe('—');
  });

  it('показывает город и цену', async () => {
    getDetails.mockResolvedValue(event());

    renderDialog('event', 1);

    await screen.findByText('Фестиваль огней');

    expect(fact('Город')).toBe('Сочи');
    expect(fact('Цена за человека')).toMatch(/1\s500\s₽/);
  });
});

describe('DetailsDialog: закрытие', () => {
  it('кнопка «Закрыть» вызывает onClose', async () => {
    const user = userEvent.setup();

    renderDialog();

    await user.click(await screen.findByRole('button', { name: 'Закрыть' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('клавиша Escape вызывает onClose', async () => {
    renderDialog();

    await screen.findByText('Hotel Roma');

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('другая клавиша не закрывает окно', async () => {
    renderDialog();

    await screen.findByText('Hotel Roma');

    fireEvent.keyDown(window, { key: 'Enter' });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('клик по фону закрывает окно', async () => {
    renderDialog();

    await screen.findByText('Hotel Roma');

    fireEvent.click(screen.getByRole('dialog'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('клик внутри окна его не закрывает', async () => {
    renderDialog();

    fireEvent.click(await screen.findByRole('heading', { name: 'Hotel Roma' }));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('после размонтирования Escape не вызывает onClose', async () => {
    const { unmount } = renderDialog();

    await screen.findByText('Hotel Roma');

    unmount();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
  });
});