import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { removeRequest } from '../../src/api/adminManage';
import { getAdminRequests, updateRequestStatus } from '../../src/api/trips';
import AdminRequestsPage from '../../src/pages/AdminRequestsPage';
import { useAuth } from '../../src/store/useAuth';


vi.mock('../../src/api/adminManage', () => ({ removeRequest: vi.fn() }));


vi.mock('../../src/api/trips', () => ({
  getAdminRequests: vi.fn(),
  updateRequestStatus: vi.fn()
}));


vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));


vi.mock('../../src/components/Select', () => import('../helpers/stubSelect'));


function makeRequest(overrides = {}) {
  return {
    requestId: 1,
    status: 'new',
    startDate: '2027-01-10',
    endDate: '2027-01-17',
    travelers: 2,
    total: 150000,
    contactName: 'Иван Петров',
    contactPhone: '+79991234567',
    comment: 'Позвоните после 18:00',
    snapshot: {
      countryName: 'Италия',
      current: {
        label: 'Комфорт',
        carrier: { name: 'Аэрофлот' },
        stays: [
          { cityId: 1, cityName: 'Рим', nights: 4, hotel: { name: 'Hotel Roma', stars: 4 } }
        ],
        events: [{ title: 'Концерт' }, { title: 'Фестиваль' }]
      }
    },
    ...overrides
  };
}


function renderPage() {
  return render(
    <MemoryRouter>
      <AdminRequestsPage />
    </MemoryRouter>
  );
}


beforeEach(() => {
  getAdminRequests.mockReset();
  updateRequestStatus.mockReset();
  removeRequest.mockReset();


  useAuth.mockReturnValue({ accessToken: 'tok', user: { role: 'admin' } });
  getAdminRequests.mockResolvedValue([makeRequest()]);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});


afterEach(() => {
  vi.restoreAllMocks();
});


describe('AdminRequestsPage: доступ', () => {
  it.each([
    ['обычному пользователю', { accessToken: 'tok', user: { role: 'user' } }],
    ['менеджеру', { accessToken: 'tok', user: { role: 'manager' } }],
    ['гостю', { accessToken: null, user: null }]
  ])('отказывает %s', (_who, auth) => {
    useAuth.mockReturnValue(auth);


    renderPage();


    expect(
      screen.getByText('Доступ запрещён. Раздел доступен только администратору.')
    ).toBeInTheDocument();
    expect(getAdminRequests).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Заявки' })).toBeNull();
  });


  it('администратору показывает заголовок и навигацию', async () => {
    renderPage();


    expect(screen.getByRole('heading', { level: 1, name: 'Заявки' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Разделы настроек' })).toBeInTheDocument();


    await screen.findByText('Италия');
  });
});


describe('AdminRequestsPage: загрузка', () => {
  it('запрашивает заявки с токеном', async () => {
    renderPage();


    await screen.findByText('Италия');


    expect(getAdminRequests).toHaveBeenCalledWith('tok');
  });


  it('показывает подсказку во время загрузки', () => {
    getAdminRequests.mockReturnValue(new Promise(() => {}));


    renderPage();


    expect(screen.getByText('Загружаем заявки...')).toBeInTheDocument();
  });


  it('при пустом списке показывает сообщение', async () => {
    getAdminRequests.mockResolvedValue([]);


    renderPage();


    expect(await screen.findByText('Заявок пока нет.')).toBeInTheDocument();
  });


  it('при ошибке показывает её текст', async () => {
    getAdminRequests.mockRejectedValue(new Error('Нет доступа'));


    renderPage();


    expect(await screen.findByRole('alert')).toHaveTextContent('Нет доступа');
  });
});


describe('AdminRequestsPage: карточка заявки', () => {
  it('показывает страну, даты и вариант', async () => {
    const { container } = renderPage();


    await screen.findByText('Италия');


    const meta = container.querySelector('.ct-trip-head .ct-meta').textContent;


    expect(meta).toMatch(/10\sянв/);
    expect(meta).toMatch(/17\sянв/);
    expect(meta).toMatch(/2\sчел\./);
    expect(meta).toContain('вариант «Комфорт»');
  });


  it('показывает контакт и комментарий', async () => {
    renderPage();


    expect(
      await screen.findByText('Иван Петров, +79991234567 · «Позвоните после 18:00»')
    ).toBeInTheDocument();
  });


  it('без комментария кавычек нет', async () => {
    getAdminRequests.mockResolvedValue([makeRequest({ comment: '' })]);


    renderPage();


    expect(await screen.findByText('Иван Петров, +79991234567')).toBeInTheDocument();
  });


  it('без снимка тура показывает «Тур» и не рисует состав', async () => {
    getAdminRequests.mockResolvedValue([makeRequest({ snapshot: null })]);


    renderPage();


    expect(await screen.findByRole('heading', { level: 3, name: 'Тур' })).toBeInTheDocument();
    expect(screen.queryByText(/Перелёт/)).toBeNull();
  });


  it('показывает состав тура', async () => {
    renderPage();


    expect(await screen.findByText('Перелёт: Аэрофлот')).toBeInTheDocument();
    expect(screen.getByText('Рим, 4 ноч. — Hotel Roma (4★)')).toBeInTheDocument();
    expect(screen.getByText('События: Концерт, Фестиваль')).toBeInTheDocument();
  });


  it('показывает итоговую цену', async () => {
    const { container } = renderPage();


    await screen.findByText('Италия');


    expect(container.querySelector('.ct-price').textContent).toMatch(/150\s000\s₽/);
  });


  it.each([
    ['new', 'Новая'],
    ['confirmed', 'Подтверждена'],
    ['rejected', 'Отклонена'],
    ['cancelled', 'Отменена']
  ])('статус %s отображается как «%s»', async (status, label) => {
    getAdminRequests.mockResolvedValue([makeRequest({ status })]);


    const { container } = renderPage();


    await screen.findByText('Италия');


    expect(container.querySelector('.ct-status').textContent).toBe(label);
    expect(container.querySelector('.ct-status')).toHaveClass(`ct-status-${status}`);
  });
});


describe('AdminRequestsPage: сортировка', () => {
  const twoRequests = () => [
    makeRequest({ requestId: 1, contactName: 'Борис', total: 300000 }),
    makeRequest({ requestId: 2, contactName: 'Анна', total: 100000 })
  ];


  const order = (container) =>
    Array.from(container.querySelectorAll('.ct-trip')).map((node) =>
      node.textContent.includes('Анна') ? 'Анна' : 'Борис'
    );


  it('по умолчанию порядок как пришёл с сервера', async () => {
    getAdminRequests.mockResolvedValue(twoRequests());


    const { container } = renderPage();


    await screen.findAllByText('Италия');


    expect(order(container)).toEqual(['Борис', 'Анна']);
  });


  it('сортирует по стоимости и меняет направление', async () => {
    const user = userEvent.setup();


    getAdminRequests.mockResolvedValue(twoRequests());


    const { container } = renderPage();


    await user.selectOptions(await screen.findByLabelText('Сортировка'), 'total');


    expect(order(container)).toEqual(['Анна', 'Борис']);


    await user.click(screen.getByRole('button', { name: /По возрастанию/ }));


    expect(order(container)).toEqual(['Борис', 'Анна']);
  });


  it('панели сортировки нет, если заявок нет', async () => {
    getAdminRequests.mockResolvedValue([]);


    renderPage();


    await screen.findByText('Заявок пока нет.');


    expect(screen.queryByLabelText('Сортировка')).toBeNull();
  });
});


describe('AdminRequestsPage: смена статуса', () => {
  it.each(['new', 'confirmed', 'rejected'])(
    'у заявки со статусом %s есть выбор статуса',
    async (status) => {
      getAdminRequests.mockResolvedValue([makeRequest({ status })]);


      renderPage();


      expect(await screen.findByLabelText('Статус заявки')).toHaveValue(status);
    }
  );


  it('у отменённой заявки выбора статуса нет', async () => {
    getAdminRequests.mockResolvedValue([makeRequest({ status: 'cancelled' })]);


    renderPage();


    await screen.findByText('Италия');


    expect(screen.queryByLabelText('Статус заявки')).toBeNull();
  });


  it('предлагает три статуса', async () => {
    renderPage();


    const select = await screen.findByLabelText('Статус заявки');


    expect(Array.from(select.options).map((option) => option.text)).toEqual([
      'Новая',
      'Подтверждена',
      'Отклонена'
    ]);
  });


  it('меняет статус и перезагружает список', async () => {
    const user = userEvent.setup();


    updateRequestStatus.mockResolvedValue({});
    getAdminRequests
      .mockResolvedValueOnce([makeRequest()])
      .mockResolvedValueOnce([makeRequest({ status: 'confirmed' })]);


    renderPage();


    await user.selectOptions(await screen.findByLabelText('Статус заявки'), 'confirmed');


    expect(updateRequestStatus).toHaveBeenCalledWith({
      token: 'tok',
      requestId: 1,
      status: 'confirmed'
    });
    expect(await screen.findByLabelText('Статус заявки')).toHaveValue('confirmed');
    expect(getAdminRequests).toHaveBeenCalledTimes(2);
  });


  it('при ошибке показывает сообщение', async () => {
    const user = userEvent.setup();


    updateRequestStatus.mockRejectedValue(new Error('Нельзя изменить статус'));


    renderPage();


    await user.selectOptions(await screen.findByLabelText('Статус заявки'), 'rejected');


    expect(await screen.findByRole('alert')).toHaveTextContent('Нельзя изменить статус');
  });
});


describe('AdminRequestsPage: удаление', () => {
  it('без подтверждения заявка не удаляется', async () => {
    const user = userEvent.setup();


    window.confirm.mockReturnValue(false);


    renderPage();


    await user.click(await screen.findByRole('button', { name: 'Удалить' }));


    expect(window.confirm).toHaveBeenCalledWith(
      'Удалить заявку Иван Петров (+79991234567) без возможности восстановления?'
    );
    expect(removeRequest).not.toHaveBeenCalled();
  });


  it('после подтверждения удаляет и обновляет список', async () => {
    const user = userEvent.setup();


    removeRequest.mockResolvedValue({});
    getAdminRequests
      .mockResolvedValueOnce([makeRequest()])
      .mockResolvedValueOnce([]);


    renderPage();


    await user.click(await screen.findByRole('button', { name: 'Удалить' }));


    expect(removeRequest).toHaveBeenCalledWith({ token: 'tok', requestId: 1 });
    expect(await screen.findByRole('status')).toHaveTextContent('Заявка удалена.');
    expect(await screen.findByText('Заявок пока нет.')).toBeInTheDocument();
  });


  it('при ошибке удаления показывает сообщение', async () => {
    const user = userEvent.setup();


    removeRequest.mockRejectedValue(new Error('Не найдено'));


    renderPage();


    await user.click(await screen.findByRole('button', { name: 'Удалить' }));


    expect(await screen.findByRole('alert')).toHaveTextContent('Не найдено');
    expect(screen.queryByRole('status')).toBeNull();
  });


  it('несколько заявок: удаляется выбранная', async () => {
    const user = userEvent.setup();


    removeRequest.mockResolvedValue({});
    getAdminRequests.mockResolvedValue([
      makeRequest({ requestId: 1 }),
      makeRequest({ requestId: 2, contactName: 'Пётр Сидоров' })
    ]);


    renderPage();


    const buttons = await screen.findAllByRole('button', { name: 'Удалить' });


    await user.click(buttons[1]);


    expect(removeRequest).toHaveBeenCalledWith({ token: 'tok', requestId: 2 });
    expect(within(document.body).getAllByRole('listitem').length).toBeGreaterThan(0);
  });
});