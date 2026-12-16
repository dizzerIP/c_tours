import { useEffect, useState } from 'react';


import AdminNav from '../components/AdminNav';
import { STATUS_LABELS } from '../components/MyTrips';
import Select from '../components/Select';
import SortBar from '../components/SortBar';


import { removeRequest } from '../api/adminManage';
import { getAdminRequests, updateRequestStatus } from '../api/trips';
import { useAuth } from '../store/useAuth';
import { formatDate } from '../utils/dates';
import { formatPrice } from '../utils/format';
import { useSort } from '../utils/useSort';


const REQUEST_STATUS_OPTIONS = [
  { value: 'new', label: 'Новая' },
  { value: 'confirmed', label: 'Подтверждена' },
  { value: 'rejected', label: 'Отклонена' }
];


const REQUEST_SORT_COLUMNS = [
  { key: 'createdAt', label: 'Дата заявки' },
  { key: 'startDate', label: 'Дата поездки' },
  { key: 'country', label: 'Страна' },
  { key: 'contactName', label: 'Клиент' },
  { key: 'total', label: 'Стоимость' },
  { key: 'status', label: 'Статус' }
];


const REQUEST_SORT_ACCESSORS = {
  country: (request) => request.snapshot?.countryName,
  status: (request) => STATUS_LABELS[request.status] ?? request.status
};


export default function AdminRequestsPage() {
  const { accessToken, user } = useAuth();


  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');


  const { sorted, sort, setSort } = useSort(requests, REQUEST_SORT_ACCESSORS);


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
    setMessage('');


    try {
      await updateRequestStatus({ token: accessToken, requestId, status });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }


  async function handleDelete(request) {
    const question =
      `Удалить заявку ${request.contactName} (${request.contactPhone}) ` +
      'без возможности восстановления?';


    if (!window.confirm(question)) {
      return;
    }


    setError('');
    setMessage('');


    try {
      await removeRequest({
        token: accessToken,
        requestId: request.requestId
      });


      setMessage('Заявка удалена.');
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
    <div className="ct-page ct-admin">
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


      {message && (
        <p className="ct-alert ct-alert-success" role="status">
          {message}
        </p>
      )}


      {!isLoading && requests.length === 0 && (
        <div className="ct-empty">Заявок пока нет.</div>
      )}


      {requests.length > 0 && (
        <SortBar
          always
          columns={REQUEST_SORT_COLUMNS}
          sort={sort}
          onChange={setSort}
        />
      )}


      <ul className="ct-trip-list">
        {sorted.map((request) => {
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


                <div className="ct-table-actions">
                  {request.status !== 'cancelled' && (
                    <div className="ct-dd-inline">
                      <Select
                        aria-label="Статус заявки"
                        value={request.status}
                        options={REQUEST_STATUS_OPTIONS}
                        onChange={(status) =>
                          handleStatus(request.requestId, status)
                        }
                      />
                    </div>
                  )}


                  <button
                    className="ct-btn ct-btn-ghost ct-btn-small"
                    type="button"
                    onClick={() => handleDelete(request)}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}