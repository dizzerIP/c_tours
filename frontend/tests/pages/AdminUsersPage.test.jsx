import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeUserRole,
  changeUserStatus,
  listUsers,
  removeUser
} from '../../src/api/adminManage';
import AdminUsersPage from '../../src/pages/AdminUsersPage';
import { useAuth } from '../../src/store/useAuth';


vi.mock('../../src/api/adminManage', () => ({
  listUsers: vi.fn(),
  changeUserRole: vi.fn(),
  changeUserStatus: vi.fn(),
  removeUser: vi.fn()
}));


vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));


vi.mock('../../src/components/Select', () => import('../helpers/stubSelect'));


const users = [
  {
    userId: 1,
    phoneNumber: '+79990000001',
    fullName: 'Админ Главный',
    email: 'admin@b.ru',
    role: 'admin',
    status: 'active',
    requestsCount: 0,
    createdAt: '2026-01-05T10:00:00Z'
  },
  {
    userId: 2,
    phoneNumber: '+79990000002',
    fullName: 'Иван Петров',
    email: 'ivan@b.ru',
    role: 'user',
    status: 'active',
    requestsCount: 3,
    createdAt: '2026-02-10T10:00:00Z'
  },
  {
    userId: 3,
    phoneNumber: '+79990000003',
    fullName: '',
    email: '',
    role: 'manager',
    status: 'blocked',
    requestsCount: 1,
    createdAt: 'не дата'
  },
  {
    userId: 4,
    phoneNumber: '+79990000004',
    fullName: 'Удалённый',
    email: 'del@b.ru',
    role: 'user',
    status: 'deleted',
    requestsCount: 0,
    createdAt: '2026-03-01T10:00:00Z'
  },
  {
    userId: 5,
    phoneNumber: '+79990000005',
    fullName: 'Второй админ',
    email: 'admin2@b.ru',
    role: 'admin',
    status: 'active',
    requestsCount: 0,
    createdAt: '2026-04-01T10:00:00Z'
  }
];


function renderPage() {
  return render(
    <MemoryRouter>
      <AdminUsersPage />
    </MemoryRouter>
  );
}


const rowOf = (phone) => screen.getByText(phone).closest('tr');


const phonesInTable = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);


const sortButton = (name) =>
  within(screen.getByRole('columnheader', { name })).getByRole('button');


function deferred() {
  let resolve;


  const promise = new Promise((res) => {
    resolve = res;
  });


  return { promise, resolve };
}


beforeEach(() => {
  [listUsers, changeUserRole, changeUserStatus, removeUser].forEach((fn) => fn.mockReset());


  useAuth.mockReturnValue({ accessToken: 'tok', user: { userId: 1, role: 'admin' } });
  listUsers.mockResolvedValue(users);
  changeUserRole.mockResolvedValue({});
  changeUserStatus.mockResolvedValue({});
  removeUser.mockResolvedValue({});


  vi.spyOn(window, 'confirm').mockReturnValue(true);
});


afterEach(() => {
  vi.restoreAllMocks();
});


describe('AdminUsersPage: доступ и загрузка', () => {
  it.each([
    ['обычному пользователю', { accessToken: 't', user: { userId: 9, role: 'user' } }],
    ['гостю', { accessToken: null, user: null }]
  ])('отказывает %s', (_who, auth) => {
    useAuth.mockReturnValue(auth);


    renderPage();


    expect(
      screen.getByText('Доступ запрещён. Раздел доступен только администратору.')
    ).toBeInTheDocument();
    expect(listUsers).not.toHaveBeenCalled();
  });


  it('показывает заголовок и навигацию', async () => {
    renderPage();


    expect(screen.getByRole('heading', { level: 1, name: 'Аккаунты' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Разделы настроек' })).toBeInTheDocument();


    await screen.findByText('+79990000002');
  });


  it('запрашивает список с токеном', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    expect(listUsers).toHaveBeenCalledWith('tok');
  });


  it('показывает подсказку во время загрузки', () => {
    listUsers.mockReturnValue(new Promise(() => {}));


    renderPage();


    expect(screen.getByText('Загружаем аккаунты...')).toBeInTheDocument();
  });


  it('при ошибке показывает её текст', async () => {
    listUsers.mockRejectedValue(new Error('Нет доступа'));


    renderPage();


    expect(await screen.findByRole('alert')).toHaveTextContent('Нет доступа');
  });


  it('при пустом списке показывает сообщение', async () => {
    listUsers.mockResolvedValue([]);


    renderPage();


    expect(await screen.findByText('Аккаунты не найдены.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});


describe('AdminUsersPage: таблица', () => {
  it('показывает заголовки столбцов', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    ['Телефон', 'Имя', 'Почта', 'Роль', 'Статус', 'Заявок', 'Создан'].forEach((name) => {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    });
  });


  it('показывает данные пользователя', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    const row = within(rowOf('+79990000002'));


    expect(row.getByText('Иван Петров')).toBeInTheDocument();
    expect(row.getByText('ivan@b.ru')).toBeInTheDocument();
    expect(row.getByText('3')).toBeInTheDocument();
    expect(row.getByText(/10\.02\.2026/)).toBeInTheDocument();
  });


  it('для пустых имени и почты показывает прочерки', async () => {
    renderPage();


    await screen.findByText('+79990000003');


    expect(within(rowOf('+79990000003')).getAllByText('—').length).toBeGreaterThanOrEqual(3);
  });


  it('некорректная дата создания показывается прочерком', async () => {
    renderPage();


    await screen.findByText('+79990000003');


    const cells = within(rowOf('+79990000003')).getAllByRole('cell');


    expect(cells[6].textContent).toBe('—');
  });


  it.each([
    ['+79990000002', 'Активен', 'ct-status-confirmed'],
    ['+79990000003', 'Заблокирован', 'ct-status-rejected'],
    ['+79990000004', 'Удалён', 'ct-status-rejected']
  ])('статус пользователя %s: «%s»', async (phone, label, className) => {
    renderPage();


    await screen.findByText(phone);


    const badge = within(rowOf(phone)).getByText(label);


    expect(badge).toHaveClass(className);
  });


  it('у собственной строки нет действий и роль заблокирована', async () => {
    renderPage();


    await screen.findByText('+79990000001');


    const row = within(rowOf('+79990000001'));


    expect(row.getByText('Это вы')).toBeInTheDocument();
    expect(row.getByLabelText('Роль')).toBeDisabled();
    expect(row.queryByRole('button')).toBeNull();
  });


  it('предлагает три роли', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    const select = within(rowOf('+79990000002')).getByLabelText('Роль');


    expect(Array.from(select.options).map((option) => option.text)).toEqual([
      'Пользователь',
      'Менеджер',
      'Администратор'
    ]);
  });
});


describe('AdminUsersPage: сортировка', () => {
  const original = [
    '+79990000001',
    '+79990000002',
    '+79990000003',
    '+79990000004',
    '+79990000005'
  ];


  it('по умолчанию порядок как пришёл с сервера', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    expect(phonesInTable()).toEqual(original);
  });


  it('по числу заявок: по возрастанию, по убыванию, без сортировки', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(sortButton('Заявок'));


    expect(phonesInTable()).toEqual([
      '+79990000001',
      '+79990000004',
      '+79990000005',
      '+79990000003',
      '+79990000002'
    ]);


    await user.click(sortButton('Заявок'));


    expect(phonesInTable()).toEqual([
      '+79990000002',
      '+79990000003',
      '+79990000001',
      '+79990000004',
      '+79990000005'
    ]);


    await user.click(sortButton('Заявок'));


    expect(phonesInTable()).toEqual(original);
  });


  it('по дате создания: некорректная дата всегда в конце', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(sortButton('Создан'));


    expect(phonesInTable()).toEqual([
      '+79990000001',
      '+79990000002',
      '+79990000004',
      '+79990000005',
      '+79990000003'
    ]);


    await user.click(sortButton('Создан'));


    expect(phonesInTable()).toEqual([
      '+79990000005',
      '+79990000004',
      '+79990000002',
      '+79990000001',
      '+79990000003'
    ]);
  });


  it('по роли: сортирует по подписи', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(sortButton('Роль'));


    expect(phonesInTable()).toEqual([
      '+79990000001',
      '+79990000005',
      '+79990000003',
      '+79990000002',
      '+79990000004'
    ]);
  });


  it('панель сортировки выбирает столбец', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.selectOptions(screen.getByLabelText('Сортировка'), 'requestsCount');


    expect(phonesInTable()[4]).toBe('+79990000002');
  });


  it('сортировка работает вместе с поиском', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.type(screen.getByLabelText('Поиск'), 'admin');
    await user.click(sortButton('Телефон'));
    await user.click(sortButton('Телефон'));


    expect(phonesInTable()).toEqual(['+79990000005', '+79990000001']);
  });
});


describe('AdminUsersPage: поиск', () => {
  it.each([
    ['+79990000002', ['+79990000002']],
    ['ИВАН', ['+79990000002']],
    ['admin2@', ['+79990000005']],
    ['admin', ['+79990000001', '+79990000005']]
  ])('запрос %p находит %j', async (query, phones) => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.type(screen.getByLabelText('Поиск'), query);


    phones.forEach((phone) => {
      expect(screen.getByText(phone)).toBeInTheDocument();
    });


    expect(screen.getAllByRole('row')).toHaveLength(phones.length + 1);
  });


  it('если ничего не найдено, показывает сообщение', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.type(screen.getByLabelText('Поиск'), 'нет такого');


    expect(screen.getByText('Аккаунты не найдены.')).toBeInTheDocument();
  });


  it('пробельный запрос показывает всех', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: '   ' } });


    expect(screen.getAllByRole('row')).toHaveLength(users.length + 1);
  });


  it('убирает из запроса угловые скобки', async () => {
    renderPage();


    await screen.findByText('+79990000002');


    fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: '<b>ив' } });


    expect(screen.getByLabelText('Поиск')).toHaveValue('bив');
  });
});


describe('AdminUsersPage: роль', () => {
  it('обычная смена роли выполняется без подтверждения', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.selectOptions(within(rowOf('+79990000002')).getByLabelText('Роль'), 'manager');


    expect(window.confirm).not.toHaveBeenCalled();
    expect(changeUserRole).toHaveBeenCalledWith({
      token: 'tok',
      userId: 2,
      role: 'manager'
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Роль изменена. Пользователю нужно войти заново.'
    );
    expect(listUsers).toHaveBeenCalledTimes(2);
  });


  it('назначение администратора требует подтверждения', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.selectOptions(within(rowOf('+79990000002')).getByLabelText('Роль'), 'admin');


    expect(window.confirm).toHaveBeenCalledWith(
      'Сделать +79990000002 администратором? Он получит полный доступ к настройкам.'
    );
    expect(changeUserRole).toHaveBeenCalledWith({ token: 'tok', userId: 2, role: 'admin' });
  });


  it('снятие прав администратора требует подтверждения', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000005');
    await user.selectOptions(within(rowOf('+79990000005')).getByLabelText('Роль'), 'user');


    expect(window.confirm).toHaveBeenCalledWith(
      'Снять права администратора у +79990000005?'
    );
    expect(changeUserRole).toHaveBeenCalledWith({ token: 'tok', userId: 5, role: 'user' });
  });


  it('отказ в подтверждении отменяет смену роли', async () => {
    const user = userEvent.setup();


    window.confirm.mockReturnValue(false);


    renderPage();


    await screen.findByText('+79990000002');
    await user.selectOptions(within(rowOf('+79990000002')).getByLabelText('Роль'), 'admin');


    expect(changeUserRole).not.toHaveBeenCalled();
  });


  it('при ошибке показывает сообщение', async () => {
    const user = userEvent.setup();


    changeUserRole.mockRejectedValue(new Error('Нельзя изменить роль'));


    renderPage();


    await screen.findByText('+79990000002');
    await user.selectOptions(within(rowOf('+79990000002')).getByLabelText('Роль'), 'manager');


    expect(await screen.findByRole('alert')).toHaveTextContent('Нельзя изменить роль');
    expect(screen.queryByRole('status')).toBeNull();
  });
});


describe('AdminUsersPage: блокировка', () => {
  it('блокирует активный аккаунт', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(within(rowOf('+79990000002')).getByRole('button', { name: 'Заблокировать' }));


    expect(window.confirm).toHaveBeenCalledWith(
      'Заблокировать аккаунт +79990000002? Войти он больше не сможет.'
    );
    expect(changeUserStatus).toHaveBeenCalledWith({
      token: 'tok',
      userId: 2,
      status: 'blocked'
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Аккаунт заблокирован.');
  });


  it('разблокирует заблокированный аккаунт', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000003');
    await user.click(within(rowOf('+79990000003')).getByRole('button', { name: 'Разблокировать' }));


    expect(window.confirm).toHaveBeenCalledWith('Разблокировать аккаунт +79990000003?');
    expect(changeUserStatus).toHaveBeenCalledWith({
      token: 'tok',
      userId: 3,
      status: 'active'
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Аккаунт разблокирован.');
  });


  it('у удалённого аккаунта блокировка недоступна', async () => {
    renderPage();


    await screen.findByText('+79990000004');


    expect(
      within(rowOf('+79990000004')).getByRole('button', { name: 'Заблокировать' })
    ).toBeDisabled();
  });


  it('отказ в подтверждении отменяет блокировку', async () => {
    const user = userEvent.setup();


    window.confirm.mockReturnValue(false);


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(within(rowOf('+79990000002')).getByRole('button', { name: 'Заблокировать' }));


    expect(changeUserStatus).not.toHaveBeenCalled();
  });
});


describe('AdminUsersPage: удаление', () => {
  it('удаляет аккаунт после подтверждения', async () => {
    const user = userEvent.setup();


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(within(rowOf('+79990000002')).getByRole('button', { name: 'Удалить' }));


    expect(window.confirm).toHaveBeenCalledWith(
      'Удалить аккаунт +79990000002 вместе с заявками (3)? Действие необратимо.'
    );
    expect(removeUser).toHaveBeenCalledWith({ token: 'tok', userId: 2 });
    expect(await screen.findByRole('status')).toHaveTextContent('Аккаунт удалён.');
  });


  it('отказ в подтверждении отменяет удаление', async () => {
    const user = userEvent.setup();


    window.confirm.mockReturnValue(false);


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(within(rowOf('+79990000002')).getByRole('button', { name: 'Удалить' }));


    expect(removeUser).not.toHaveBeenCalled();
  });


  it('при ошибке показывает сообщение', async () => {
    const user = userEvent.setup();


    removeUser.mockRejectedValue(new Error('Нельзя удалить'));


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(within(rowOf('+79990000002')).getByRole('button', { name: 'Удалить' }));


    expect(await screen.findByRole('alert')).toHaveTextContent('Нельзя удалить');
  });


  it('во время выполнения действия элементы управления заблокированы', async () => {
    const user = userEvent.setup();
    const pending = deferred();


    removeUser.mockReturnValue(pending.promise);


    renderPage();


    await screen.findByText('+79990000002');
    await user.click(within(rowOf('+79990000002')).getByRole('button', { name: 'Удалить' }));


    expect(within(rowOf('+79990000002')).getByRole('button', { name: 'Удалить' })).toBeDisabled();
    expect(within(rowOf('+79990000005')).getByLabelText('Роль')).toBeDisabled();


    pending.resolve({});


    expect(await screen.findByRole('status')).toBeInTheDocument();
  });
});