import { useState } from 'react';

export default function LogoutButton({ onConfirm }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        className="logout-button"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        Выйти
      </button>

      {isOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
        >
          <div className="modal-card">
            <h2 id="logout-title">Выйти из аккаунта?</h2>

            <p>
              Чтобы продолжить, нужно будет снова войти по номеру телефона.
            </p>

            <div className="modal-actions">
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => setIsOpen(false)}
              >
                Остаться
              </button>

              <button
                className="logout-confirm"
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onConfirm();
                }}
              >
                Да, выйти
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}