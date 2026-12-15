import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelMyTrip, getMyTrips } from '../../src/api/trips';
import MyTrips, { STATUS_LABELS } from '../../src/components/MyTrips';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/api/trips', () => ({
  getMyTrips: vi.fn(),
  cancelMyTrip: vi.fn()
}));

vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));

function makeTrip(overrides = {}) {
  return {
    requestId: 1,
    status: 'new',
    startDate: '2027-01-10',
    endDate: '2027-01-17',
    travelers: 2,
    total: 150000,
    snapshot: {
      countryName: 'Италия',
      current: {
        label: 'Комфорт',
        carrier: { name: 'Аэрофлот' },
        stays: [
          {
            cityId: 1,
            cityName: 'Рим',
            nights: 4,
            hotel: { name: 'Hotel Roma', stars: 4 }
          }
        ],
        events: [{ title: 'Концерт' }, { title: 'Фестиваль' }]
      }
    },
    ...overrides
  };
}

beforeEach(() => {
  getMyTrips.mockReset();
  cancelMyTrip.mockReset();
  useAuth.mockReturnValue({ accessToken: 'tok' });
  getMyTrips.mockResolvedValue([makeTrip()]);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('STATUS_LABELS', () => {
  it.each([
    ['new', 'Новая'],
    ['confirmed', 'Подтверждена'],
    ['rejected', 'Отклонена'],
    ['cancelled', 'Отменена']
  ])('статус %s = %s', (status, label) => {
    expect(STATUS_LABELS[status]).toBe(label);
  });
});

describe('MyTrips: загрузка', () => {
  it('показывает заголовок', async () => {
    render(<MyTrips />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Мои туры' })
    ).toBeInTheDocument();

    await screen.findByText('Италия');
  });

  it('пока идёт загрузка, показывает подсказку', async () => {
    getMyTrips.mockReturnValue(new Promise(() => {}));

    render(<MyTrips />);

    expect(screen.getByText('Загружаем заявки...')).toBeInTheDocument();
  });

  it('после загрузки подсказка исчезает', async () => {
    render(<MyTrips />);

    await screen.findByText('Италия');

    expect(screen.queryByText('Загружаем заявки...')).toBeNull();
  });

  it('запрашивает заявки с токеном', async () => {
    render(<MyTrips />);

    await screen.findByText('Италия');

    expect(getMyTrips).toHaveBeenCalledWith('tok');
  });

  it('без токена не делает запрос', () => {
    useAuth.mockReturnValue({ accessToken: null });

    render(<MyTrips />);

    expect(getMyTrips).not.toHaveBeenCalled();
  });

  it('при пустом списке показывает сообщение', async () => {
    getMyTrips.mockResolvedValue([]);

    render(<MyTrips />);

    expect(
      await screen.findByText(
        'У вас пока нет заявок. Соберите тур в разделе «Туры».'
      )
    ).toBeInTheDocument();
  });

  it('при ошибке показывает её текст', async () => {
    getMyTrips.mockRejectedValue(new Error('Сервер недоступен'));

    render(<MyTrips />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Сервер недоступен'
    );
    expect(screen.queryByText('Загружаем заявки...')).toBeNull();
  });
});

describe('MyTrips: карточка заявки', () => {
  it('показывает страну', async () => {
    render(<MyTrips />);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Италия' })
    ).toBeInTheDocument();
  });

  it('без снимка тура показывает «Тур»', async () => {
    getMyTrips.mockResolvedValue([makeTrip({ snapshot: null })]);

    render(<MyTrips />);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Тур' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Перелёт/)).toBeNull();
  });

  it('показывает даты, число человек и вариант', async () => {
    const { container } = render(<MyTrips />);

    await screen.findByText('Италия');

    const meta = container.querySelector('.ct-meta').textContent;

    expect(meta).toMatch(/10\sянв/);
    expect(meta).toMatch(/17\sянв/);
    expect(meta).toMatch(/2\sчел\./);
    expect(meta).toContain('вариант «Комфорт»');
  });

  it('без варианта показывает пустые кавычки', async () => {
    getMyTrips.mockResolvedValue([
      makeTrip({ snapshot: { countryName: 'Италия' } })
    ]);

    const { container } = render(<MyTrips />);

    await screen.findByText('Италия');

    expect(container.querySelector('.ct-meta').textContent).toContain(
      'вариант «»'
    );
  });

  it('показывает перевозчика', async () => {
    render(<MyTrips />);

    expect(await screen.findByText('Перелёт: Аэрофлот')).toBeInTheDocument();
  });

  it('показывает проживание', async () => {
    render(<MyTrips />);

    expect(
      await screen.findByText('Рим, 4 ноч. — Hotel Roma (4★)')
    ).toBeInTheDocument();
  });

  it('показывает события', async () => {
    render(<MyTrips />);

    expect(
      await screen.findByText('События: Концерт, Фестиваль')
    ).toBeInTheDocument();
  });

  it('без событий строки событий нет', async () => {
    const trip = makeTrip();

    trip.snapshot.current.events = [];

    getMyTrips.mockResolvedValue([trip]);

    render(<MyTrips />);

    await screen.findByText('Италия');

    expect(screen.queryByText(/События:/)).toBeNull();
  });

  it('показывает итоговую цену', async () => {
    const { container } = render(<MyTrips />);

    await screen.findByText('Италия');

    expect(container.querySelector('.ct-price').textContent).toMatch(
      /150\s000\s₽/
    );
  });

  it.each([
    ['new', 'Новая'],
    ['confirmed', 'Подтверждена'],
    ['rejected', 'Отклонена'],
    ['cancelled', 'Отменена']
  ])('статус %s отображается как «%s»', async (status, label) => {
    getMyTrips.mockResolvedValue([makeTrip({ status })]);

    const { container } = render(<MyTrips />);

    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(container.querySelector('.ct-status')).toHaveClass(
      `ct-status-${status}`
    );
  });

  it('неизвестный статус показывается как есть', async () => {
    getMyTrips.mockResolvedValue([makeTrip({ status: 'paused' })]);

    render(<MyTrips />);

    expect(await screen.findByText('paused')).toBeInTheDocument();
  });

  it('показывает несколько заявок', async () => {
    getMyTrips.mockResolvedValue([
      makeTrip({ requestId: 1 }),
      makeTrip({ requestId: 2 }),
      makeTrip({ requestId: 3 })
    ]);

    render(<MyTrips />);

    await waitFor(() =>
      expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
    );
  });
});

describe('MyTrips: отмена заявки', () => {
  it('кнопка отмены есть только у новых заявок', async () => {
    getMyTrips.mockResolvedValue([
      makeTrip({ requestId: 1, status: 'new' }),
      makeTrip({ requestId: 2, status: 'confirmed' }),
      makeTrip({ requestId: 3, status: 'cancelled' })
    ]);

    render(<MyTrips />);

    await waitFor(() =>
      expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
    );

    expect(screen.getAllByRole('button', { name: 'Отменить заявку' })).toHaveLength(
      1
    );
  });

  it('без подтверждения заявка не отменяется', async () => {
    const user = userEvent.setup();

    window.confirm.mockReturnValue(false);

    render(<MyTrips />);

    await user.click(
      await screen.findByRole('button', { name: 'Отменить заявку' })
    );

    expect(window.confirm).toHaveBeenCalledWith('Отменить заявку?');
    expect(cancelMyTrip).not.toHaveBeenCalled();
  });

  it('после подтверждения отменяет и перезагружает список', async () => {
    const user = userEvent.setup();

    cancelMyTrip.mockResolvedValue({});
    getMyTrips
      .mockResolvedValueOnce([makeTrip()])
      .mockResolvedValueOnce([makeTrip({ status: 'cancelled' })]);

    render(<MyTrips />);

    await user.click(
      await screen.findByRole('button', { name: 'Отменить заявку' })
    );

    expect(cancelMyTrip).toHaveBeenCalledWith({ token: 'tok', requestId: 1 });

    expect(await screen.findByText('Отменена')).toBeInTheDocument();
    expect(getMyTrips).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Отменить заявку' })).toBeNull();
  });

  it('при ошибке отмены показывает сообщение', async () => {
    const user = userEvent.setup();

    cancelMyTrip.mockRejectedValue(new Error('Заявку нельзя отменить'));

    render(<MyTrips />);

    await user.click(
      await screen.findByRole('button', { name: 'Отменить заявку' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Заявку нельзя отменить'
    );
  });
});