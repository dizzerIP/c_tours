import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import {
  register,
  sendOtp,
  sendRegisterOtp,
  verifyOtp
} from '../api/auth';

import { useAuth } from '../store/useAuth';

import {
  sanitizeEmail,
  sanitizeName,
  sanitizePhone,
  validateEmail,
  validateName,
  validatePhone
} from '../utils/validation';

function AuthForm({ mode }) {
  const isRegister = mode === 'register';

  const navigate = useNavigate();

  const {
    isAuthenticated,
    isLoading,
    completeLogin
  } = useAuth();

  const [step, setStep] = useState('form');

  const [phone, setPhone] = useState('+7');
  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!resendAt) {
      return;
    }

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [resendAt]);

  const secondsLeft = Math.max(
    0,
    Math.ceil((resendAt - now) / 1000)
  );

  function validateForm() {
    if (isRegister) {
      const nameError = validateName(fullName);

      if (nameError) {
        return nameError;
      }
    }

    const phoneError = validatePhone(phone);

    if (phoneError) {
      return phoneError;
    }

    if (isRegister) {
      const emailError = validateEmail(email);

      if (emailError) {
        return emailError;
      }

      if (!consent) {
        return 'Подтвердите согласие на обработку данных.';
      }
    }

    return '';
  }

  async function requestCode() {
    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const result = isRegister
        ? await sendRegisterOtp(phone)
        : await sendOtp(phone);

      const currentTime = Date.now();

      setNow(currentTime);
      setResendAt(currentTime + result.resendAfterSeconds * 1000);

      setStep('code');
      setCode('');

      setMessage(
        'Код создан. В локальном режиме он выводится ' +
        'в терминале backend.'
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    await requestCode();
  }

  async function handleCodeSubmit(event) {
    event.preventDefault();

    if (!/^\d{6}$/.test(code)) {
      setError('Введите 6 цифр кода.');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const result = isRegister
        ? await register({
            phone,
            code,
            fullName: fullName.trim(),
            email: email.trim(),
            consent
          })
        : await verifyOtp(phone, code);

      await completeLogin(result);

      navigate('/profile', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function backToForm() {
    setStep('form');
    setCode('');
    setError('');
    setMessage('');
  }

  if (isLoading) {
    return (
      <div className="ct-page">
        <p className="ct-empty" role="status">
          Проверяем сессию...
        </p>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/profile" replace />;
  }

  return (
    <div className="ct-page">
      <div className="ct-auth">
        <aside className="ct-auth-aside">
          <div>
            <p className="ct-eyebrow">c.tours</p>

            <h2>Путешествия, собранные под вас</h2>

            <p>
              Выберите страну, города и события, а мы рассчитаем
              стоимость и подготовим заявку.
            </p>
          </div>

          <ul className="ct-checks">
            <li>Конструктор тура с тремя вариантами цены</li>
            <li>Все заявки и их статусы в одном кабинете</li>
            <li>Без паролей: вход по одноразовому коду</li>
          </ul>
        </aside>

        <section className="ct-auth-card">
          <nav
            className="ct-auth-tabs"
            aria-label="Вход и регистрация"
          >
            <Link
              to="/login"
              className={!isRegister ? 'active' : ''}
            >
              Вход
            </Link>

            <Link
              to="/register"
              className={isRegister ? 'active' : ''}
            >
              Регистрация
            </Link>
          </nav>

          <h1>
            {isRegister ? 'Создайте аккаунт' : 'С возвращением'}
          </h1>

          <p className="ct-hint">
            {isRegister
              ? 'Укажите данные, затем подтвердите номер кодом.'
              : 'Введите номер телефона, мы отправим код.'}
          </p>

          {step === 'form' ? (
            <form
              className="ct-form"
              onSubmit={handleFormSubmit}
              noValidate
            >
              {isRegister && (
                <div className="ct-field">
                  <label htmlFor="reg-name">Имя</label>

                  <input
                    id="reg-name"
                    className="ct-input"
                    type="text"
                    autoComplete="name"
                    placeholder="Иван Иванов"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(sanitizeName(event.target.value));
                    }}
                    maxLength={100}
                    disabled={loading}
                  />
                </div>
              )}

              <div className="ct-field">
                <label htmlFor="auth-phone">Номер телефона</label>

                <input
                  id="auth-phone"
                  className="ct-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+79991234567"
                  value={phone}
                  onChange={(event) => {
                    setPhone(sanitizePhone(event.target.value));
                  }}
                  maxLength={12}
                  disabled={loading}
                />
              </div>

              {isRegister && (
                <div className="ct-field">
                  <label htmlFor="reg-email">
                    Электронная почта (необязательно)
                  </label>

                  <input
                    id="reg-email"
                    className="ct-input"
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(sanitizeEmail(event.target.value));
                    }}
                    maxLength={254}
                    disabled={loading}
                  />
                </div>
              )}

              {isRegister && (
                <label className="ct-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => {
                      setConsent(event.target.checked);
                    }}
                    disabled={loading}
                  />

                  <span>
                    Я согласен на обработку персональных данных
                    для оформления заявок.
                  </span>
                </label>
              )}

              {error && (
                <p className="ct-alert" role="alert">
                  {error}
                </p>
              )}

              <button
                className="ct-btn"
                type="submit"
                disabled={loading}
              >
                {loading ? 'Отправляем код...' : 'Получить код'}
              </button>

              <p className="ct-auth-notice">
                Тестовый режим: SMS не отправляются, код виден
                в терминале backend.
              </p>
            </form>
          ) : (
            <form className="ct-form" onSubmit={handleCodeSubmit}>
              <p className="ct-hint">
                Код отправлен на номер <strong>{phone}</strong>
              </p>

              <div className="ct-field">
                <label htmlFor="auth-code">Код подтверждения</label>

                <input
                  id="auth-code"
                  className="ct-input ct-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={code}
                  onChange={(event) => {
                    setCode(
                      event.target.value
                        .replace(/\D/g, '')
                        .slice(0, 6)
                    );
                  }}
                  maxLength={6}
                  disabled={loading}
                  autoFocus
                />
              </div>

              {error && (
                <p className="ct-alert" role="alert">
                  {error}
                </p>
              )}

              {message && (
                <p
                  className="ct-alert ct-alert-success"
                  role="status"
                >
                  {message}
                </p>
              )}

              <button
                className="ct-btn"
                type="submit"
                disabled={loading || code.length !== 6}
              >
                {loading
                  ? 'Проверяем...'
                  : isRegister
                    ? 'Создать аккаунт'
                    : 'Войти'}
              </button>

              <button
                className="ct-link-btn"
                type="button"
                onClick={requestCode}
                disabled={loading || secondsLeft > 0}
              >
                {secondsLeft > 0
                  ? `Новый код через ${secondsLeft} сек.`
                  : 'Отправить код ещё раз'}
              </button>

              <button
                className="ct-link-btn"
                type="button"
                onClick={backToForm}
                disabled={loading}
              >
                {isRegister ? 'Изменить данные' : 'Изменить номер'}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

export default function LoginPage({ mode = 'login' }) {
  return <AuthForm key={mode} mode={mode} />;
}