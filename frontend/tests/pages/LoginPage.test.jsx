import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  register,
  sendOtp,
  sendRegisterOtp,
  verifyOtp
} from '../../src/api/auth';
import LoginPage from '../../src/pages/LoginPage';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/api/auth', () => ({
  register: vi.fn(),
  sendOtp: vi.fn(),
  sendRegisterOtp: vi.fn(),
  verifyOtp: vi.fn()
}));

vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));

const PHONE = '+79991234567';

let completeLogin;

function renderPage(path = '/login') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage mode="register" />} />
        <Route path="/profile" element={<div>profile-page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

const phoneField = () => screen.getByLabelText('Номер телефона');
const codeField = () => screen.getByLabelText('Код подтверждения');

function typePhone(value = PHONE) {
  fireEvent.change(phoneField(), { target: { value } });
}

function typeCode(value = '123456') {
  fireEvent.change(codeField(), { target: { value } });
}

beforeEach(() => {
  [register, sendOtp, sendRegisterOtp, verifyOtp].forEach((fn) => fn.mockReset());

  completeLogin = vi.fn().mockResolvedValue(undefined);

  useAuth.mockReturnValue({
    isAuthenticated: false,
    isLoading: false,
    completeLogin
  });

  sendOtp.mockResolvedValue({ resendAfterSeconds: 30 });
  sendRegisterOtp.mockResolvedValue({ resendAfterSeconds: 30 });
  verifyOtp.mockResolvedValue({ accessToken: 'tok' });
  register.mockResolvedValue({ accessToken: 'tok' });
});

describe('LoginPage: состояния сессии', () => {
  it('во время проверки сессии показывает ожидание', () => {
    useAuth.mockReturnValue({ isAuthenticated: false, isLoading: true, completeLogin });

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Проверяем сессию...');
    expect(screen.queryByLabelText('Номер телефона')).toBeNull();
  });

  it('вошедшего пользователя перенаправляет в профиль', () => {
    useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false, completeLogin });

    renderPage();

    expect(screen.getByText('profile-page')).toBeInTheDocument();
  });
});

describe('LoginPage: оформление', () => {
  it('режим входа: заголовок и подсказка', () => {
    renderPage('/login');

    expect(
      screen.getByRole('heading', { level: 1, name: 'С возвращением' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Введите номер телефона, мы отправим код.')
    ).toBeInTheDocument();
  });

  it('режим регистрации: заголовок и подсказка', () => {
    renderPage('/register');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Создайте аккаунт' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Укажите данные, затем подтвердите номер кодом.')
    ).toBeInTheDocument();
  });

  it('вкладки ведут на вход и регистрацию', () => {
    renderPage('/login');

    expect(screen.getByRole('link', { name: 'Вход' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Регистрация' })).toHaveAttribute(
      'href',
      '/register'
    );
  });

  it('активная вкладка соответствует режиму', () => {
    renderPage('/register');

    expect(screen.getByRole('link', { name: 'Регистрация' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Вход' })).not.toHaveClass('active');
  });

  it('переход по вкладке «Регистрация» открывает форму регистрации', async () => {
    const user = userEvent.setup();

    renderPage('/login');

    await user.click(screen.getByRole('link', { name: 'Регистрация' }));

    expect(screen.getByLabelText('Имя')).toBeInTheDocument();
  });

  it('показывает преимущества и тестовое примечание', () => {
    renderPage();

    expect(screen.getByText('Без паролей: вход по одноразовому коду')).toBeInTheDocument();
    expect(screen.getByText(/Тестовый режим: SMS не отправляются/)).toBeInTheDocument();
  });

  it('в режиме входа нет полей имени, почты и согласия', () => {
    renderPage('/login');

    expect(screen.queryByLabelText('Имя')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('LoginPage: ввод телефона', () => {
  it('вначале поле содержит +7', () => {
    renderPage();

    expect(phoneField()).toHaveValue('+7');
  });

  it.each([
    ['89991234567', '+79991234567'],
    ['8 (999) 123-45-67', '+79991234567'],
    ['abc', '+7']
  ])('ввод %p превращается в %s', (input, expected) => {
    renderPage();

    typePhone(input);

    expect(phoneField()).toHaveValue(expected);
  });

  it('ограничивает длину поля', () => {
    renderPage();

    expect(phoneField()).toHaveAttribute('maxlength', '12');
  });
});

describe('LoginPage: вход', () => {
  it('неполный номер не отправляется', async () => {
    const user = userEvent.setup();

    renderPage();

    typePhone('+7999');

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Введите номер в формате +79991234567.'
    );
    expect(sendOtp).not.toHaveBeenCalled();
  });

  it('корректный номер запрашивает код и открывает шаг ввода кода', async () => {
    const user = userEvent.setup();

    renderPage();

    typePhone();

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(sendOtp).toHaveBeenCalledWith(PHONE);
    expect(await screen.findByLabelText('Код подтверждения')).toBeInTheDocument();
    expect(screen.getByText(PHONE)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Код создан. В локальном режиме он выводится в терминале backend.'
    );
  });

  it('во время запроса кнопка заблокирована', async () => {
    const user = userEvent.setup();

    let finish;

    sendOtp.mockReturnValue(new Promise((resolve) => (finish = resolve)));

    renderPage();

    typePhone();

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(
      await screen.findByRole('button', { name: 'Отправляем код...' })
    ).toBeDisabled();

    finish({ resendAfterSeconds: 30 });

    expect(await screen.findByLabelText('Код подтверждения')).toBeInTheDocument();
  });

  it('ошибка отправки кода остаётся на шаге формы', async () => {
    const user = userEvent.setup();

    sendOtp.mockRejectedValue(new Error('Слишком много попыток'));

    renderPage();

    typePhone();

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Слишком много попыток'
    );
    expect(screen.queryByLabelText('Код подтверждения')).toBeNull();
  });
});

describe('LoginPage: ввод кода', () => {
  async function goToCodeStep(user, result = { resendAfterSeconds: 30 }) {
    sendOtp.mockResolvedValue(result);

    typePhone();

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    await screen.findByLabelText('Код подтверждения');
  }

  it('оставляет в коде только цифры и не больше шести', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user);

    typeCode('12ab34567890');

    expect(codeField()).toHaveValue('123456');
  });

  it('кнопка входа заблокирована, пока код неполный', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user);

    typeCode('123');

    expect(screen.getByRole('button', { name: 'Войти' })).toBeDisabled();

    typeCode('123456');

    expect(screen.getByRole('button', { name: 'Войти' })).toBeEnabled();
  });

  it('отправка неполного кода через форму показывает ошибку', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user);

    typeCode('123');

    fireEvent.submit(codeField().closest('form'));

    expect(screen.getByRole('alert')).toHaveTextContent('Введите 6 цифр кода.');
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it('верный код завершает вход и открывает профиль', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user);

    typeCode('123456');

    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(verifyOtp).toHaveBeenCalledWith(PHONE, '123456');
    expect(completeLogin).toHaveBeenCalledWith({ accessToken: 'tok' });
    expect(await screen.findByText('profile-page')).toBeInTheDocument();
  });

  it('неверный код показывает ошибку и остаётся на шаге кода', async () => {
    const user = userEvent.setup();

    verifyOtp.mockRejectedValue(new Error('Неверный код'));

    renderPage();

    await goToCodeStep(user);

    typeCode('000000');

    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText('Неверный код')).toBeInTheDocument();
    expect(completeLogin).not.toHaveBeenCalled();
    expect(codeField()).toBeInTheDocument();
  });

  it('пока не истёк таймер, повторная отправка заблокирована', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user);

    expect(screen.getByRole('button', { name: /Новый код через \d+ сек\./ })).toBeDisabled();
  });

  it('когда таймер истёк, код можно отправить повторно', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user, { resendAfterSeconds: 0 });

    const resend = screen.getByRole('button', { name: 'Отправить код ещё раз' });

    expect(resend).toBeEnabled();

    await user.click(resend);

    expect(sendOtp).toHaveBeenCalledTimes(2);
  });

  it('«Изменить номер» возвращает к форме с сохранённым номером', async () => {
    const user = userEvent.setup();

    renderPage();

    await goToCodeStep(user);

    await user.click(screen.getByRole('button', { name: 'Изменить номер' }));

    expect(screen.queryByLabelText('Код подтверждения')).toBeNull();
    expect(phoneField()).toHaveValue(PHONE);
  });
});

describe('LoginPage: регистрация', () => {
  async function fillRegisterForm(user, { name = 'Иван Петров', email = 'a@b.ru', consent = true } = {}) {
    fireEvent.change(screen.getByLabelText('Имя'), { target: { value: name } });
    typePhone();
    fireEvent.change(screen.getByLabelText(/Электронная почта/), {
      target: { value: email }
    });

    if (consent) {
      await user.click(screen.getByRole('checkbox'));
    }
  }

  it('показывает поля регистрации', () => {
    renderPage('/register');

    expect(screen.getByLabelText('Имя')).toBeInTheDocument();
    expect(screen.getByLabelText(/Электронная почта/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('требует имя', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Введите имя.');
    expect(sendRegisterOtp).not.toHaveBeenCalled();
  });

  it('проверяет телефон после имени', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    fireEvent.change(screen.getByLabelText('Имя'), { target: { value: 'Иван Петров' } });

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Введите номер в формате +79991234567.'
    );
  });

  it('проверяет почту', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    await fillRegisterForm(user, { email: 'abc' });

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Введите корректный адрес электронной почты.'
    );
  });

  it('требует согласие на обработку данных', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    await fillRegisterForm(user, { consent: false });

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Подтвердите согласие на обработку данных.'
    );
    expect(sendRegisterOtp).not.toHaveBeenCalled();
  });

  it('пустая почта допустима', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    await fillRegisterForm(user, { email: '' });

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(sendRegisterOtp).toHaveBeenCalledWith(PHONE);
  });

  it('полный сценарий: код, регистрация, переход в профиль', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    await fillRegisterForm(user, { name: 'Иван Петров ' });

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(sendRegisterOtp).toHaveBeenCalledWith(PHONE);

    await screen.findByLabelText('Код подтверждения');

    typeCode('654321');

    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));

    expect(register).toHaveBeenCalledWith({
      phone: PHONE,
      code: '654321',
      fullName: 'Иван Петров',
      email: 'a@b.ru',
      consent: true
    });
    expect(completeLogin).toHaveBeenCalledWith({ accessToken: 'tok' });
    expect(await screen.findByText('profile-page')).toBeInTheDocument();
  });

  it('«Изменить данные» возвращает к форме', async () => {
    const user = userEvent.setup();

    renderPage('/register');

    await fillRegisterForm(user);

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    await screen.findByLabelText('Код подтверждения');

    await user.click(screen.getByRole('button', { name: 'Изменить данные' }));

    expect(screen.getByLabelText('Имя')).toHaveValue('Иван Петров');
  });

  it('ошибка регистрации показывается на шаге кода', async () => {
    const user = userEvent.setup();

    register.mockRejectedValue(new Error('Номер уже зарегистрирован'));

    renderPage('/register');

    await fillRegisterForm(user);

    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    await screen.findByLabelText('Код подтверждения');

    typeCode('111111');

    await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));

    expect(await screen.findByText('Номер уже зарегистрирован')).toBeInTheDocument();
    expect(completeLogin).not.toHaveBeenCalled();
  });
});