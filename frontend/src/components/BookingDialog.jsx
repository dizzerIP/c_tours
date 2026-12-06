import { useState } from 'react';

import { formatPrice } from '../utils/format';

import {
  sanitizeName,
  sanitizePhone,
  sanitizeText,
  validateName,
  validatePhone
} from '../utils/validation';

export default function BookingDialog({
  total,
  defaultName,
  defaultPhone,
  isSaving,
  error,
  onClose,
  onSubmit
}) {
  const [name, setName] = useState(sanitizeName(defaultName || ''));
  const [phone, setPhone] = useState(
    sanitizePhone(defaultPhone || '+7')
  );
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();

    const validationError =
      validateName(name) || validatePhone(phone);

    if (validationError) {
      setLocalError(validationError);
      return;
    }

    setLocalError('');

    onSubmit({
      name: name.trim(),
      phone,
      comment: comment.trim()
    });
  }

  const shownError = localError || error;

  return (
    <div
      className="ct-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-title"
    >
      <form
        className="ct-modal"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2 id="booking-title">Оформить заявку</h2>

        <p>
          Стоимость тура: <strong>{formatPrice(total)}</strong>. После
          отправки менеджер свяжется с вами для подтверждения.
        </p>

        <div className="ct-field">
          <label htmlFor="booking-name">Имя</label>

          <input
            id="booking-name"
            className="ct-input"
            type="text"
            autoComplete="name"
            placeholder="Иван Иванов"
            value={name}
            onChange={(event) => {
              setName(sanitizeName(event.target.value));
            }}
            maxLength={100}
            disabled={isSaving}
          />
        </div>

        <div className="ct-field">
          <label htmlFor="booking-phone">Телефон</label>

          <input
            id="booking-phone"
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
            disabled={isSaving}
          />
        </div>

        <div className="ct-field">
          <label htmlFor="booking-comment">Комментарий</label>

          <textarea
            id="booking-comment"
            className="ct-input"
            value={comment}
            onChange={(event) => {
              setComment(sanitizeText(event.target.value, 500));
            }}
            maxLength={500}
            disabled={isSaving}
          />
        </div>

        {shownError && (
          <p className="ct-alert" role="alert">
            {shownError}
          </p>
        )}

        <div className="ct-modal-actions">
          <button
            className="ct-btn ct-btn-ghost"
            type="button"
            onClick={onClose}
            disabled={isSaving}
          >
            Отмена
          </button>

          <button className="ct-btn" type="submit" disabled={isSaving}>
            {isSaving ? 'Отправляем...' : 'Отправить заявку'}
          </button>
        </div>
      </form>
    </div>
  );
}