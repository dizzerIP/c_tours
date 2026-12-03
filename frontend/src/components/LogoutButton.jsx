import { useState } from 'react';

export default function LogoutButton({ onConfirm }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        className="ct-logout"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        Выйти
      </button>

      {isOpen && (
        <div
          className="ct-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
        >
          <div className="ct-modal">
            <h2 id="logout-title">Выйти из аккаунта?</h2>

            <p>
              Чтобы продолжить, нужно будет снова войти по номеру
              телефона.
            </p>

            <div className="ct-modal-actions">
              <button
                className="ct-btn ct-btn-ghost"
                type="button"
                onClick={() => setIsOpen(false)}
              >
                Остаться
              </button>

              <button
                className="ct-btn ct-btn-danger"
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