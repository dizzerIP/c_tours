import { useState } from 'react';

import { formatPrice } from '../utils/format';

export default function BookingDialog({
  total,
  defaultName,
  defaultPhone,
  isSaving,
  error,
  onClose,
  onSubmit
}) {
  const [name, setName] = useState(defaultName || '');
  const [phone, setPhone] = useState(defaultPhone || '');
  const [comment, setComment] = useState('');

  function handleSubmit(event) {
    event.preventDefault();

    onSubmit({ name, phone, comment });
  }

  return (
    <div
      className="ct-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-title"
    >
      <form className="ct-modal" onSubmit={handleSubmit}>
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
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            required
          />
        </div>

        <div className="ct-field">
          <label htmlFor="booking-phone">Телефон</label>

          <input
            id="booking-phone"
            className="ct-input"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+7 999 123-45-67"
            required
          />
        </div>

        <div className="ct-field">
          <label htmlFor="booking-comment">Комментарий</label>

          <textarea
            id="booking-comment"
            className="ct-input"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={500}
          />
        </div>

        {error && (
          <p className="ct-alert" role="alert">
            {error}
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