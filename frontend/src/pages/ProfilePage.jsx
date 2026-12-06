import { useEffect, useState } from 'react';

import LogoutButton from '../components/LogoutButton';
import MyTrips from '../components/MyTrips';

import { useAuth } from '../store/useAuth';

import {
  sanitizeEmail,
  sanitizeName,
  validateEmail,
  validateName
} from '../utils/validation';

const roleLabels = {
  user: 'Пользователь',
  manager: 'Менеджер',
  admin: 'Администратор'
};

export default function ProfilePage() {
  const {
    user,
    logout,
    updateProfile
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setFullName(user.fullName || '');
    setEmail(user.email || '');
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();

    const normalizedFullName = fullName.trim();
    const normalizedEmail = email.trim();

    const validationError =
      validateName(normalizedFullName, { required: false }) ||
      validateEmail(normalizedEmail);

    if (validationError) {
      setError(validationError);
      setMessage('');
      return;
    }

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      await updateProfile({
        fullName: normalizedFullName,
        email: normalizedEmail
      });

      setMessage('Изменения сохранены.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancel() {
    setFullName(user.fullName || '');
    setEmail(user.email || '');
    setError('');
    setMessage('');
  }

  return (
    <div className="ct-page">
      <div className="ct-page-head">
        <p className="ct-eyebrow">Аккаунт c.tours</p>

        <h1>Личный кабинет</h1>
      </div>

      <div className="ct-profile-grid">
        <section className="ct-panel">
          <h2>Мой профиль</h2>

          <dl className="ct-profile-details">
            <div>
              <dt>Телефон</dt>
              <dd>{user.phoneNumber}</dd>
            </div>

            <div>
              <dt>Роль</dt>
              <dd>{roleLabels[user.role] || user.role}</dd>
            </div>
          </dl>

          <form onSubmit={handleSubmit} className="ct-form" noValidate>
            <div className="ct-field">
              <label htmlFor="full-name">Имя</label>

              <input
                id="full-name"
                className="ct-input"
                name="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(event) => {
                  setFullName(sanitizeName(event.target.value));
                }}
                maxLength={100}
                disabled={isSaving}
                placeholder="Иван Иванов"
              />
            </div>

            <div className="ct-field">
              <label htmlFor="email">Электронная почта</label>

              <input
                id="email"
                className="ct-input"
                name="email"
                type="text"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(sanitizeEmail(event.target.value));
                }}
                maxLength={254}
                disabled={isSaving}
                placeholder="name@example.com"
              />
            </div>

            {error && (
              <p className="ct-alert" role="alert">
                {error}
              </p>
            )}

            {message && (
              <p className="ct-alert ct-alert-success" role="status">
                {message}
              </p>
            )}

            <div className="ct-form-actions">
              <button
                className="ct-btn"
                type="submit"
                disabled={isSaving}
              >
                {isSaving ? 'Сохраняем...' : 'Сохранить изменения'}
              </button>

              <button
                className="ct-btn ct-btn-ghost"
                type="button"
                onClick={handleCancel}
                disabled={isSaving}
              >
                Отменить
              </button>
            </div>
          </form>

          <div className="ct-profile-logout">
            <LogoutButton onConfirm={logout} />
          </div>
        </section>

        <div>
          <MyTrips />
        </div>
      </div>
    </div>
  );
}