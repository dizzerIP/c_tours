import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProfilePage from '../../src/pages/ProfilePage';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));

vi.mock('../../src/components/MyTrips', async () => {
  const { createElement } = await import('react');

  return { default: () => createElement('div', null, 'my-trips-component') };
});

const baseUser = {
  fullName: 'Иван Петров',
  email: 'a@b.ru',
  phoneNumber: '+79991234567',
  role: 'user'
};

let logout;
let updateProfile;

function setUser(user = baseUser) {
  useAuth.mockReturnValue({ user, logout, updateProfile });
}

beforeEach(() => {
  logout = vi.fn();
  updateProfile = vi.fn().mockResolvedValue({});
  setUser();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const nameField = () => screen.getByLabelText('Имя');
const emailField = () => screen.getByLabelText('Электронная почта');
const submit = () => screen.getByRole('button', { name: 'Сохранить изменения' });

describe('ProfilePage: отображение', () => {
  it('показывает заголовок', () => {
    render(<ProfilePage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Личный кабинет' })
    ).toBeInTheDocument();
  });

  it('показывает телефон', () => {
    render(<ProfilePage />);

    expect(screen.getByText('+79991234567')).toBeInTheDocument();
  });

  it.each([
    ['user', 'Пользователь'],
    ['manager', 'Менеджер'],
    ['admin', 'Администратор'],
    ['guest', 'guest']
  ])('роль %s отображается как «%s»', (role, label) => {
    setUser({ ...baseUser, role });

    render(<ProfilePage />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('заполняет поля данными пользователя', () => {
    render(<ProfilePage />);

    expect(nameField()).toHaveValue('Иван Петров');
    expect(emailField()).toHaveValue('a@b.ru');
  });

  it('пустые данные дают пустые поля', () => {
    setUser({ phoneNumber: '+7', role: 'user' });

    render(<ProfilePage />);

    expect(nameField()).toHaveValue('');
    expect(emailField()).toHaveValue('');
  });

  it('обновляет поля при смене пользователя', () => {
    const { rerender } = render(<ProfilePage />);

    setUser({ ...baseUser, fullName: 'Пётр Сидоров', email: 'p@b.ru' });
    rerender(<ProfilePage />);

    expect(nameField()).toHaveValue('Пётр Сидоров');
    expect(emailField()).toHaveValue('p@b.ru');
  });

  it('показывает список заявок', () => {
    render(<ProfilePage />);

    expect(screen.getByText('my-trips-component')).toBeInTheDocument();
  });

  it('ограничивает длину полей', () => {
    render(<ProfilePage />);

    expect(nameField()).toHaveAttribute('maxlength', '100');
    expect(emailField()).toHaveAttribute('maxlength', '254');
  });
});

describe('ProfilePage: ввод', () => {
  it('убирает из имени недопустимые символы', () => {
    render(<ProfilePage />);

    fireEvent.change(nameField(), { target: { value: 'Пётр1@' } });

    expect(nameField()).toHaveValue('Пётр');
  });

  it('убирает из почты недопустимые символы', () => {
    render(<ProfilePage />);

    fireEvent.change(emailField(), { target: { value: 'Юзер a@@b.ru' } });

    expect(emailField()).toHaveValue('a@b.ru');
  });
});

describe('ProfilePage: сохранение', () => {
  it('отправляет обрезанные значения и показывает подтверждение', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    fireEvent.change(nameField(), { target: { value: 'Пётр Сидоров ' } });
    fireEvent.change(emailField(), { target: { value: 'p@b.ru' } });

    await user.click(submit());

    expect(updateProfile).toHaveBeenCalledWith({
      fullName: 'Пётр Сидоров',
      email: 'p@b.ru'
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Изменения сохранены.'
    );
  });

  it('разрешает пустое имя и пустую почту', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    fireEvent.change(nameField(), { target: { value: '' } });
    fireEvent.change(emailField(), { target: { value: '' } });

    await user.click(submit());

    expect(updateProfile).toHaveBeenCalledWith({ fullName: '', email: '' });
  });

  it('слишком короткое имя не отправляется', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    fireEvent.change(nameField(), { target: { value: 'А' } });

    await user.click(submit());

    expect(screen.getByRole('alert')).toHaveTextContent('Имя слишком короткое.');
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('некорректная почта не отправляется', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    fireEvent.change(emailField(), { target: { value: 'abc' } });

    await user.click(submit());

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Введите корректный адрес электронной почты.'
    );
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('при ошибке сервера показывает её текст', async () => {
    const user = userEvent.setup();

    updateProfile.mockRejectedValue(new Error('Почта уже занята'));

    render(<ProfilePage />);

    await user.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent('Почта уже занята');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('во время сохранения блокирует форму', async () => {
    const user = userEvent.setup();

    let finish;

    updateProfile.mockReturnValue(new Promise((resolve) => (finish = resolve)));

    render(<ProfilePage />);

    await user.click(submit());

    expect(
      await screen.findByRole('button', { name: 'Сохраняем...' })
    ).toBeDisabled();
    expect(nameField()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Отменить' })).toBeDisabled();

    finish({});

    expect(await screen.findByRole('status')).toBeInTheDocument();
  });

  it('новое сохранение очищает прежнюю ошибку', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    fireEvent.change(emailField(), { target: { value: 'abc' } });
    await user.click(submit());

    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(emailField(), { target: { value: 'ok@b.ru' } });
    await user.click(submit());

    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('ProfilePage: отмена и выход', () => {
  it('«Отменить» возвращает исходные значения и очищает сообщения', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    fireEvent.change(nameField(), { target: { value: 'Другое Имя' } });
    fireEvent.change(emailField(), { target: { value: 'abc' } });

    await user.click(submit());

    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Отменить' }));

    expect(nameField()).toHaveValue('Иван Петров');
    expect(emailField()).toHaveValue('a@b.ru');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('выход вызывает logout после подтверждения', async () => {
    const user = userEvent.setup();

    render(<ProfilePage />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(logout).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Да, выйти' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });
});

describe('ProfilePage: пользователь не определён', () => {
  it.fails('BUG №32: страница не падает, если пользователя нет', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    setUser(null);

    expect(() => render(<ProfilePage />)).not.toThrow();
  });
});