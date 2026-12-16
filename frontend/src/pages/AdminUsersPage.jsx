import { useEffect, useMemo, useState } from 'react';


import AdminNav from '../components/AdminNav';
import Select from '../components/Select';
import SortBar from '../components/SortBar';
import SortableTh from '../components/SortableTh';


import {
  changeUserRole,
  changeUserStatus,
  listUsers,
  removeUser
} from '../api/adminManage';


import { useAuth } from '../store/useAuth';
import { useSort } from '../utils/useSort';
import { sanitizeLine } from '../utils/validation';


const ROLE_OPTIONS = [
  { value: 'user', label: 'Пользователь' },
  { value: 'manager', label: 'Менеджер' },
  { value: 'admin', label: 'Администратор' }
];


const STATUS_LABELS = {
  active: 'Активен',
  blocked: 'Заблокирован',
  deleted: 'Удалён'
};


const SORT_COLUMNS = [
  { key: 'phoneNumber', label: 'Телефон' },
  { key: 'fullName', label: 'Имя' },
  { key: 'email', label: 'Почта' },
  { key: 'role', label: 'Роль' },
  { key: 'status', label: 'Статус' },
  { key: 'requestsCount', label: 'Заявок' },
  { key: 'createdAt', label: 'Создан' }
];


const SORT_ACCESSORS = {
  role: (item) =>
    ROLE_OPTIONS.find((option) => option.value === item.role)?.label ??
    item.role,
  status: (item) => STATUS_LABELS[item.status] ?? item.status,
  createdAt: (item) => new Date(item.createdAt).getTime()
};


function formatCreated(value) {
  const date = new Date(value);


  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('ru-RU');
}


export default function AdminUsersPage() {
  const { accessToken, user } = useAuth();


  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');


  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');


  async function load() {
    try {
      setUsers(await listUsers(accessToken));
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


  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();


    if (!text) {
      return users;
    }


    return users.filter((item) =>
      [item.phoneNumber, item.fullName, item.email]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(text))
    );
  }, [users, query]);


  const { sorted, sort, toggle, setSort } = useSort(filtered, SORT_ACCESSORS);


  async function run(action, successMessage) {
    setIsBusy(true);
    setError('');
    setMessage('');


    try {
      await action();


      setMessage(successMessage);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsBusy(false);
    }
  }


  function handleRole(target, role) {
    if (role === target.role) {
      return;
    }


    const warning =
      role === 'admin'
        ? `Сделать ${target.phoneNumber} администратором? Он получит полный доступ к настройкам.`
        : target.role === 'admin'
          ? `Снять права администратора у ${target.phoneNumber}?`
          : null;


    if (warning && !window.confirm(warning)) {
      return;
    }


    void run(
      () =>
        changeUserRole({
          token: accessToken,
          userId: target.userId,
          role
        }),
      'Роль изменена. Пользователю нужно войти заново.'
    );
  }


  function handleStatus(target) {
    const next = target.status === 'blocked' ? 'active' : 'blocked';


    const question =
      next === 'blocked'
        ? `Заблокировать аккаунт ${target.phoneNumber}? Войти он больше не сможет.`
        : `Разблокировать аккаунт ${target.phoneNumber}?`;


    if (!window.confirm(question)) {
      return;
    }


    void run(
      () =>
        changeUserStatus({
          token: accessToken,
          userId: target.userId,
          status: next
        }),
      next === 'blocked' ? 'Аккаунт заблокирован.' : 'Аккаунт разблокирован.'
    );
  }


  function handleDelete(target) {
    const question =
      `Удалить аккаунт ${target.phoneNumber} вместе с заявками ` +
      `(${target.requestsCount})? Действие необратимо.`;


    if (!window.confirm(question)) {
      return;
    }


    void run(
      () => removeUser({ token: accessToken, userId: target.userId }),
      'Аккаунт удалён.'
    );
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


        <h1>Аккаунты</h1>
      </div>


      <AdminNav />


      <div className="ct-field" style={{ maxWidth: 360, marginBottom: 20 }}>
        <label htmlFor="user-search">Поиск</label>


        <input
          id="user-search"
          className="ct-input"
          type="text"
          placeholder="Телефон, имя или почта"
          value={query}
          onChange={(event) => {
            setQuery(sanitizeLine(event.target.value, 60));
          }}
        />
      </div>


      {isLoading && <p className="ct-hint">Загружаем аккаунты...</p>}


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


      {!isLoading && filtered.length === 0 && (
        <div className="ct-empty">Аккаунты не найдены.</div>
      )}


      {filtered.length > 0 && (
        <>
          <SortBar columns={SORT_COLUMNS} sort={sort} onChange={setSort} />


          <div className="ct-table-wrap">
            <table className="ct-table">
              <thead>
                <tr>
                  {SORT_COLUMNS.map((column) => (
                    <SortableTh
                      key={column.key}
                      label={column.label}
                      sortKey={column.key}
                      sort={sort}
                      onSort={toggle}
                    />
                  ))}


                  <th />
                </tr>
              </thead>


              <tbody>
                {sorted.map((item) => {
                  const isSelf = item.userId === user.userId;


                  return (
                    <tr key={item.userId}>
                      <td data-label="Телефон">{item.phoneNumber}</td>
                      <td data-label="Имя">{item.fullName || '—'}</td>
                      <td data-label="Почта">{item.email || '—'}</td>


                      <td data-label="Роль">
                        <div className="ct-dd-inline">
                          <Select
                            aria-label="Роль"
                            value={item.role}
                            options={ROLE_OPTIONS}
                            disabled={isSelf || isBusy}
                            onChange={(role) => handleRole(item, role)}
                          />
                        </div>
                      </td>


                      <td data-label="Статус">
                        <span
                          className={`ct-status ${
                            item.status === 'active'
                              ? 'ct-status-confirmed'
                              : 'ct-status-rejected'
                          }`}
                        >
                          {STATUS_LABELS[item.status] ?? item.status}
                        </span>
                      </td>


                      <td data-label="Заявок">{item.requestsCount}</td>
                      <td data-label="Создан">{formatCreated(item.createdAt)}</td>


                      <td>
                        {isSelf ? (
                          <span className="ct-meta">Это вы</span>
                        ) : (
                          <div className="ct-table-actions">
                            <button
                              className="ct-btn ct-btn-ghost ct-btn-small"
                              type="button"
                              onClick={() => handleStatus(item)}
                              disabled={isBusy || item.status === 'deleted'}
                            >
                              {item.status === 'blocked'
                                ? 'Разблокировать'
                                : 'Заблокировать'}
                            </button>


                            <button
                              className="ct-btn ct-btn-ghost ct-btn-small"
                              type="button"
                              onClick={() => handleDelete(item)}
                              disabled={isBusy}
                            >
                              Удалить
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}