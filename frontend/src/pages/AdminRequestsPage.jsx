import { useEffect, useState } from 'react';

import AdminNav from '../components/AdminNav';
import { STATUS_LABELS } from '../components/MyTrips';

import { getAdminRequests, updateRequestStatus } from '../api/trips';
import { useAuth } from '../store/useAuth';
import { formatDate } from '../utils/dates';
import { formatPrice } from '../utils/format';

export default function AdminRequestsPage() {
  const { accessToken, user } = useAuth();

  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try {
      setRequests(await getAdminRequests(accessToken));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (user?.role === 'admin' && accessToken) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, user?.role]);

  async function handleStatus(requestId, status) {
    setError('');

    try {
      await updateRequestStatus({ token: accessToken, requestId, status });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (user?.role !== 'admin') {
    return (
      <div className="ct-page">
        <div className="ct-empty">
          Доступ запрещён. Раздел доступен только администратору.
        </div>
      </div>
    );
  }

  return (
    <div className="ct-page">
      <div className="ct-page-head">
        <p className="ct-eyebrow">Настройки</p>

        <h1>Заявки</h1>
      </div>

      <AdminNav />

      {isLoading && <p className="ct-hint">Загружаем заявки...</p>}

      {error && (
        <p className="ct-alert" role="alert">
          {error}
        </p>
      )}

      {!isLoading && requests.length === 0 && (
        <div className="ct-empty">Заявок пока нет.</div>
      )}

      <ul className="ct-trip-list">
        {requests.map((request) => {
          const snapshot = request.snapshot;

          return (
            <li key={request.requestId} className="ct-trip">
              <div className="ct-trip-head">
                <div>
                  <h3>{snapshot?.countryName ?? 'Тур'}</h3>

                  <p className="ct-meta">
                    {formatDate(request.startDate)} –{' '}
                    {formatDate(request.endDate)} · {request.travelers} чел.
                    · вариант «{snapshot?.current?.label}»
                  </p>
                </div>

                <span className={`ct-status ct-status-${request.status}`}>
                  {STATUS_LABELS[request.status] ?? request.status}
                </span>
              </div>

              <p className="ct-meta">
                {request.contactName}, {request.contactPhone}
                {request.comment && ` · «${request.comment}»`}
              </p>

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
                <span className="ct-price">{formatPrice(request.total)}</span>

                {request.status !== 'cancelled' && (
                  <select
                    className="ct-select"
                    style={{ width: 'auto' }}
                    value={request.status}
                    onChange={(event) =>
                      handleStatus(request.requestId, event.target.value)
                    }
                    aria-label="Статус заявки"
                  >
                    <option value="new">Новая</option>
                    <option value="confirmed">Подтверждена</option>
                    <option value="rejected">Отклонена</option>
                  </select>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}