import { useEffect, useMemo, useState } from 'react';


import AdminNav from '../components/AdminNav';
import DatePicker from '../components/DatePicker';
import Select from '../components/Select';
import SortBar from '../components/SortBar';
import SortableTh from '../components/SortableTh';


import {
  createEntity,
  deleteEntity,
  getAdminMeta,
  listEntity,
  updateEntity
} from '../api/adminTravel';


import { useAuth } from '../store/useAuth';
import { formatPrice } from '../utils/format';
import { useSort } from '../utils/useSort';


import {
  sanitizeInteger,
  sanitizeLine,
  sanitizeMoney,
  sanitizeText,
  sanitizeUrl,
  validateUrl
} from '../utils/validation';


const PICKER_TYPES = new Set(['select', 'city', 'country']);


const PERMANENT_START = '2020-01-01';
const PERMANENT_END = '2099-12-31';
const DATE_KEYS = new Set(['startsAt', 'endsAt']);


function buildDefaults(fields) {
  const values = {};


  fields.forEach((item) => {
    if (item.type === 'bool') {
      values[item.key] = item.default !== undefined ? Boolean(item.default) : true;
    } else if (item.type === 'select') {
      values[item.key] = item.default ?? item.options?.[0]?.value ?? '';
    } else {
      values[item.key] = item.default !== undefined ? String(item.default) : '';
    }
  });


  return values;
}


function sanitizeField(item, value) {
  if (!item || PICKER_TYPES.has(item.type) || item.type === 'date') {
    return value;
  }


  if (item.type === 'textarea') {
    return sanitizeText(value, item.maxLength ?? 2000);
  }


  if (item.type === 'int') {
    return sanitizeInteger(value);
  }


  if (item.type === 'number') {
    return sanitizeMoney(value);
  }


  if (item.type === 'url') {
    return sanitizeUrl(value);
  }


  return sanitizeLine(value, item.maxLength ?? 120);
}


function formatCell(column, value, field) {
  if (value === PERMANENT_START || value === PERMANENT_END) {
    return 'Без дат';
  }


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


  const hasPermanentFlag = Boolean(fieldsByKey.isPermanent);


  const sortAccessors = useMemo(() => {
    const map = {};


    config?.columns.forEach((column) => {
      const field = fieldsByKey[column.key];


      map[column.key] = (row) => {
        const value = row[column.key];
        const option = field?.options?.find((entry) => entry.value === value);


        return option ? option.label : value;
      };
    });


    return map;
  }, [config, fieldsByKey]);


  const {
    sorted: sortedRows,
    sort,
    toggle,
    setSort
  } = useSort(rows, sortAccessors);


  useEffect(() => {
    setSort(null);
  }, [entity, setSort]);


  function resetForm() {
    setEditingId('');
    setForm(buildDefaults(config.fields));
    setError('');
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


    setForm((current) => {
      const next = {
        ...current,
        [name]:
          type === 'checkbox'
            ? checked
            : sanitizeField(fieldsByKey[name], value)
      };


      if (name === 'isPermanent' && !checked) {
        if (next.startsAt === PERMANENT_START) {
          next.startsAt = '';
        }


        if (next.endsAt === PERMANENT_END) {
          next.endsAt = '';
        }
      }


      return next;
    });
  }


  function validateForm() {
    for (const item of config.fields) {
      if (item.type === 'bool') {
        continue;
      }


      if (form.isPermanent && DATE_KEYS.has(item.key)) {
        continue;
      }


      const raw = form[item.key];
      const value = typeof raw === 'string' ? raw.trim() : raw;
      const isRequired =
        item.required || item.type === 'city' || item.type === 'country';


      if (value === '' || value === undefined || value === null) {
        if (isRequired) {
          return `Заполните поле «${item.label}».`;
        }


        continue;
      }


      if (item.type === 'int' || item.type === 'number') {
        const number = Number(value);


        if (!Number.isFinite(number)) {
          return `Поле «${item.label}»: введите число.`;
        }


        if (item.min !== undefined && number < Number(item.min)) {
          return `Поле «${item.label}»: не меньше ${item.min}.`;
        }


        if (item.max !== undefined && number > Number(item.max)) {
          return `Поле «${item.label}»: не больше ${item.max}.`;
        }
      }


      if (item.type === 'url' && !validateUrl(value)) {
        return `Поле «${item.label}»: введите корректную ссылку.`;
      }


      if (item.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return `Поле «${item.label}»: укажите дату.`;
      }


      if (
        isRequired &&
        typeof value === 'string' &&
        !PICKER_TYPES.has(item.type) &&
        item.type !== 'int' &&
        item.type !== 'number' &&
        item.type !== 'date' &&
        value.length < 2
      ) {
        return `Поле «${item.label}» слишком короткое.`;
      }
    }


    if (hasPermanentFlag && !form.isPermanent) {
      if (!form.startsAt || !form.endsAt) {
        return 'Укажите даты начала и окончания или отметьте событие как постоянное.';
      }


      if (form.endsAt < form.startsAt) {
        return 'Дата окончания не может быть раньше даты начала.';
      }
    }


    return '';
  }


  async function handleSubmit(event) {
    event.preventDefault();


    const validationError = validateForm();


    if (validationError) {
      setError(validationError);
      setMessage('');
      return;
    }


    const values = {};


    Object.entries(form).forEach(([key, value]) => {
      values[key] = typeof value === 'string' ? value.trim() : value;
    });


    setIsSaving(true);
    setError('');
    setMessage('');


    try {
      if (editingId) {
        await updateEntity({
          token: accessToken,
          entity,
          id: editingId,
          values
        });


        setMessage('Изменения сохранены.');
      } else {
        await createEntity({ token: accessToken, entity, values });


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


    function setValue(value) {
      handleChange({
        target: { name: item.key, value, type: 'text' }
      });
    }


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
          maxLength={item.maxLength ?? 2000}
          onChange={handleChange}
        />
      );
    } else if (item.type === 'select') {
      control = (
        <Select
          id={id}
          value={form[item.key] ?? ''}
          options={item.options}
          onChange={setValue}
        />
      );
    } else if (item.type === 'city') {
      control = (
        <Select
          id={id}
          value={form[item.key] ?? ''}
          placeholder="Выберите город"
          options={meta.lookups.cities.map((city) => ({
            value: city.id,
            label: city.name,
            hint: city.countryName
          }))}
          onChange={setValue}
        />
      );
    } else if (item.type === 'country') {
      control = (
        <Select
          id={id}
          value={form[item.key] ?? ''}
          placeholder="Выберите страну"
          options={meta.lookups.countries.map((country) => ({
            value: country.id,
            label: country.name
          }))}
          onChange={setValue}
        />
      );
    } else if (item.type === 'date') {
      control = (
        <DatePicker
          id={id}
          value={form[item.key] ?? ''}
          min={
            item.key === 'endsAt' && form.startsAt ? form.startsAt : undefined
          }
          onChange={setValue}
        />
      );
    } else {
      const isInt = item.type === 'int';
      const isNumber = item.type === 'number';


      control = (
        <input
          id={id}
          className="ct-input"
          name={item.key}
          type="text"
          inputMode={isInt ? 'numeric' : isNumber ? 'decimal' : undefined}
          maxLength={
            isInt || isNumber
              ? 12
              : item.type === 'url'
                ? 500
                : (item.maxLength ?? 120)
          }
          value={form[item.key] ?? ''}
          onChange={handleChange}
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


  const visibleFields = config
    ? config.fields.filter(
        (item) => !(hasPermanentFlag && form.isPermanent && DATE_KEYS.has(item.key))
      )
    : [];


  return (
    <div className="ct-page ct-admin">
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
          <form
            className="ct-panel ct-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <h2>
              {editingId
                ? `Редактирование: ${config.singular}`
                : `Новое: ${config.singular}`}
            </h2>


            {visibleFields.map(renderInput)}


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
              <>
                <SortBar
                  columns={config.columns}
                  sort={sort}
                  onChange={setSort}
                />


                <div className="ct-table-wrap">
                  <table className="ct-table">
                    <thead>
                      <tr>
                        {config.columns.map((column) => (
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
                      {sortedRows.map((row) => (
                        <tr key={row.id}>
                          {config.columns.map((column) => (
                            <td key={column.key} data-label={column.label}>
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
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}