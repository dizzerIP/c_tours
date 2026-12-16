import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createEntity,
  deleteEntity,
  getAdminMeta,
  listEntity,
  updateEntity
} from '../../src/api/adminTravel';
import AdminDataPage from '../../src/pages/AdminDataPage';
import { useAuth } from '../../src/store/useAuth';


vi.mock('../../src/api/adminTravel', () => ({
  getAdminMeta: vi.fn(),
  listEntity: vi.fn(),
  createEntity: vi.fn(),
  updateEntity: vi.fn(),
  deleteEntity: vi.fn()
}));


vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));


vi.mock('../../src/components/Select', () => import('../helpers/stubSelect'));


vi.mock('../../src/components/DatePicker', () => import('../helpers/stubDatePicker'));


const meta = {
  entities: {
    events: {
      title: 'События',
      singular: 'событие',
      fields: [
        { key: 'title', label: 'Название', type: 'text', required: true },
        { key: 'cityId', label: 'Город', type: 'city' },
        {
          key: 'category',
          label: 'Категория',
          type: 'select',
          options: [
            { value: 'music', label: 'Музыка' },
            { value: 'sport', label: 'Спорт' }
          ]
        },
        { key: 'startsAt', label: 'Начало', type: 'date' },
        { key: 'endsAt', label: 'Окончание', type: 'date' },
        { key: 'isPermanent', label: 'Постоянное событие', type: 'bool', default: false },
        { key: 'price', label: 'Цена', type: 'number', min: 0, max: 1000000 },
        { key: 'imageUrl', label: 'Ссылка на фото', type: 'url' },
        { key: 'description', label: 'Описание', type: 'textarea', maxLength: 50 }
      ],
      columns: [
        { key: 'title', label: 'Название' },
        { key: 'category', label: 'Категория' },
        { key: 'price', label: 'Цена', format: 'money' },
        { key: 'startsAt', label: 'Начало' },
        { key: 'isPermanent', label: 'Постоянное', format: 'bool' }
      ]
    },
    hotels: {
      title: 'Отели',
      singular: 'отель',
      fields: [
        { key: 'name', label: 'Название', type: 'text', required: true },
        { key: 'stars', label: 'Звёзды', type: 'int', required: true, min: 1, max: 5 },
        { key: 'countryId', label: 'Страна', type: 'country' },
        { key: 'isActive', label: 'Активен', type: 'bool' },
        { key: 'discountPercent', label: 'Скидка', type: 'int', default: 0 }
      ],
      columns: [
        { key: 'name', label: 'Название' },
        { key: 'stars', label: 'Звёзды' },
        { key: 'discountPercent', label: 'Скидка', format: 'percent' }
      ]
    }
  },
  lookups: {
    cities: [{ id: 1, name: 'Рим', countryName: 'Италия' }],
    countries: [{ id: 1, name: 'Италия' }]
  }
};


const eventRows = [
  {
    id: 1,
    title: 'Фестиваль',
    cityId: 1,
    category: 'sport',
    startsAt: '2027-03-10',
    endsAt: '2027-03-12',
    isPermanent: 0,
    price: 1500,
    imageUrl: null,
    description: 'Описание'
  },
  {
    id: 2,
    title: 'Парк',
    cityId: 1,
    category: 'music',
    startsAt: '2020-01-01',
    endsAt: '2099-12-31',
    isPermanent: 1,
    price: null,
    imageUrl: '/park.jpg',
    description: ''
  },
  {
    id: 3,
    title: 'Бесплатное',
    cityId: 1,
    category: 'unknown',
    startsAt: '2027-05-01',
    endsAt: '2027-05-01',
    isPermanent: true,
    price: 0,
    imageUrl: '',
    description: ''
  }
];


const hotelRows = [
  { id: 1, name: 'Hotel Roma', stars: 4, countryId: 1, isActive: 1, discountPercent: 15 },
  { id: 2, name: 'Hotel Nile', stars: 3, countryId: 1, isActive: 0, discountPercent: 0 }
];


const rowsByEntity = { events: eventRows, hotels: hotelRows };


function renderPage(entity = 'events') {
  return render(
    <MemoryRouter>
      <AdminDataPage entity={entity} />
    </MemoryRouter>
  );
}


const ready = (name = 'События') =>
  screen.findByRole('heading', { level: 1, name });


function cellsOf(rowIndex) {
  return within(screen.getAllByRole('row')[rowIndex])
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}


function titlesInTable() {
  return [1, 2, 3].map((index) => cellsOf(index)[0]);
}


async function fillValidEvent(user) {
  fireEvent.change(screen.getByLabelText('Название'), {
    target: { value: 'Фестиваль огней' }
  });
  await user.selectOptions(screen.getByLabelText('Город'), '1');
  fireEvent.change(screen.getByLabelText('Начало'), { target: { value: '2027-03-10' } });
  fireEvent.change(screen.getByLabelText('Окончание'), { target: { value: '2027-03-12' } });
}


function deferred() {
  let resolve;


  const promise = new Promise((res) => {
    resolve = res;
  });


  return { promise, resolve };
}


beforeEach(() => {
  [getAdminMeta, listEntity, createEntity, updateEntity, deleteEntity].forEach((fn) =>
    fn.mockReset()
  );


  useAuth.mockReturnValue({ accessToken: 'tok', user: { role: 'admin' } });
  getAdminMeta.mockResolvedValue(meta);
  listEntity.mockImplementation(({ entity }) => Promise.resolve(rowsByEntity[entity]));
  createEntity.mockResolvedValue({});
  updateEntity.mockResolvedValue({});
  deleteEntity.mockResolvedValue(undefined);


  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});


afterEach(() => {
  vi.restoreAllMocks();
});


describe('AdminDataPage: доступ и загрузка', () => {
  it.each([
    ['обычному пользователю', { accessToken: 't', user: { role: 'user' } }],
    ['гостю', { accessToken: null, user: null }]
  ])('отказывает %s', (_who, auth) => {
    useAuth.mockReturnValue(auth);


    renderPage();


    expect(
      screen.getByText('Доступ запрещён. Раздел доступен только администратору.')
    ).toBeInTheDocument();
    expect(getAdminMeta).not.toHaveBeenCalled();
  });


  it('без токена запрос не выполняется', () => {
    useAuth.mockReturnValue({ accessToken: null, user: { role: 'admin' } });


    renderPage();


    expect(getAdminMeta).not.toHaveBeenCalled();
  });


  it('вначале показывает «Загрузка...» и подсказку', () => {
    getAdminMeta.mockReturnValue(new Promise(() => {}));


    renderPage();


    expect(screen.getByRole('heading', { level: 1, name: 'Загрузка...' })).toBeInTheDocument();
    expect(screen.getByText('Загружаем данные...')).toBeInTheDocument();
  });


  it('запрашивает справочник и записи с токеном', async () => {
    renderPage();


    await ready();


    expect(getAdminMeta).toHaveBeenCalledWith('tok');
    expect(listEntity).toHaveBeenCalledWith({ token: 'tok', entity: 'events' });
  });


  it('показывает заголовок и навигацию', async () => {
    renderPage();


    expect(await ready()).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Разделы настроек' })).toBeInTheDocument();
    expect(screen.queryByText('Загружаем данные...')).toBeNull();
  });


  it('при ошибке показывает её текст и не рисует форму', async () => {
    getAdminMeta.mockRejectedValue(new Error('Нет связи'));


    renderPage();


    expect(await screen.findByRole('alert')).toHaveTextContent('Нет связи');
    expect(screen.getByRole('heading', { level: 1, name: 'Загрузка...' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Добавить' })).toBeNull();
  });


  it('при пустом списке показывает сообщение', async () => {
    listEntity.mockResolvedValue([]);


    renderPage();


    await ready();


    expect(screen.getByText('Записей пока нет.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });


  it('при смене раздела загружает новые данные', async () => {
    const { rerender } = renderPage('events');


    await ready();


    rerender(
      <MemoryRouter>
        <AdminDataPage entity="hotels" />
      </MemoryRouter>
    );


    expect(await ready('Отели')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Новое: отель' })).toBeInTheDocument();
    expect(listEntity).toHaveBeenCalledWith({ token: 'tok', entity: 'hotels' });
  });
});


describe('AdminDataPage: таблица', () => {
  it('показывает заголовки столбцов', async () => {
    renderPage();


    await ready();


    ['Название', 'Категория', 'Цена', 'Начало', 'Постоянное'].forEach((name) => {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    });
  });


  it('форматирует обычную строку', async () => {
    renderPage();


    await ready();


    const cells = cellsOf(1);


    expect(cells[0]).toBe('Фестиваль');
    expect(cells[1]).toBe('Спорт');
    expect(cells[2]).toMatch(/1\s500\s₽/);
    expect(cells[3]).toBe('2027-03-10');
    expect(cells[4]).toBe('Нет');
  });


  it('постоянное событие: «Без дат», пустая цена — прочерк, «Да»', async () => {
    renderPage();


    await ready();


    const cells = cellsOf(2);


    expect(cells[3]).toBe('Без дат');
    expect(cells[2]).toBe('—');
    expect(cells[4]).toBe('Да');
  });


  it('нулевая цена, неизвестная категория и булево true', async () => {
    renderPage();


    await ready();


    const cells = cellsOf(3);


    expect(cells[2]).toMatch(/^0\s₽$/);
    expect(cells[1]).toBe('unknown');
    expect(cells[4]).toBe('Да');
  });


  it('форматирует проценты', async () => {
    renderPage('hotels');


    await ready('Отели');


    expect(cellsOf(1)[2]).toBe('15%');
    expect(cellsOf(2)[2]).toBe('0%');
  });
});


describe('AdminDataPage: сортировка', () => {
  it('клик по заголовку: по возрастанию, по убыванию, без сортировки', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();


    const header = screen.getByRole('columnheader', { name: 'Название' });
    const button = within(header).getByRole('button');


    expect(header).toHaveAttribute('aria-sort', 'none');


    await user.click(button);


    expect(titlesInTable()).toEqual(['Бесплатное', 'Парк', 'Фестиваль']);
    expect(header).toHaveAttribute('aria-sort', 'ascending');


    await user.click(button);


    expect(titlesInTable()).toEqual(['Фестиваль', 'Парк', 'Бесплатное']);
    expect(header).toHaveAttribute('aria-sort', 'descending');


    await user.click(button);


    expect(titlesInTable()).toEqual(['Фестиваль', 'Парк', 'Бесплатное']);
    expect(header).toHaveAttribute('aria-sort', 'none');
  });


  it('пустые значения всегда в конце', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();


    const button = within(screen.getByRole('columnheader', { name: 'Цена' })).getByRole('button');


    await user.click(button);


    expect(titlesInTable()).toEqual(['Бесплатное', 'Фестиваль', 'Парк']);


    await user.click(button);


    expect(titlesInTable()).toEqual(['Фестиваль', 'Бесплатное', 'Парк']);
  });


  it('панель сортировки выбирает колонку', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.selectOptions(screen.getByLabelText('Сортировка'), 'title');


    expect(titlesInTable()).toEqual(['Бесплатное', 'Парк', 'Фестиваль']);
  });
});


describe('AdminDataPage: форма', () => {
  it('для нового события показывает заголовок и значения по умолчанию', async () => {
    renderPage();


    await ready();


    expect(screen.getByRole('heading', { level: 2, name: 'Новое: событие' })).toBeInTheDocument();
    expect(screen.getByLabelText('Название')).toHaveValue('');
    expect(screen.getByLabelText('Категория')).toHaveValue('music');
    expect(screen.getByRole('checkbox', { name: 'Постоянное событие' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Добавить' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отменить' })).toBeNull();
  });


  it('для отеля: логическое поле включено, число по умолчанию 0', async () => {
    renderPage('hotels');


    await ready('Отели');


    expect(screen.getByRole('checkbox', { name: 'Активен' })).toBeChecked();
    expect(screen.getByLabelText('Скидка')).toHaveValue('0');
  });


  it('списки городов и стран содержат подписи', async () => {
    renderPage();


    await ready();


    const city = screen.getByLabelText('Город');


    expect(Array.from(city.options).map((option) => option.text)).toEqual([
      'Выберите город',
      'Рим — Италия'
    ]);
  });


  it('список стран содержит заглушку', async () => {
    renderPage('hotels');


    await ready('Отели');


    const country = screen.getByLabelText('Страна');


    expect(Array.from(country.options).map((option) => option.text)).toEqual([
      'Выберите страну',
      'Италия'
    ]);
  });


  it('поля имеют нужные типы и ограничения', async () => {
    renderPage();


    await ready();


    expect(screen.getByLabelText('Начало')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('Цена')).toHaveAttribute('inputmode', 'decimal');
    expect(screen.getByLabelText('Цена')).toHaveAttribute('maxlength', '12');
    expect(screen.getByLabelText('Ссылка на фото')).toHaveAttribute('maxlength', '500');
    expect(screen.getByLabelText('Название')).toHaveAttribute('maxlength', '120');
    expect(screen.getByLabelText('Описание')).toHaveAttribute('maxlength', '50');
  });


  it('целое число получает числовую клавиатуру', async () => {
    renderPage('hotels');


    await ready('Отели');


    expect(screen.getByLabelText('Звёзды')).toHaveAttribute('inputmode', 'numeric');
  });
});


describe('AdminDataPage: очистка ввода', () => {
  it('убирает угловые скобки из текстового поля', async () => {
    renderPage();


    await ready();


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: '<b>Фест' } });


    expect(screen.getByLabelText('Название')).toHaveValue('bФест');
  });


  it('оставляет в целом числе только цифры', async () => {
    renderPage('hotels');


    await ready('Отели');


    fireEvent.change(screen.getByLabelText('Звёзды'), { target: { value: '4a' } });


    expect(screen.getByLabelText('Звёзды')).toHaveValue('4');
  });


  it('приводит запятую в сумме к точке', async () => {
    renderPage();


    await ready();


    fireEvent.change(screen.getByLabelText('Цена'), { target: { value: '12,5' } });


    expect(screen.getByLabelText('Цена')).toHaveValue('12.5');
  });


  it('убирает пробелы из ссылки', async () => {
    renderPage();


    await ready();


    fireEvent.change(screen.getByLabelText('Ссылка на фото'), {
      target: { value: 'https://a.ru/x y.png' }
    });


    expect(screen.getByLabelText('Ссылка на фото')).toHaveValue('https://a.ru/xy.png');
  });


  it('в многострочном тексте убирает угловые скобки', async () => {
    renderPage();


    await ready();


    fireEvent.change(screen.getByLabelText('Описание'), { target: { value: '<i>текст' } });


    expect(screen.getByLabelText('Описание')).toHaveValue('iтекст');
  });
});


describe('AdminDataPage: проверка формы', () => {
  async function submitWith(user, setup) {
    renderPage();


    await ready();


    await setup?.(user);
    await user.click(screen.getByRole('button', { name: 'Добавить' }));
  }


  it('требует название', async () => {
    const user = userEvent.setup();


    await submitWith(user);


    expect(screen.getByRole('alert')).toHaveTextContent('Заполните поле «Название».');
    expect(createEntity).not.toHaveBeenCalled();
  });


  it('требует город', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Фестиваль' } });
    });


    expect(screen.getByRole('alert')).toHaveTextContent('Заполните поле «Город».');
  });


  it('слишком короткое название', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Ф' } });
      await user.selectOptions(screen.getByLabelText('Город'), '1');
    });


    expect(screen.getByRole('alert')).toHaveTextContent('Поле «Название» слишком короткое.');
  });


  it('требует даты для непостоянного события', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Фестиваль' } });
      await user.selectOptions(screen.getByLabelText('Город'), '1');
    });


    expect(screen.getByRole('alert')).toHaveTextContent(
      'Укажите даты начала и окончания или отметьте событие как постоянное.'
    );
  });


  it('дата окончания не раньше даты начала', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      await fillValidEvent(user);
      fireEvent.change(screen.getByLabelText('Окончание'), { target: { value: '2027-03-01' } });
    });


    expect(screen.getByRole('alert')).toHaveTextContent(
      'Дата окончания не может быть раньше даты начала.'
    );
  });


  it('некорректное число в цене', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      await fillValidEvent(user);
      fireEvent.change(screen.getByLabelText('Цена'), { target: { value: '.' } });
    });


    expect(screen.getByRole('alert')).toHaveTextContent('Поле «Цена»: введите число.');
  });


  it('цена выше максимума', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      await fillValidEvent(user);
      fireEvent.change(screen.getByLabelText('Цена'), { target: { value: '2000000' } });
    });


    expect(screen.getByRole('alert')).toHaveTextContent('Поле «Цена»: не больше 1000000.');
  });


  it('некорректная ссылка', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      await fillValidEvent(user);
      fireEvent.change(screen.getByLabelText('Ссылка на фото'), {
        target: { value: 'ftp://x.ru/a.png' }
      });
    });


    expect(screen.getByRole('alert')).toHaveTextContent(
      'Поле «Ссылка на фото»: введите корректную ссылку.'
    );
  });


  it('относительная ссылка допустима', async () => {
    const user = userEvent.setup();


    await submitWith(user, async () => {
      await fillValidEvent(user);
      fireEvent.change(screen.getByLabelText('Ссылка на фото'), {
        target: { value: '/images/a.jpg' }
      });
    });


    expect(createEntity).toHaveBeenCalledTimes(1);
  });


  it('у отеля пустые звёзды — ошибка', async () => {
    const user = userEvent.setup();


    renderPage('hotels');


    await ready('Отели');


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Hotel Roma' } });
    await user.selectOptions(screen.getByLabelText('Страна'), '1');
    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(screen.getByRole('alert')).toHaveTextContent('Заполните поле «Звёзды».');
  });


  it.each([
    ['0', 'Поле «Звёзды»: не меньше 1.'],
    ['6', 'Поле «Звёзды»: не больше 5.']
  ])('звёзды %s — «%s»', async (value, text) => {
    const user = userEvent.setup();


    renderPage('hotels');


    await ready('Отели');


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Hotel Roma' } });
    fireEvent.change(screen.getByLabelText('Звёзды'), { target: { value: value } });
    await user.selectOptions(screen.getByLabelText('Страна'), '1');
    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });
});


describe('AdminDataPage: постоянное событие', () => {
  it('отметка скрывает поля дат', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.click(screen.getByRole('checkbox', { name: 'Постоянное событие' }));


    expect(screen.queryByLabelText('Начало')).toBeNull();
    expect(screen.queryByLabelText('Окончание')).toBeNull();
  });


  it('постоянное событие сохраняется без дат', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Парк' } });
    await user.selectOptions(screen.getByLabelText('Город'), '1');
    await user.click(screen.getByRole('checkbox', { name: 'Постоянное событие' }));
    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(createEntity).toHaveBeenCalledWith({
      token: 'tok',
      entity: 'events',
      values: expect.objectContaining({ isPermanent: true, startsAt: '', endsAt: '' })
    });
  });


  it('снятие отметки возвращает поля дат', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();


    const box = screen.getByRole('checkbox', { name: 'Постоянное событие' });


    await user.click(box);
    await user.click(box);


    expect(screen.getByLabelText('Начало')).toBeInTheDocument();
  });


  it('при снятии отметки служебные даты очищаются', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Изменить' })[1]);


    expect(screen.queryByLabelText('Начало')).toBeNull();


    await user.click(screen.getByRole('checkbox', { name: 'Постоянное событие' }));


    expect(screen.getByLabelText('Начало')).toHaveValue('');
    expect(screen.getByLabelText('Окончание')).toHaveValue('');
  });
});


describe('AdminDataPage: добавление', () => {
  it('отправляет данные, показывает сообщение и перезагружает список', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await fillValidEvent(user);
    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(createEntity).toHaveBeenCalledWith({
      token: 'tok',
      entity: 'events',
      values: {
        title: 'Фестиваль огней',
        cityId: 1,
        category: 'music',
        startsAt: '2027-03-10',
        endsAt: '2027-03-12',
        isPermanent: false,
        price: '',
        imageUrl: '',
        description: ''
      }
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Запись добавлена.');
    expect(getAdminMeta).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Название')).toHaveValue('');
  });


  it('обрезает пробелы в значениях', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await fillValidEvent(user);


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Фестиваль огней  ' } });


    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(createEntity).toHaveBeenCalledWith(
      expect.objectContaining({
        values: expect.objectContaining({ title: 'Фестиваль огней' })
      })
    );
  });


  it('при ошибке сервера показывает сообщение', async () => {
    const user = userEvent.setup();


    createEntity.mockRejectedValue(new Error('Такая запись уже есть'));


    renderPage();


    await ready();
    await fillValidEvent(user);
    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(await screen.findByRole('alert')).toHaveTextContent('Такая запись уже есть');
    expect(screen.queryByRole('status')).toBeNull();
  });


  it('во время сохранения кнопки заблокированы', async () => {
    const user = userEvent.setup();
    const pending = deferred();


    createEntity.mockReturnValue(pending.promise);


    renderPage();


    await ready();
    await fillValidEvent(user);
    await user.click(screen.getByRole('button', { name: 'Добавить' }));


    expect(await screen.findByRole('button', { name: 'Сохраняем...' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Изменить' })[0]).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Удалить' })[0]).toBeDisabled();


    pending.resolve({});


    expect(await screen.findByRole('status')).toBeInTheDocument();
  });
});


describe('AdminDataPage: редактирование', () => {
  it('заполняет форму данными строки', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Изменить' })[0]);


    expect(screen.getByRole('heading', { level: 2, name: 'Редактирование: событие' })).toBeInTheDocument();
    expect(screen.getByLabelText('Название')).toHaveValue('Фестиваль');
    expect(screen.getByLabelText('Город')).toHaveValue('1');
    expect(screen.getByLabelText('Категория')).toHaveValue('sport');
    expect(screen.getByLabelText('Цена')).toHaveValue('1500');
    expect(screen.getByLabelText('Ссылка на фото')).toHaveValue('');
    expect(screen.getByLabelText('Описание')).toHaveValue('Описание');
    expect(screen.getByRole('checkbox', { name: 'Постоянное событие' })).not.toBeChecked();
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });


  it('сохраняет изменения', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Изменить' })[0]);


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Новое название' } });


    await user.click(screen.getByRole('button', { name: 'Сохранить' }));


    expect(updateEntity).toHaveBeenCalledWith({
      token: 'tok',
      entity: 'events',
      id: 1,
      values: expect.objectContaining({ title: 'Новое название', price: '1500' })
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Изменения сохранены.');
    expect(screen.getByRole('heading', { level: 2, name: 'Новое: событие' })).toBeInTheDocument();
  });


  it('«Отменить» возвращает пустую форму и убирает ошибку', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Изменить' })[0]);


    fireEvent.change(screen.getByLabelText('Название'), { target: { value: '' } });


    await user.click(screen.getByRole('button', { name: 'Сохранить' }));


    expect(screen.getByRole('alert')).toBeInTheDocument();


    await user.click(screen.getByRole('button', { name: 'Отменить' }));


    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Новое: событие' })).toBeInTheDocument();
    expect(screen.getByLabelText('Название')).toHaveValue('');
  });


  it('при редактировании отеля логическое значение берётся из строки', async () => {
    const user = userEvent.setup();


    renderPage('hotels');


    await ready('Отели');
    await user.click(screen.getAllByRole('button', { name: 'Изменить' })[1]);


    expect(screen.getByRole('checkbox', { name: 'Активен' })).not.toBeChecked();
    expect(screen.getByLabelText('Скидка')).toHaveValue('0');
  });
});


describe('AdminDataPage: удаление', () => {
  it('без подтверждения запись не удаляется', async () => {
    const user = userEvent.setup();


    window.confirm.mockReturnValue(false);


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Удалить' })[0]);


    expect(window.confirm).toHaveBeenCalledWith('Удалить запись без возможности восстановления?');
    expect(deleteEntity).not.toHaveBeenCalled();
  });


  it('после подтверждения удаляет и перезагружает список', async () => {
    const user = userEvent.setup();


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Удалить' })[1]);


    expect(deleteEntity).toHaveBeenCalledWith({ token: 'tok', entity: 'events', id: 2 });
    expect(await screen.findByRole('status')).toHaveTextContent('Запись удалена.');
    expect(getAdminMeta).toHaveBeenCalledTimes(2);
  });


  it('при ошибке показывает сообщение', async () => {
    const user = userEvent.setup();


    deleteEntity.mockRejectedValue(new Error('Запись используется'));


    renderPage();


    await ready();
    await user.click(screen.getAllByRole('button', { name: 'Удалить' })[0]);


    expect(await screen.findByRole('alert')).toHaveTextContent('Запись используется');
  });
});