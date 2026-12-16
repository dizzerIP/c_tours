import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getDestinations,
  getEvents,
  getPackages
} from '../../src/api/travel';
import HomePage from '../../src/pages/HomePage';


vi.mock('../../src/api/travel', () => ({
  getEvents: vi.fn(),
  getPackages: vi.fn(),
  getDestinations: vi.fn()
}));


vi.mock('../../src/components/Select', () => import('../helpers/stubSelect'));


function makeEvent(id, countryId, countryName) {
  return {
    eventId: id,
    countryId,
    countryName,
    cityName: 'Город',
    title: `Событие ${id}`,
    description: 'Описание',
    startsAt: '2027-03-10',
    endsAt: '2027-03-10',
    price: 0,
    category: '',
    imageUrl: ''
  };
}


function makeDeal(id) {
  return {
    packageId: id,
    title: `Акция ${id}`,
    countryName: 'Страна',
    season: '',
    days: 5,
    price: 1000,
    discountPercent: 0,
    includes: []
  };
}


const events = [
  makeEvent(1, 1, 'Италия'),
  makeEvent(2, 1, 'Италия'),
  makeEvent(3, 2, 'Франция')
];


const deals = [makeDeal(1), makeDeal(2), makeDeal(3), makeDeal(4)];


const destinations = [
  { countryId: 1, nameRu: 'Италия' },
  { countryId: 2, nameRu: 'Франция' }
];


function Where() {
  const location = useLocation();


  return <div data-testid="where">{`${location.pathname}${location.search}`}</div>;
}


function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tours" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}


beforeEach(() => {
  getEvents.mockReset();
  getPackages.mockReset();
  getDestinations.mockReset();


  getEvents.mockResolvedValue(events);
  getPackages.mockResolvedValue(deals);
  getDestinations.mockResolvedValue(destinations);
});


describe('HomePage: статические блоки', () => {
  it('показывает главный заголовок и две ссылки', async () => {
    renderPage();


    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Соберите поездку, которая подходит именно вам'
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Собрать свой тур' })).toHaveAttribute(
      'href',
      '/tours'
    );
    expect(
      screen.getByRole('link', { name: 'Готовые туры со скидкой' })
    ).toHaveAttribute('href', '/deals');


    await screen.findByText('Событие 1');
  });


  it('показывает три шага', async () => {
    renderPage();


    expect(screen.getByRole('heading', { name: 'Страна и города' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'События' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Три варианта цены' })).toBeInTheDocument();


    await screen.findByText('Событие 1');
  });
});


describe('HomePage: афиша', () => {
  it('во время загрузки показывает подсказку', () => {
    getEvents.mockReturnValue(new Promise(() => {}));


    renderPage();


    expect(screen.getByText('Загружаем события...')).toBeInTheDocument();
  });


  it('показывает события после загрузки', async () => {
    renderPage();


    expect(await screen.findByText('Событие 1')).toBeInTheDocument();
    expect(screen.getByText('Событие 3')).toBeInTheDocument();
    expect(screen.queryByText('Загружаем события...')).toBeNull();
  });


  it('при пустой афише показывает сообщение', async () => {
    getEvents.mockResolvedValue([]);


    renderPage();


    expect(
      await screen.findByText('Ближайших событий пока нет.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
  });


  it('при ошибке афиши показывает её текст', async () => {
    getEvents.mockRejectedValue(new Error('Нет связи'));


    renderPage();


    expect(await screen.findByRole('alert')).toHaveTextContent('Нет связи');
    expect(screen.queryByText('Ближайших событий пока нет.')).toBeNull();
  });


  it('строит вкладки стран', async () => {
    renderPage();


    await screen.findByText('Событие 1');


    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Все страны',
      'Италия',
      'Франция'
    ]);
  });


  it('фильтрует события по стране', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('Событие 1');
    await user.click(screen.getByRole('tab', { name: 'Франция' }));


    expect(screen.getByText('Событие 3')).toBeInTheDocument();
    expect(screen.queryByText('Событие 1')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Франция' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });


  it('«Все страны» сбрасывает фильтр', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('Событие 1');
    await user.click(screen.getByRole('tab', { name: 'Франция' }));
    await user.click(screen.getByRole('tab', { name: 'Все страны' }));


    expect(screen.getByText('Событие 1')).toBeInTheDocument();
  });


  it('показывает не больше восьми событий', async () => {
    getEvents.mockResolvedValue(
      Array.from({ length: 12 }, (_, index) => makeEvent(index + 1, 1, 'Италия'))
    );


    renderPage();


    await screen.findByText('Событие 1');


    expect(
      screen.getAllByRole('link', { name: 'Собрать тур с этим событием' })
    ).toHaveLength(8);
  });
});


describe('HomePage: направления', () => {
  it('показывает плитку страны со ссылкой и числом событий', async () => {
    renderPage();


    await screen.findByText('Событие 1');


    expect(screen.getByRole('heading', { name: 'Куда поехать' })).toBeInTheDocument();
    expect(screen.getByText('Событий в афише: 2')).toBeInTheDocument();
    expect(screen.getByText('Событий в афише: 1')).toBeInTheDocument();


    const links = screen.getAllByRole('link', { name: /Собрать тур →/ });


    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/tours?country=1',
      '/tours?country=2'
    ]);
  });


  it('без событий блока направлений нет', async () => {
    getEvents.mockResolvedValue([]);


    renderPage();


    await screen.findByText('Ближайших событий пока нет.');


    expect(screen.queryByRole('heading', { name: 'Куда поехать' })).toBeNull();
  });
});


describe('HomePage: готовые туры', () => {
  it('показывает первые три акции и ссылку на все', async () => {
    renderPage();


    expect(await screen.findByText('Акция 1')).toBeInTheDocument();
    expect(screen.getByText('Акция 3')).toBeInTheDocument();
    expect(screen.queryByText('Акция 4')).toBeNull();
    expect(screen.getByRole('link', { name: 'Все акции →' })).toHaveAttribute(
      'href',
      '/deals'
    );
  });


  it('без акций блока нет', async () => {
    getPackages.mockResolvedValue([]);


    renderPage();


    await screen.findByText('Событие 1');


    expect(screen.queryByRole('link', { name: 'Все акции →' })).toBeNull();
  });


  it('ошибка акций не показывает ошибку на странице', async () => {
    getPackages.mockRejectedValue(new Error('fail'));


    renderPage();


    await screen.findByText('Событие 1');


    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Акция 1')).toBeNull();
  });
});


describe('HomePage: быстрый поиск', () => {
  it('форма показывается, когда есть направления', async () => {
    renderPage();


    expect(await screen.findByLabelText('Куда поедем')).toBeInTheDocument();
    expect(screen.getByLabelText('Путешественников')).toHaveValue('2');
    expect(screen.getByRole('button', { name: 'Подобрать тур' })).toBeInTheDocument();
  });


  it('без направлений формы нет', async () => {
    getDestinations.mockResolvedValue([]);


    renderPage();


    await screen.findByText('Событие 1');


    expect(screen.queryByLabelText('Куда поедем')).toBeNull();
  });


  it('при ошибке направлений формы нет', async () => {
    getDestinations.mockRejectedValue(new Error('fail'));


    renderPage();


    await screen.findByText('Событие 1');


    expect(screen.queryByLabelText('Куда поедем')).toBeNull();
  });


  it('предлагает страны и числа от 1 до 10', async () => {
    renderPage();


    const country = await screen.findByLabelText('Куда поедем');


    expect(Array.from(country.options).map((option) => option.text)).toEqual([
      'Выберите страну',
      'Италия',
      'Франция'
    ]);
    expect(screen.getByLabelText('Путешественников').options).toHaveLength(10);
  });


  it('без выбранной страны переходит в конструктор только с числом человек', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByLabelText('Куда поедем');
    await user.click(screen.getByRole('button', { name: 'Подобрать тур' }));


    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent('/tours?travelers=2')
    );
  });


  it('с выбранной страной и числом человек передаёт оба параметра', async () => {
    const user = userEvent.setup();


    renderPage();


    await user.selectOptions(await screen.findByLabelText('Куда поедем'), '2');
    await user.selectOptions(screen.getByLabelText('Путешественников'), '5');
    await user.click(screen.getByRole('button', { name: 'Подобрать тур' }));


    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent(
        '/tours?country=2&travelers=5'
      )
    );
  });
});