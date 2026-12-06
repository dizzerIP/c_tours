import { useEffect, useState } from 'react';

import { cancelMyTrip, getMyTrips } from '../api/trips';
import { useAuth } from '../store/useAuth';
import { formatDate } from '../utils/dates';
import { formatPrice } from '../utils/format';

export const STATUS_LABELS = {
  new: 'Новая',
  confirmed: 'Подтверждена',
  rejected: 'Отклонена',
  cancelled: 'Отменена'
};

export default function MyTrips() {
  const { accessToken } = useAuth();

  const [trips, setTrips] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try {
      setTrips(await getMyTrips(accessToken));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (accessToken) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  async function handleCancel(requestId) {
    if (!window.confirm('Отменить заявку?')) {
      return;
    }

    setError('');

    try {
      await cancelMyTrip({ token: accessToken, requestId });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="ct-section">
      <div className="ct-section-head">
        <div>
          <p className="ct-eyebrow">Заявки</p>

          <h2>Мои туры</h2>
        </div>
      </div>

      {isLoading && <p className="ct-hint">Загружаем заявки...</p>}

      {error && (
        <p className="ct-alert" role="alert">
          {error}
        </p>
      )}

      {!isLoading && trips.length === 0 && (
        <div className="ct-empty">
          У вас пока нет заявок. Соберите тур в разделе «Туры».
        </div>
      )}

      <ul className="ct-trip-list">
        {trips.map((trip) => {
          const snapshot = trip.snapshot;

          return (
            <li key={trip.requestId} className="ct-trip">
              <div className="ct-trip-head">
                <div>
                  <h3>{snapshot?.countryName ?? 'Тур'}</h3>

                  <p className="ct-meta">
                    {formatDate(trip.startDate)} –{' '}
                    {formatDate(trip.endDate)} · {trip.travelers} чел. ·
                    вариант «{snapshot?.current?.label}»
                  </p>
                </div>

                <span className={`ct-status ct-status-${trip.status}`}>
                  {STATUS_LABELS[trip.status] ?? trip.status}
                </span>
              </div>

              {snapshot?.current && (
                <ul className="ct-trip-lines">
                  <li>Перелёт: {snapshot.current.carrier.name}</li>

                  {snapshot.current.stays.map((stay) => (
                    <li key={stay.cityId}>
                      {stay.cityName}, {stay.nights} ноч. —{' '}
                      {stay.hotel.name} ({stay.hotel.stars}★)
                    </li>
                  ))}

                  {snapshot.current.events.length > 0 && (
                    <li>
                      События:{' '}
                      {snapshot.current.events
                        .map((event) => event.title)
                        .join(', ')}
                    </li>
                  )}
                </ul>
              )}

              <div className="ct-trip-foot">
                <span className="ct-price">{formatPrice(trip.total)}</span>

                {trip.status === 'new' && (
                  <button
                    className="ct-btn ct-btn-ghost ct-btn-small"
                    type="button"
                    onClick={() => handleCancel(trip.requestId)}
                  >
                    Отменить заявку
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}