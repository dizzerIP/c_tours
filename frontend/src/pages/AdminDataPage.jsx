import { useEffect, useMemo, useState } from 'react';

import AdminNav from '../components/AdminNav';

import {
  createEntity,
  deleteEntity,
  getAdminMeta,
  listEntity,
  updateEntity
} from '../api/adminTravel';

import { useAuth } from '../store/useAuth';
import { formatPrice } from '../utils/format';

function buildDefaults(fields) {
  const values = {};

  fields.forEach((item) => {
    if (item.type === 'bool') {
      values[item.key] = true;
    } else if (item.type === 'select') {
      values[item.key] = item.default ?? item.options?.[0]?.value ?? '';
    } else {
      values[item.key] = item.default !== undefined ? String(item.default) : '';
    }
  });

  return values;
}

function formatCell(column, value, field) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  if (column.format === 'money') {
    return formatPrice(value);
  }

  if (column.format === 'percent') {
    return `${value}%`;
  }

  if (column.format === 'bool') {
    return value === 1 || value === true ? 'Да' : 'Нет';
  }

  const option = field?.options?.find((entry) => entry.value === value);

  return option ? option.label : String(value);
}

export default function AdminDataPage({ entity }) {
  const { accessToken, user } = useAuth();

  const [meta, setMeta] = useState(null);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const config = meta?.entities?.[entity];

  async function load() {
    setError('');

    try {
      const [metaData, rowsData] = await Promise.all([
        getAdminMeta(accessToken),
        listEntity({ token: accessToken, entity })
      ]);

      setMeta(metaData);
      setRows(rowsData);
      setForm(buildDefaults(metaData.entities[entity].fields));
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
  }, [accessToken, user?.role, entity]);

  const fieldsByKey = useMemo(() => {
    const map = {};

    config?.fields.forEach((item) => {
      map[item.key] = item;
    });

    return map;
  }, [config]);

  function resetForm() {
    setEditingId('');
    setForm(buildDefaults(config.fields));
  }

  function startEdit(row) {
    const values = {};

    config.fields.forEach((item) => {
      const value = row[item.key];

      if (item.type === 'bool') {
        values[item.key] = value === 1;
      } else {
        values[item.key] = value === null || value === undefined ? '' : String(value);
      }
    });

    setEditingId(row.id);
    setForm(values);
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      if (editingId) {
        await updateEntity({
          token: accessToken,
          entity,
          id: editingId,
          values: form
        });

        setMessage('Изменения сохранены.');
      } else {
        await createEntity({ token: accessToken, entity, values: form });

        setMessage('Запись добавлена.');
      }

      setEditingId('');
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(row) {
    if (!window.confirm('Удалить запись без возможности восстановления?')) {
      return;
    }

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      await deleteEntity({ token: accessToken, entity, id: row.id });

      setMessage('Запись удалена.');
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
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

  function renderInput(item) {
    const id = `field-${item.key}`;

    if (item.type === 'bool') {
      return (
        <label className="ct-check" key={item.key}>
          <input
            type="checkbox"
            name={item.key}
            checked={Boolean(form[item.key])}
            onChange={handleChange}
          />

          {item.label}
        </label>
      );
    }

    let control;

    if (item.type === 'textarea') {
      control = (
        <textarea
          id={id}
          className="ct-input"
          name={item.key}
          value={form[item.key] ?? ''}
          maxLength={item.maxLength}
          onChange={handleChange}
        />
      );
    } else if (item.type === 'select') {
      control = (
        <select
          id={id}
          className="ct-select"
          name={item.key}
          value={form[item.key] ?? ''}
          onChange={handleChange}
        >
          {item.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    } else if (item.type === 'city') {
      control = (
        <select
          id={id}
          className="ct-select"
          name={item.key}
          value={form[item.key] ?? ''}
          onChange={handleChange}
          required
        >
          <option value="">Выберите город</option>

          {meta.lookups.cities.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name} ({city.countryName})
            </option>
          ))}
        </select>
      );
    } else if (item.type === 'country') {
      control = (
        <select
          id={id}
          className="ct-select"
          name={item.key}
          value={form[item.key] ?? ''}
          onChange={handleChange}
          required
        >
          <option value="">Выберите страну</option>

          {meta.lookups.countries.map((country) => (
            <option key={country.id} value={country.id}>
              {country.name}
            </option>
          ))}
        </select>
      );
    } else {
      const isNumber = item.type === 'number' || item.type === 'int';

      control = (
        <input
          id={id}
          className="ct-input"
          name={item.key}
          type={
            isNumber ? 'number' : item.type === 'date' ? 'date' : item.type === 'url' ? 'url' : 'text'
          }
          step={item.type === 'int' ? '1' : item.type === 'number' ? '0.01' : undefined}
          min={item.min}
          max={item.max}
          maxLength={item.maxLength}
          value={form[item.key] ?? ''}
          onChange={handleChange}
          required={item.required}
        />
      );
    }

    return (
      <div className="ct-field" key={item.key}>
        <label htmlFor={id}>{item.label}</label>

        {control}
      </div>
    );
  }

  return (
    <div className="ct-page">
      <div className="ct-page-head">
        <p className="ct-eyebrow">Настройки</p>

        <h1>{config?.title ?? 'Загрузка...'}</h1>
      </div>

      <AdminNav />

      {isLoading && <p className="ct-hint">Загружаем данные...</p>}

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

      {config && (
        <div className="ct-admin-layout">
          <form className="ct-panel ct-form" onSubmit={handleSubmit}>
            <h2>
              {editingId
                ? `Редактирование: ${config.singular}`
                : `Новое: ${config.singular}`}
            </h2>

            {config.fields.map(renderInput)}

            <div className="ct-form-actions">
              <button className="ct-btn" type="submit" disabled={isSaving}>
                {isSaving ? 'Сохраняем...' : editingId ? 'Сохранить' : 'Добавить'}
              </button>

              {editingId && (
                <button
                  className="ct-btn ct-btn-ghost"
                  type="button"
                  onClick={resetForm}
                  disabled={isSaving}
                >
                  Отменить
                </button>
              )}
            </div>
          </form>

          <div>
            {rows.length === 0 ? (
              <div className="ct-empty">Записей пока нет.</div>
            ) : (
              <div className="ct-table-wrap">
                <table className="ct-table">
                  <thead>
                    <tr>
                      {config.columns.map((column) => (
                        <th key={column.key}>{column.label}</th>
                      ))}

                      <th />
                    </tr>
                  </thead>

                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        {config.columns.map((column) => (
                          <td key={column.key}>
                            {formatCell(
                              column,
                              row[column.key],
                              fieldsByKey[column.key]
                            )}
                          </td>
                        ))}

                        <td>
                          <div className="ct-table-actions">
                            <button
                              className="ct-btn ct-btn-ghost ct-btn-small"
                              type="button"
                              onClick={() => startEdit(row)}
                              disabled={isSaving}
                            >
                              Изменить
                            </button>

                            <button
                              className="ct-btn ct-btn-ghost ct-btn-small"
                              type="button"
                              onClick={() => handleDelete(row)}
                              disabled={isSaving}
                            >
                              Удалить
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}