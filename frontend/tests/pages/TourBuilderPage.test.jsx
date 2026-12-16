import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDestinations, requestQuote } from '../../src/api/travel';
import { createTripRequest } from '../../src/api/trips';
import TourBuilderPage from '../../src/pages/TourBuilderPage';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/api/travel', () => ({
  getDestinations: vi.fn(),
  requestQuote: vi.fn()
}));

vi.mock('../../src/api/trips', () => ({ createTripRequest: vi.fn() }));

vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));

vi.mock('../../src/components/Select', () => import('../helpers/stubSelect'));
vi.mock('../../src/components/DatePicker', () => import('../helpers/stubDatePicker'));

vi.mock('../../src/components/DetailsDialog', async () => {
  const { createElement } = await import('react');

  return {
    default: ({ type, id, onClose }) =>
      createElement(
        'div',
        { role: 'dialog', 'aria-label': 'details' },
        createElement('span', null, `details:${type}:${id}`),
        createElement('button', { type: 'button', onClick: onClose }, 'close-details')
      )
  };
});

const events = {
  concert: {
    eventId: 'e1',
    cityId: 'rome',
    title: 'Концерт',
    startsAt: '2027-01-16',
    endsAt: '2027-01-17',
    price: 3000,
    isPermanent: false
  },
  museum: {
    eventId: 'e2',
    cityId: 'rome',
    title: 'Музей',
    startsAt: '2020-01-01',
    endsAt: '2099-12-31',
    price: 0,
    isPermanent: true
  },
  expo: {
    eventId: 'e3',
    cityId: 'rome',
    title: 'Выставка',
    startsAt: '2027-06-01',
    endsAt: '2027-06-05',
    price: 500,
    isPermanent: false
  },
  oneDay: {
    eventId: 'e4',
    cityId: 'rome',
    title: 'Салют',
    startsAt: '2027-01-16',
    endsAt: '2027-01-16',
    price: 100,
    isPermanent: false
  }
};

const destinations = [
  {
    countryId: 'italy',
    nameRu: 'Италия',
    cities: [
      {
        cityId: 'rome',
        nameRu: 'Рим',
        events: [events.concert, events.museum, events.expo, events.oneDay]
      },
      { cityId: 'milan', nameRu: 'Милан', events: [] }
    ]
  },
  {
    countryId: 'france',
    nameRu: 'Франция',
    cities: [{ cityId: 'paris', nameRu: 'Париж', events: [] }]
  }
];

function makeQuote(seasonOverrides = {}) {
  return {
    variants: [
      {
        tier: 'budget',
        label: 'Бюджетный',
        totals: { total: 100000, perPerson: 50000 },
        carrier: { name: 'Аэрофлот' },
        stays: [{ hotel: { stars: 3 } }]
      },
      {
        tier: 'standard',
        label: 'Комфорт',
        totals: { total: 150000, perPerson: 75000 },
        carrier: { name: 'Победа' },
        stays: [{ hotel: { stars: 4 } }, { hotel: { stars: 3 } }]
      },
      {
        tier: 'premium',
        label: 'Премиум',
        totals: { total: 250000, perPerson: 125000 },
        carrier: { name: 'Ямал' },
        stays: [{ hotel: { stars: 5 } }]
      }
    ],
    current: {
      label: 'Комфорт',
      carrier: {
        carrierId: 'car1',
        name: 'Победа',
        description: 'Прямой рейс',
        cost: 60000
      },
      stays: [
        {
          cityId: 'rome',
          cityName: 'Рим',
          nights: 3,
          arrive: '2027-01-15',
          depart: '2027-01-18',
          hotel: { hotelId: 'h1', name: 'Hotel Roma', stars: 4 },
          cost: 45000
        }
      ],
      events: [{ eventId: 'e1' }],
      totals: { transport: 60000, events: 3000, total: 150000, perPerson: 75000 }
    },
    options: {
      carriers: [
        { carrierId: 'car1', name: 'Победа', price: 30000 },
        { carrierId: 'car2', name: 'Аэрофлот', price: 40000 }
      ],
      hotelsByCity: {
        rome: [
          { hotelId: 'h1', name: 'Hotel Roma', stars: 4, pricePerNight: 8000 },
          { hotelId: 'h2', name: 'Hotel Nile', stars: 3, pricePerNight: 5000 }
        ]
      }
    },
    meta: {
      startDate: '2027-01-15',
      endDate: '2027-01-18',
      nights: 3,
      season: {
        id: 'regular',
        label: 'Обычный сезон',
        hotelFactor: 1,
        transportFactor: 1,
        ...seasonOverrides
      }
    }
  };
}

const guest = { accessToken: null, isAuthenticated: false, user: null };

const member = {
  accessToken: 'tok',
  isAuthenticated: true,
  user: { fullName: 'Иван Петров', phoneNumber: '+79991234567' }
};

function renderPage(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/tours${search}`]}>
      <Routes>
        <Route path="/tours" element={<TourBuilderPage />} />
        <Route path="/login" element={<div>login-page</div>} />
        <Route path="/my-trips" element={<div>my-trips-page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

const ready = () => screen.findByLabelText('Страна');

async function pickCountry(user, id = 'italy') {
  await user.selectOptions(await ready(), id);
}

async function pickRome(user) {
  await pickCountry(user);
  await user.click(screen.getByRole('checkbox', { name: 'Рим' }));
  await screen.findByText('Итого');
}

const stepperOf = (name) => within(screen.getByRole('group', { name }));

const eventBox = (title) => screen.getByRole('checkbox', { name: new RegExp(title) });

const lastPayload = () => requestQuote.mock.calls[requestQuote.mock.calls.length - 1][0];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 0, 1, 12, 0, 0));

  [getDestinations, requestQuote, createTripRequest].forEach((fn) => fn.mockReset());

  useAuth.mockReturnValue(guest);
  getDestinations.mockResolvedValue(destinations);
  requestQuote.mockResolvedValue(makeQuote());
  createTripRequest.mockResolvedValue({});
});

afterEach(() => {
  vi.useRealTimers();
});

describe('TourBuilderPage: загрузка', () => {
  it('показывает заголовок страницы', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Соберите свой тур' })
    ).toBeInTheDocument();

    await ready();
  });

  it('пока идёт загрузка, показывает подсказку', () => {
    getDestinations.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByText('Загружаем направления...')).toBeInTheDocument();
  });

  it('при ошибке показывает её текст и не рисует конструктор', async () => {
    getDestinations.mockRejectedValue(new Error('Сервер недоступен'));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
    expect(screen.queryByLabelText('Страна')).toBeNull();
  });

  it('без направлений показывает сообщение', async () => {
    getDestinations.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText(/Направления пока недоступны/)).toBeInTheDocument();
  });

  it('предлагает страны', async () => {
    renderPage();

    const select = await ready();

    expect(Array.from(select.options).map((option) => option.text)).toEqual([
      'Выберите страну',
      'Италия',
      'Франция'
    ]);
  });

  it('до выбора страны показывает подсказку и не запрашивает цену', async () => {
    renderPage();

    await ready();

    expect(screen.getByText(/Сначала выберите страну/)).toBeInTheDocument();
    expect(screen.getByText(/Выберите страну, дату и хотя бы один город/)).toBeInTheDocument();
    expect(requestQuote).not.toHaveBeenCalled();
  });
});

describe('TourBuilderPage: параметры адреса', () => {
  it.each([
    ['?travelers=5', 5],
    ['?travelers=1', 1],
    ['?travelers=10', 10],
    ['?travelers=0', 2],
    ['?travelers=11', 2],
    ['?travelers=abc', 2],
    ['?travelers=2.5', 2],
    ['', 2]
  ])('адрес "%s" даёт %s путешественников', async (search, expected) => {
    renderPage(search);

    await ready();

    expect(stepperOf('Количество путешественников').getByText(String(expected))).toBeInTheDocument();
  });

  it('страна из адреса выбирается автоматически', async () => {
    renderPage('?country=italy');

    expect(await ready()).toHaveValue('italy');
    expect(screen.getByRole('checkbox', { name: 'Рим' })).toBeInTheDocument();
  });

  it('неизвестная страна из адреса игнорируется', async () => {
    renderPage('?country=mars');

    expect(await ready()).toHaveValue('');
  });

  it('событие из адреса выбирает город, ночи и дату', async () => {
    renderPage('?country=italy&event=e1');

    await ready();

    expect(await screen.findByText('Итого')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Рим' })).toBeChecked();
    expect(screen.getByLabelText('Дата начала поездки')).toHaveValue('2027-01-16');
    expect(eventBox('Концерт')).toBeChecked();
    expect(requestQuote).toHaveBeenLastCalledWith(
      expect.objectContaining({
        startDate: '2027-01-16',
        items: [{ cityId: 'rome', nights: 3 }],
        eventIds: ['e1']
      })
    );
  });

  it('постоянное событие из адреса не меняет дату начала', async () => {
    renderPage('?country=italy&event=e2');

    await ready();
    await screen.findByText('Итого');

    expect(screen.getByLabelText('Дата начала поездки')).toHaveValue('2027-01-15');
  });

  it('событие из прошлого заменяет дату на сегодняшнюю', async () => {
    getDestinations.mockResolvedValue([
      {
        ...destinations[0],
        cities: [
          {
            ...destinations[0].cities[0],
            events: [{ ...events.concert, startsAt: '2026-12-01', endsAt: '2027-02-01' }]
          }
        ]
      }
    ]);

    renderPage('?country=italy&event=e1');

    await ready();
    await screen.findByText('Итого');

    expect(screen.getByLabelText('Дата начала поездки')).toHaveValue('2027-01-01');
  });
});

describe('TourBuilderPage: страна, даты и группа', () => {
  it('по умолчанию дата начала через 14 дней', async () => {
    renderPage();

    expect(await screen.findByLabelText('Дата начала поездки')).toHaveValue('2027-01-15');
    expect(screen.getByLabelText('Дата начала поездки')).toHaveAttribute('min', '2027-01-01');
  });

  it('до выбора городов дата возвращения не определена', async () => {
    renderPage();

    await ready();

    expect(screen.getByText('Появится после выбора городов')).toBeInTheDocument();
  });

  it('счётчик путешественников меняется в пределах от 1 до 10', async () => {
    const user = userEvent.setup();

    renderPage();

    await ready();

    const group = stepperOf('Количество путешественников');

    await user.click(group.getByRole('button', { name: 'Больше' }));

    expect(group.getByText('3')).toBeInTheDocument();

    await user.click(group.getByRole('button', { name: 'Меньше' }));
    await user.click(group.getByRole('button', { name: 'Меньше' }));

    expect(group.getByText('1')).toBeInTheDocument();
    expect(group.getByRole('button', { name: 'Меньше' })).toBeDisabled();
  });

  it('верхняя граница — 10 путешественников', async () => {
    renderPage('?travelers=10');

    await ready();

    expect(
      stepperOf('Количество путешественников').getByRole('button', { name: 'Больше' })
    ).toBeDisabled();
  });

  it('выбор страны показывает её города', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickCountry(user);

    expect(screen.getByRole('checkbox', { name: 'Рим' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Милан' })).toBeInTheDocument();
    expect(screen.queryByText(/Сначала выберите страну/)).toBeNull();
  });

  it('возврат к «Выберите страну» скрывает города', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickCountry(user);
    await user.selectOptions(screen.getByLabelText('Страна'), '');

    expect(screen.queryByRole('checkbox', { name: 'Рим' })).toBeNull();
  });

  it('смена страны сбрасывает выбранные города и расчёт', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.selectOptions(screen.getByLabelText('Страна'), 'france');

    expect(screen.getByRole('checkbox', { name: 'Париж' })).not.toBeChecked();
    expect(screen.queryByText('Итого')).toBeNull();
  });
});

describe('TourBuilderPage: города и ночи', () => {
  it('город по умолчанию выбирается на 3 ночи с датами', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(screen.getByRole('checkbox', { name: 'Рим' })).toBeChecked();
    expect(stepperOf('Ночей в городе Рим').getByText('3')).toBeInTheDocument();
    expect(screen.getByText(/15\sянв\.?\s–\s18\sянв/, { selector: '.ct-city .ct-date-line' })).toBeInTheDocument();
  });

  it('показывает дату возвращения', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    const line = screen.getByText('Возвращение').parentElement.querySelector('.ct-date-line');

    expect(line.textContent).toMatch(/18\sянв/);
  });

  it('второй город идёт сразу после первого', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getByRole('checkbox', { name: 'Милан' }));

    await waitFor(() =>
      expect(lastPayload().items).toEqual([
        { cityId: 'rome', nights: 3 },
        { cityId: 'milan', nights: 3 }
      ])
    );

    const dates = Array.from(document.querySelectorAll('.ct-city .ct-date-line')).map(
      (item) => item.textContent
    );

    expect(dates[1]).toMatch(/18\sянв.*21\sянв/);
  });

  it('число ночей можно менять в пределах от 1 до 30', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    const group = stepperOf('Ночей в городе Рим');

    await user.click(group.getByRole('button', { name: 'Больше' }));

    expect(group.getByText('4')).toBeInTheDocument();

    await waitFor(() => expect(lastPayload().items[0].nights).toBe(4));

    await user.click(group.getByRole('button', { name: 'Меньше' }));
    await user.click(group.getByRole('button', { name: 'Меньше' }));
    await user.click(group.getByRole('button', { name: 'Меньше' }));

    expect(group.getByRole('button', { name: 'Меньше' })).toBeDisabled();
  });

  it('снятие отметки с города убирает расчёт', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getByRole('checkbox', { name: 'Рим' }));

    expect(screen.queryByText('Итого')).toBeNull();
    expect(screen.getByText(/Выберите страну, дату и город/)).toBeInTheDocument();
  });

  it('город без событий не показывает блок событий', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickCountry(user);
    await user.click(screen.getByRole('checkbox', { name: 'Милан' }));

    expect(screen.queryByText('События в городе')).toBeNull();
  });

  it('изменение даты начала сдвигает все города', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    fireEvent.change(screen.getByLabelText('Дата начала поездки'), {
      target: { value: '2027-02-10' }
    });

    await waitFor(() => expect(lastPayload().startDate).toBe('2027-02-10'));

    const line = screen.getByText('Возвращение').parentElement.querySelector('.ct-date-line');

    expect(line.textContent).toMatch(/13\sфев/);
  });
});

describe('TourBuilderPage: события', () => {
  it('показывает события города со стоимостью', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(screen.getByText('События в городе')).toBeInTheDocument();
    expect(eventBox('Концерт')).toBeInTheDocument();
    expect(
      eventBox('Концерт').closest('label').querySelector('strong').textContent
    ).toMatch(/3\s000\s₽/);
    expect(screen.getAllByText('Бесплатно').length).toBeGreaterThan(0);
  });

  it('показывает даты события и особые случаи', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(screen.getByText(/16\sянв\.?\s–\s17\sянв/)).toBeInTheDocument();
    expect(screen.getByText('Доступно в любые даты')).toBeInTheDocument();
    expect(screen.getByText(/не попадает в даты пребывания/)).toBeInTheDocument();
  });

  it('событие вне дат пребывания недоступно', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(eventBox('Выставка')).toBeDisabled();
    expect(eventBox('Концерт')).toBeEnabled();
    expect(eventBox('Музей')).toBeEnabled();
  });

  it('выбор события попадает в запрос цены', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(eventBox('Концерт'));

    expect(eventBox('Концерт')).toBeChecked();

    await waitFor(() => expect(lastPayload().eventIds).toEqual(['e1']));
  });

  it('повторный клик снимает выбор события', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(eventBox('Концерт'));
    await user.click(eventBox('Концерт'));

    expect(eventBox('Концерт')).not.toBeChecked();

    await waitFor(() => expect(lastPayload().eventIds).toEqual([]));
  });

  it('при сдвиге дат событие, вышедшее из пребывания, отключается', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(eventBox('Концерт'));

    await waitFor(() => expect(lastPayload().eventIds).toEqual(['e1']));

    fireEvent.change(screen.getByLabelText('Дата начала поездки'), {
      target: { value: '2027-03-01' }
    });

    expect(eventBox('Концерт')).not.toBeChecked();
    expect(eventBox('Концерт')).toBeDisabled();

    await waitFor(() => expect(lastPayload().eventIds).toEqual([]));
  });

  it('снятие города убирает его события из выбора', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(eventBox('Концерт'));
    await user.click(screen.getByRole('checkbox', { name: 'Рим' }));
    await user.click(screen.getByRole('checkbox', { name: 'Рим' }));

    expect(eventBox('Концерт')).not.toBeChecked();
  });

  it('«Подробнее» открывает описание события и не меняет выбор', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getAllByRole('button', { name: 'Подробнее' })[0]);

    expect(screen.getByText('details:event:e1')).toBeInTheDocument();
    expect(eventBox('Концерт')).not.toBeChecked();
  });

  it('закрытие окна подробностей', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getAllByRole('button', { name: 'Подробнее' })[0]);
    await user.click(screen.getByRole('button', { name: 'close-details' }));

    expect(screen.queryByText('details:event:e1')).toBeNull();
  });
});

describe('TourBuilderPage: расчёт', () => {
  it('отправляет полный набор параметров', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(requestQuote).toHaveBeenLastCalledWith({
      countryId: 'italy',
      travelers: 2,
      startDate: '2027-01-15',
      items: [{ cityId: 'rome', nights: 3 }],
      eventIds: [],
      tier: 'standard',
      overrides: { carrierId: '', hotels: {} }
    });
  });

  it('учитывает число путешественников', async () => {
    const user = userEvent.setup();

    renderPage('?travelers=4');

    await pickRome(user);

    expect(lastPayload().travelers).toBe(4);
  });

  it('ошибка расчёта показывается вместо вариантов', async () => {
    const user = userEvent.setup();

    requestQuote.mockRejectedValue(new Error('Нет отелей в городе'));

    renderPage();

    await pickCountry(user);
    await user.click(screen.getByRole('checkbox', { name: 'Рим' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Нет отелей в городе');
    expect(screen.queryByText('Итого')).toBeNull();
    expect(screen.queryByText(/Здесь появятся три варианта/)).toBeNull();
  });

  it('показывает три варианта и выделяет текущий', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(screen.getByRole('button', { name: /Бюджетный/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /Комфорт/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Премиум/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('вариант содержит цену, перевозчика и категории отелей', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    const variant = screen.getByRole('button', { name: /Комфорт/ });

    expect(variant.textContent).toMatch(/150\s000\s₽/);
    expect(variant.textContent).toMatch(/75\s000\s₽\sна\sчеловека/);
    expect(variant.textContent).toContain('Победа · отели 3, 4★');
  });

  it('выбор варианта меняет класс эконом-уровня и повторяет расчёт', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getByRole('button', { name: /Бюджетный/ }));

    expect(screen.getByRole('button', { name: /Бюджетный/ })).toHaveAttribute('aria-pressed', 'true');

    await waitFor(() => expect(lastPayload().tier).toBe('budget'));
  });
});

describe('TourBuilderPage: перевозчик и отели', () => {
  it('показывает перевозчика с описанием и ценой перелёта', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    const select = screen.getByLabelText('Перевозчик');

    expect(select).toHaveValue('car1');
    expect(Array.from(select.options).map((option) => option.text.replace(/\s/g, ' '))).toEqual([
      'Победа — 30 000 ₽ за человека',
      'Аэрофлот — 40 000 ₽ за человека'
    ]);
    expect(screen.getByText('Прямой рейс')).toBeInTheDocument();
    expect(screen.getByText(/Перелёт, 2 чел\./)).toBeInTheDocument();
  });

  it('замена перевозчика попадает в запрос и показывает кнопку возврата', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.selectOptions(screen.getByLabelText('Перевозчик'), 'car2');

    await waitFor(() => expect(lastPayload().overrides.carrierId).toBe('car2'));

    expect(screen.getByRole('button', { name: 'Вернуть подбор сайта' })).toBeInTheDocument();
    expect(screen.getByText(/с вашими изменениями/)).toBeInTheDocument();
  });

  it('показывает отель города и его варианты', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    const select = screen.getByLabelText('Отель');

    expect(select).toHaveValue('h1');
    expect(Array.from(select.options).map((option) => option.text.replace(/\s/g, ' '))).toEqual([
      'Hotel Roma (4★) — 8 000 ₽ за ночь, базовая цена',
      'Hotel Nile (3★) — 5 000 ₽ за ночь, базовая цена'
    ]);
  });

  it('замена отеля попадает в запрос', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.selectOptions(screen.getByLabelText('Отель'), 'h2');

    await waitFor(() => expect(lastPayload().overrides.hotels).toEqual({ rome: 'h2' }));
  });

  it('«Вернуть подбор сайта» сбрасывает замены', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.selectOptions(screen.getByLabelText('Отель'), 'h2');
    await user.click(screen.getByRole('button', { name: 'Вернуть подбор сайта' }));

    await waitFor(() => expect(lastPayload().overrides).toEqual({ carrierId: '', hotels: {} }));

    expect(screen.queryByRole('button', { name: 'Вернуть подбор сайта' })).toBeNull();
  });

  it('смена варианта сбрасывает замены', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.selectOptions(screen.getByLabelText('Перевозчик'), 'car2');
    await user.click(screen.getByRole('button', { name: /Премиум/ }));

    await waitFor(() => expect(lastPayload().tier).toBe('premium'));

    expect(lastPayload().overrides).toEqual({ carrierId: '', hotels: {} });
  });

  it('«Подробнее о перевозчике» открывает описание перевозчика', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getByRole('button', { name: 'Подробнее о перевозчике' }));

    expect(screen.getByText('details:carrier:car1')).toBeInTheDocument();
  });

  it('«Подробнее об отеле» открывает описание отеля', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getByRole('button', { name: 'Подробнее об отеле' }));

    expect(screen.getByText('details:hotel:h1')).toBeInTheDocument();
  });
});

describe('TourBuilderPage: сводка', () => {
  const summary = () => screen.getByRole('complementary', { name: 'Стоимость тура' });

  it('до расчёта показывает подсказку', async () => {
    renderPage();

    await ready();

    expect(within(summary()).getByText(/Выберите страну, дату и город/)).toBeInTheDocument();
    expect(within(summary()).queryByText('Итого')).toBeNull();
  });

  it('показывает страну, группу и вариант', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(
      within(summary()).getByText(/Италия · 2 чел\. · вариант «Комфорт»/)
    ).toBeInTheDocument();
  });

  it('показывает даты и число ночей', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(
      within(summary()).getByText(/15\sянв.*2027.*–.*18\sянв.*2027.*3\sноч\./)
    ).toBeInTheDocument();
  });

  it('показывает статьи расходов и итог', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    const scope = within(summary());

    expect(scope.getByText('Перелёт: Победа')).toBeInTheDocument();
    expect(scope.getByText(/Рим, 3 ноч\./)).toBeInTheDocument();
    expect(scope.getByText('Hotel Roma')).toBeInTheDocument();
    expect(scope.getByText('События: 1')).toBeInTheDocument();
    expect(scope.getByText(/150\s000\s₽/)).toBeInTheDocument();
    expect(scope.getByText(/75\s000\s₽\sна\sчеловека/)).toBeInTheDocument();
  });

  it('без событий строки событий нет', async () => {
    const user = userEvent.setup();

    const quote = makeQuote();

    quote.current.events = [];

    requestQuote.mockResolvedValue(quote);

    renderPage();

    await pickRome(user);

    expect(within(summary()).queryByText(/События:/)).toBeNull();
  });

  it('обычный сезон не показывает пометку', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);

    expect(within(summary()).queryByText(/отели.*перелёт/)).toBeNull();
  });

  it('повышенный сезон показывает надбавки', async () => {
    const user = userEvent.setup();

    requestQuote.mockResolvedValue(
      makeQuote({ id: 'high', label: 'Высокий сезон', hotelFactor: 1.2, transportFactor: 1.1 })
    );

    renderPage();

    await pickRome(user);

    expect(
      within(summary()).getByText('Высокий сезон: отели +20%, перелёт +10%.')
    ).toBeInTheDocument();
  });

  it('пониженный сезон показывает скидки', async () => {
    const user = userEvent.setup();

    requestQuote.mockResolvedValue(
      makeQuote({ id: 'low', label: 'Низкий сезон', hotelFactor: 0.9, transportFactor: 0.85 })
    );

    renderPage();

    await pickRome(user);

    expect(within(summary()).getByText(/Низкий сезон: отели [−-]10%, перелёт [−-]15%\./)).toBeInTheDocument();
  });

  it.fails('BUG №33: неизменный коэффициент не показывается как «−0%»', async () => {
    const user = userEvent.setup();

    requestQuote.mockResolvedValue(
      makeQuote({ id: 'high', label: 'Высокий сезон', hotelFactor: 1.2, transportFactor: 1 })
    );

    renderPage();

    await pickRome(user);

    expect(within(summary()).getByText(/Высокий сезон/).textContent).not.toMatch(/[−-]0%/);
  });
});

describe('TourBuilderPage: заявка гостя', () => {
  it('кнопка отправляет на страницу входа', async () => {
    const user = userEvent.setup();

    renderPage();

    await pickRome(user);
    await user.click(screen.getByRole('button', { name: 'Оформить заявку' }));

    expect(await screen.findByText('login-page')).toBeInTheDocument();
  });
});

describe('TourBuilderPage: заявка пользователя', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(member);
  });

  async function openDialog(user) {
    await pickRome(user);
    await user.click(screen.getByRole('button', { name: 'Оформить заявку' }));

    return screen.getByRole('dialog', { name: 'Оформить заявку' });
  }

  it('открывает диалог с данными пользователя и суммой', async () => {
    const user = userEvent.setup();

    renderPage();

    const dialog = within(await openDialog(user));

    expect(dialog.getByLabelText('Имя')).toHaveValue('Иван Петров');
    expect(dialog.getByLabelText('Телефон')).toHaveValue('+79991234567');
    expect(dialog.getByText(/150\s000\s₽/)).toBeInTheDocument();
  });

  it('«Отмена» закрывает диалог', async () => {
    const user = userEvent.setup();

    renderPage();

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Отмена' }));

    expect(screen.queryByRole('dialog', { name: 'Оформить заявку' })).toBeNull();
  });

  it('отправляет заявку и показывает подтверждение со ссылкой', async () => {
    const user = userEvent.setup();

    renderPage();

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    expect(createTripRequest).toHaveBeenCalledWith({
      token: 'tok',
      payload: {
        countryId: 'italy',
        travelers: 2,
        startDate: '2027-01-15',
        items: [{ cityId: 'rome', nights: 3 }],
        eventIds: [],
        tier: 'standard',
        overrides: { carrierId: '', hotels: {} },
        contact: { name: 'Иван Петров', phone: '+79991234567', comment: '' }
      }
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Заявка отправлена. Статус можно посмотреть в разделе «Мои туры».'
    );
    expect(screen.queryByRole('dialog', { name: 'Оформить заявку' })).toBeNull();
    expect(screen.getByRole('link', { name: '«Мои туры»' })).toHaveAttribute('href', '/my-trips');
  });

  it('при ошибке сервера диалог остаётся с сообщением', async () => {
    const user = userEvent.setup();

    createTripRequest.mockRejectedValue(new Error('Даты недоступны'));

    renderPage();

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));

    expect(await screen.findByText('Даты недоступны')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Оформить заявку' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it.each([
    ['число путешественников', async (user) =>
      user.click(stepperOf('Количество путешественников').getByRole('button', { name: 'Больше' }))],
    ['число ночей', async (user) =>
      user.click(stepperOf('Ночей в городе Рим').getByRole('button', { name: 'Больше' }))],
    ['выбор события', async (user) => user.click(eventBox('Концерт'))],
    ['вариант поездки', async (user) =>
      user.click(screen.getByRole('button', { name: /Премиум/ }))],
    ['перевозчик', async (user) =>
      user.selectOptions(screen.getByLabelText('Перевозчик'), 'car2')],
    ['отель', async (user) => user.selectOptions(screen.getByLabelText('Отель'), 'h2')]
  ])('изменение: %s скрывает подтверждение', async (_name, change) => {
    const user = userEvent.setup();

    renderPage();

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));
    await screen.findByRole('status');

    await change(user);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('изменение даты скрывает подтверждение', async () => {
    const user = userEvent.setup();

    renderPage();

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));
    await screen.findByRole('status');

    fireEvent.change(screen.getByLabelText('Дата начала поездки'), {
      target: { value: '2027-02-01' }
    });

    expect(screen.queryByRole('status')).toBeNull();
  });
});