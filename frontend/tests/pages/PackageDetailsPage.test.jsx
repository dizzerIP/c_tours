import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDetails, requestPackage } from '../../src/api/catalog';
import PackageDetailsPage from '../../src/pages/PackageDetailsPage';
import { useAuth } from '../../src/store/useAuth';


vi.mock('../../src/api/catalog', () => ({
  getDetails: vi.fn(),
  requestPackage: vi.fn()
}));


vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));


vi.mock('../../src/components/DatePicker', () => import('../helpers/stubDatePicker'));


vi.mock('../../src/components/ReviewsBlock', async () => {
  const { createElement } = await import('react');


  return {
    default: (props) =>
      createElement(
        'button',
        { type: 'button', onClick: props.onChanged },
        `reviews:${props.type}:${props.id}:${props.hideTitle}`
      )
  };
});


function makeData(itemOverrides = {}, rest = {}) {
  return {
    item: {
      title: 'Египет всё включено',
      countryName: 'Египет',
      season: 'зима',
      days: 8,
      price: 100000,
      discountPercent: 10,
      description: 'Первое предложение. Второе предложение. Третье предложение. Четвёртое.',
      includes: 'Перелёт\nОтель\n  \nПитание',
      programEvents: 'Экскурсия\nДайвинг',
      carrierName: 'Аэрофлот',
      hotelName: 'Hotel Nile',
      imageUrl: '/hero.jpg',
      ...itemOverrides
    },
    stats: { count: 2, average: 4.5 },
    photos: ['/a.jpg', '/b.jpg'],
    reviews: [],
    ...rest
  };
}


const guest = { accessToken: null, isAuthenticated: false, user: null };


const member = {
  accessToken: 'tok',
  isAuthenticated: true,
  user: { fullName: 'Иван Петров', phoneNumber: '+79991234567' }
};


const FUTURE = '2099-01-10';


function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/deals/7']}>
      <Routes>
        <Route path="/deals/:packageId" element={<PackageDetailsPage />} />
        <Route path="/deals" element={<div>deals-page</div>} />
        <Route path="/login" element={<div>login-page</div>} />
        <Route path="/profile" element={<div>profile-page</div>} />
      </Routes>
    </MemoryRouter>
  );
}


async function loaded() {
  return screen.findByRole('heading', { level: 1 });
}


function setDate(value) {
  fireEvent.change(screen.getByLabelText('Дата начала поездки'), { target: { value } });
}


beforeEach(() => {
  getDetails.mockReset();
  requestPackage.mockReset();


  useAuth.mockReturnValue(guest);
  getDetails.mockResolvedValue(makeData());
  requestPackage.mockResolvedValue({});
});


describe('PackageDetailsPage: загрузка', () => {
  it('сначала показывает подсказку', () => {
    getDetails.mockReturnValue(new Promise(() => {}));


    renderPage();


    expect(screen.getByText('Загружаем тур...')).toBeInTheDocument();
  });


  it('запрашивает тур по номеру из адреса', async () => {
    renderPage();


    await loaded();


    expect(getDetails).toHaveBeenCalledWith('package', '7');
  });


  it('при ошибке показывает её и ссылку назад', async () => {
    getDetails.mockRejectedValue(new Error('Тур не найден'));


    renderPage();


    expect(await screen.findByRole('alert')).toHaveTextContent('Тур не найден');
    expect(screen.getByRole('link', { name: '← Все акции' })).toHaveAttribute('href', '/deals');
  });
});


describe('PackageDetailsPage: заголовок', () => {
  it('показывает название, страну и длительность', async () => {
    renderPage();


    expect(await loaded()).toHaveTextContent('Египет всё включено');
    expect(screen.getByText('Египет · 8 дн.')).toBeInTheDocument();
  });


  it('показывает сезон и скидку', async () => {
    const { container } = renderPage();


    await loaded();


    const badges = container.querySelectorAll('.ct-pkg-badge');


    expect(Array.from(badges).map((badge) => badge.textContent)).toEqual([
      'зима',
      'Скидка 10%'
    ]);
  });


  it('без скидки и сезона плашек нет', async () => {
    getDetails.mockResolvedValue(makeData({ discountPercent: 0, season: '' }));


    const { container } = renderPage();


    await loaded();


    expect(container.querySelectorAll('.ct-pkg-badge')).toHaveLength(0);
  });


  it('подставляет фоновое изображение', async () => {
    const { container } = renderPage();


    await loaded();


    expect(container.querySelector('.ct-pkg-hero').getAttribute('style')).toContain(
      '/hero.jpg'
    );
  });


  it('без изображения стиль не задаётся', async () => {
    getDetails.mockResolvedValue(makeData({ imageUrl: '' }));


    const { container } = renderPage();


    await loaded();


    expect(container.querySelector('.ct-pkg-hero').getAttribute('style')).toBeNull();
  });


  it('ссылка «Все акции» ведёт к списку', async () => {
    renderPage();


    await loaded();


    expect(screen.getByRole('link', { name: '← Все акции' })).toHaveAttribute('href', '/deals');
  });
});


describe('PackageDetailsPage: плитки и описание', () => {
  it('показывает четыре плитки', async () => {
    const { container } = renderPage();


    await loaded();


    const values = Array.from(container.querySelectorAll('.ct-pkg-tile strong')).map(
      (item) => item.textContent
    );


    expect(values).toEqual(['8 дн.', 'зима', 'Египет', '4.5 / 5']);
  });


  it('без отзывов рейтинг «Новый», без сезона «Круглый год»', async () => {
    getDetails.mockResolvedValue(
      makeData({ season: '' }, { stats: { count: 0, average: 0 } })
    );


    const { container } = renderPage();


    await loaded();


    const values = Array.from(container.querySelectorAll('.ct-pkg-tile strong')).map(
      (item) => item.textContent
    );


    expect(values).toEqual(['8 дн.', 'Круглый год', 'Египет', 'Новый']);
  });


  it('длинное описание делится на вступление и продолжение', async () => {
    const { container } = renderPage();


    await loaded();


    expect(container.querySelector('.ct-pkg-lead').textContent).toBe('Первое предложение.');
    expect(container.querySelector('.ct-pkg-text').textContent).toBe(
      'Второе предложение. Третье предложение. Четвёртое.'
    );
  });


  it('абзацы разделяются по переносам строк', async () => {
    getDetails.mockResolvedValue(makeData({ description: 'Вступление\nАбзац два\nАбзац три' }));


    const { container } = renderPage();


    await loaded();


    expect(container.querySelector('.ct-pkg-lead').textContent).toBe('Вступление');
    expect(container.querySelectorAll('.ct-pkg-text')).toHaveLength(2);
  });


  it('короткое описание остаётся одним абзацем', async () => {
    getDetails.mockResolvedValue(makeData({ description: 'Одно. Два.' }));


    const { container } = renderPage();


    await loaded();


    expect(container.querySelector('.ct-pkg-lead').textContent).toBe('Одно. Два.');
    expect(container.querySelectorAll('.ct-pkg-text')).toHaveLength(0);
  });


  it('без описания блока «О туре» нет', async () => {
    getDetails.mockResolvedValue(makeData({ description: '' }));


    renderPage();


    await loaded();


    expect(screen.queryByRole('heading', { name: 'О туре' })).toBeNull();
  });
});


describe('PackageDetailsPage: состав и параметры', () => {
  it('показывает список «Что включено»', async () => {
    const { container } = renderPage();


    await loaded();


    expect(screen.getByText('3 пунктов в стоимости тура')).toBeInTheDocument();
    expect(
      Array.from(container.querySelectorAll('.ct-pkg-includes li')).map((li) => li.textContent)
    ).toEqual(['Перелёт', 'Отель', 'Питание']);
  });


  it('без состава блока нет', async () => {
    getDetails.mockResolvedValue(makeData({ includes: '' }));


    renderPage();


    await loaded();


    expect(screen.queryByRole('heading', { name: 'Что включено' })).toBeNull();
  });


  it('показывает параметры тура', async () => {
    const { container } = renderPage();


    await loaded();


    const info = container.querySelector('.ct-pkg-info').textContent;


    expect(info).toContain('8 дн. / 7 ноч.');
    expect(info).toContain('Аэрофлот');
    expect(info).toContain('Hotel Nile');
    expect(info).toContain('Экскурсия');
    expect(info).toContain('Дайвинг');
  });


  it('без перевозчика, отеля и программы строк нет', async () => {
    getDetails.mockResolvedValue(
      makeData({ carrierName: '', hotelName: '', programEvents: '' })
    );


    const { container } = renderPage();


    await loaded();


    const info = container.querySelector('.ct-pkg-info').textContent;


    expect(info).not.toContain('Перевозчик');
    expect(info).not.toContain('Проживание');
    expect(info).not.toContain('Мероприятия');
  });


  it('галерея показывается, если фото больше одного', async () => {
    renderPage();


    await loaded();


    expect(screen.getByRole('heading', { name: 'Фотографии' })).toBeInTheDocument();
  });


  it('при одном фото галереи нет', async () => {
    getDetails.mockResolvedValue(makeData({}, { photos: ['/a.jpg'] }));


    renderPage();


    await loaded();


    expect(screen.queryByRole('heading', { name: 'Фотографии' })).toBeNull();
  });


  it('блок отзывов получает тип, номер и скрытый заголовок', async () => {
    renderPage();


    await loaded();


    expect(screen.getByRole('button', { name: 'reviews:package:7:true' })).toBeInTheDocument();
  });


  it('обновление отзывов перезагружает тур', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();
    await user.click(screen.getByRole('button', { name: 'reviews:package:7:true' }));


    expect(getDetails).toHaveBeenCalledTimes(2);
  });
});


describe('PackageDetailsPage: цена', () => {
  const booking = () => screen.getByRole('complementary', { name: 'Оформление заявки' });


  it('показывает цену со скидкой, старую цену и экономию', async () => {
    renderPage();


    await loaded();


    expect(within(booking()).getByText(/^90\s000\s₽$/)).toBeInTheDocument();
    expect(within(booking()).getByText(/^100\s000\s₽$/)).toBeInTheDocument();
    expect(within(booking()).getByText(/Экономия 10\s000\s₽ на человека/)).toBeInTheDocument();
  });


  it('без скидки нет старой цены и экономии', async () => {
    getDetails.mockResolvedValue(makeData({ discountPercent: 0 }));


    const { container } = renderPage();


    await loaded();


    expect(within(booking()).queryByText(/Экономия/)).toBeNull();
    expect(container.querySelector('.ct-price-old')).toBeNull();
    expect(within(booking()).getAllByText(/100\s000\s₽/)).toHaveLength(1);
  });


  it('считает итог для двух человек по умолчанию', async () => {
    renderPage();


    await loaded();


    expect(within(booking()).getByText('Итого за 2 чел.')).toBeInTheDocument();
    expect(within(booking()).getByText(/180\s000\s₽/)).toBeInTheDocument();
  });


  it('кнопки «Больше» и «Меньше» меняют число человек и итог', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();
    await user.click(screen.getByRole('button', { name: 'Больше' }));


    expect(within(booking()).getByText('Итого за 3 чел.')).toBeInTheDocument();
    expect(within(booking()).getByText(/270\s000\s₽/)).toBeInTheDocument();


    await user.click(screen.getByRole('button', { name: 'Меньше' }));
    await user.click(screen.getByRole('button', { name: 'Меньше' }));


    expect(within(booking()).getByText('Итого за 1 чел.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Меньше' })).toBeDisabled();
  });


  it('число человек не превышает 20', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    for (let index = 0; index < 25; index += 1) {
      if (screen.getByRole('button', { name: 'Больше' }).disabled) {
        break;
      }


      await user.click(screen.getByRole('button', { name: 'Больше' }));
    }


    expect(within(booking()).getByText('Итого за 20 чел.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Больше' })).toBeDisabled();
  });


  it.fails('BUG №31: скидка больше 100% не даёт отрицательную цену', async () => {
    getDetails.mockResolvedValue(makeData({ discountPercent: 150 }));


    const { container } = renderPage();


    await loaded();


    expect(container.querySelector('.ct-pkg-price-main').textContent).not.toMatch(/[-−]/);
  });
});


describe('PackageDetailsPage: дата', () => {
  it('минимальная дата равна сегодняшней', async () => {
    renderPage();


    await loaded();


    expect(screen.getByLabelText('Дата начала поездки')).toHaveAttribute(
      'min',
      new Date().toLocaleDateString('sv-SE')
    );
  });


  it('показывает дату окончания по длительности тура', async () => {
    renderPage();


    await loaded();


    setDate('2099-01-10');


    expect(screen.getByText(/Окончание: 17\sянв/)).toBeInTheDocument();
  });


  it('без даты окончания нет', async () => {
    renderPage();


    await loaded();


    expect(screen.queryByText(/Окончание:/)).toBeNull();
  });
});


describe('PackageDetailsPage: заявка гостя', () => {
  it('кнопка зовёт войти и ведёт на страницу входа', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();
    await user.click(screen.getByRole('button', { name: 'Войти и оставить заявку' }));


    expect(await screen.findByText('login-page')).toBeInTheDocument();
  });
});


describe('PackageDetailsPage: заявка пользователя', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(member);
  });


  const openButton = () => screen.getByRole('button', { name: 'Оставить заявку' });


  it('без даты показывает ошибку', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();
    await user.click(openButton());


    expect(screen.getByRole('alert')).toHaveTextContent(
      'Выберите дату начала поездки не раньше сегодняшнего дня.'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });


  it('прошедшая дата не принимается', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    setDate('2000-01-01');


    await user.click(openButton());


    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });


  it('сегодняшняя дата принимается', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    setDate(new Date().toLocaleDateString('sv-SE'));


    await user.click(openButton());


    expect(screen.getByRole('dialog', { name: 'Оформить заявку' })).toBeInTheDocument();
  });


  it('открывает диалог с данными пользователя и суммой', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    setDate(FUTURE);


    await user.click(openButton());


    const dialog = within(screen.getByRole('dialog'));


    expect(dialog.getByLabelText('Имя')).toHaveValue('Иван Петров');
    expect(dialog.getByLabelText('Телефон')).toHaveValue('+79991234567');
    expect(dialog.getByText(/180\s000\s₽/)).toBeInTheDocument();
  });


  it('«Отмена» закрывает диалог', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    setDate(FUTURE);


    await user.click(openButton());
    await user.click(screen.getByRole('button', { name: 'Отмена' }));


    expect(screen.queryByRole('dialog')).toBeNull();
  });


  it('отправляет заявку и показывает подтверждение', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    setDate(FUTURE);


    await user.click(openButton());


    fireEvent.change(screen.getByLabelText('Комментарий'), {
      target: { value: 'Без пересадок' }
    });


    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));


    expect(requestPackage).toHaveBeenCalledWith({
      token: 'tok',
      packageId: '7',
      startDate: FUTURE,
      travelers: 2,
      contact: { name: 'Иван Петров', phone: '+79991234567', comment: 'Без пересадок' }
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Заявка отправлена. Менеджер свяжется с вами для подтверждения.'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('link', { name: 'Мои заявки' })).toHaveAttribute('href', '/profile');
  });


  it('«Оформить ещё одну» возвращает форму', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();


    setDate(FUTURE);


    await user.click(openButton());
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));
    await user.click(await screen.findByRole('button', { name: 'Оформить ещё одну' }));


    expect(screen.getByLabelText('Дата начала поездки')).toBeInTheDocument();
  });


  it('при ошибке сервера диалог остаётся открытым с сообщением', async () => {
    const user = userEvent.setup();


    requestPackage.mockRejectedValue(new Error('Тур недоступен на эту дату'));


    renderPage();


    await loaded();


    setDate(FUTURE);


    await user.click(openButton());
    await user.click(screen.getByRole('button', { name: 'Отправить заявку' }));


    expect(await screen.findByText('Тур недоступен на эту дату')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });


  it('ошибка даты исчезает после успешного открытия диалога', async () => {
    const user = userEvent.setup();


    renderPage();


    await loaded();
    await user.click(openButton());


    expect(screen.getByRole('alert')).toBeInTheDocument();


    setDate(FUTURE);


    await user.click(openButton());
    await user.click(screen.getByRole('button', { name: 'Отмена' }));


    expect(screen.queryByText(/Выберите дату начала поездки/)).toBeNull();
  });
});