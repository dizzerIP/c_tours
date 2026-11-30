import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { getPackages } from '../api/travel';
import { formatPrice } from '../utils/format';

import '../styles/travel.css';

export default function DealsPage() {
  const [packages, setPackages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        setPackages(await getPackages());
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, []);

  return (
    <section className="page-section">
      <div>
        <h2>Акции</h2>

        <p>Готовые туры от c.tours со скидками по сезону.</p>
      </div>

      {isLoading && <p>Загружаем предложения...</p>}

      {error && (
        <p className="admin-alert admin-alert-error" role="alert">
          {error}
        </p>
      )}

      {!isLoading && !error && packages.length === 0 && (
        <p>Предложений пока нет.</p>
      )}

      <ul className="deal-grid">
        {packages.map((item) => (
          <li key={item.packageId} className="deal-card">
            <div className="deal-image-wrap">
              {item.imageUrl && (
                <img src={item.imageUrl} alt="" loading="lazy" />
              )}

              {item.discountPercent > 0 && (
                <span className="deal-badge">
                  −{item.discountPercent}%
                </span>
              )}
            </div>

            <div className="deal-body">
              <p className="event-place">
                {item.countryName} · {item.days} дн.
                {item.season && ` · ${item.season}`}
              </p>

              <h3>{item.title}</h3>

              {item.description && (
                <p className="event-text">{item.description}</p>
              )}

              {item.includes.length > 0 && (
                <ul className="deal-list">
                  {item.includes.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}

              {item.transport && (
                <p className="event-text">
                  <strong>Как добраться:</strong> {item.transport}
                </p>
              )}

              <p>
                {item.discountPercent > 0 && (
                  <span className="price-old">
                    {formatPrice(item.price)}
                  </span>
                )}{' '}
                <span className="price-new">
                  {formatPrice(item.discountedPrice)}
                </span>{' '}
                <small>за человека</small>
              </p>

              <Link
                className="deal-button"
                to={`/tours?country=${item.countryId}`}
              >
                Настроить под себя
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}