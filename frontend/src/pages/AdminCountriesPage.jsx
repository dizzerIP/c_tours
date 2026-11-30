import { useEffect, useState } from 'react';


import {
  getAdminCountries,
  createCountry,
  updateCountry
} from '../api/adminCountries';


import { useAuth } from '../store/useAuth';


import '../styles/adminCities.css';


const emptyForm = {
  countryId: '',
  nameRu: '',
  isoCode: '',
  isActive: true
};


export default function AdminCountriesPage() {
  const { accessToken, user } = useAuth();


  const [countries, setCountries] = useState([]);


  const [form, setForm] = useState(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);


  const [error, setError] = useState('');
  const [message, setMessage] = useState('');


  async function loadCountries() {
    setIsLoading(true);
    setError('');


    try {
      const data = await getAdminCountries(accessToken);


      setCountries(data.countries || data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }


  useEffect(() => {
    if (user?.role === 'admin' && accessToken) {
      void loadCountries();
    }
  }, [accessToken, user?.role]);


  function handleInputChange(event) {
    const { name, value, type, checked } = event.target;


    setForm((currentForm) => ({
      ...currentForm,
      [name]: type === 'checkbox' ? checked : value
    }));
  }


  function startCreate() {
    setForm(emptyForm);
    setError('');
    setMessage('');
  }


  function startEdit(country) {
    setForm({
      countryId: country.countryId,
      nameRu: country.nameRu || '',
      isoCode: country.isoCode || '',
      isActive: country.isActive === 1
    });


    setError('');
    setMessage('');
  }


  async function handleSubmit(event) {
    event.preventDefault();


    setIsSaving(true);
    setError('');
    setMessage('');


    try {
      if (form.countryId) {
        await updateCountry({
          token: accessToken,
          countryId: form.countryId,
          nameRu: form.nameRu,
          isoCode: form.isoCode,
          isActive: form.isActive
        });


        setMessage('Страна обновлена.');
      } else {
        await createCountry({
          token: accessToken,
          nameRu: form.nameRu,
          isoCode: form.isoCode
        });


        setMessage('Страна создана.');
      }


      setForm(emptyForm);
      await loadCountries();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }


  async function toggleCountry(country) {
    setIsSaving(true);
    setError('');
    setMessage('');


    try {
      await updateCountry({
        token: accessToken,
        countryId: country.countryId,
        nameRu: country.nameRu,
        isoCode: country.isoCode,
        isActive: country.isActive !== 1
      });


      setMessage(
        country.isActive === 1
          ? 'Страна скрыта.'
          : 'Страна снова опубликована.'
      );


      await loadCountries();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }


  if (user?.role !== 'admin') {
    return (
      <section className="admin-page">
        <div className="admin-empty">
          <h1>Доступ запрещён</h1>


          <p>
            Управление странами доступно только администратору.
          </p>
        </div>
      </section>
    );
  }


  return (
    <section className="admin-page">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">
            Администрирование c.tours
          </p>


          <h1>Управление странами</h1>


          <p className="admin-subtitle">
            Добавляйте страны, редактируйте их данные
            и управляйте публикацией.
          </p>
        </div>


        <button
          className="admin-primary-button"
          type="button"
          onClick={startCreate}
          disabled={isSaving}
        >
          Новая страна
        </button>
      </div>


      {isLoading ? (
        <div className="admin-empty">
          <p>Загружаем страны...</p>
        </div>
      ) : (
        <div className="admin-layout">
          <form
            onSubmit={handleSubmit}
            className="admin-form-card"
          >
            <h2>
              {form.countryId
                ? 'Редактирование страны'
                : 'Новая страна'}
            </h2>


            <div className="admin-field">
              <label htmlFor="country-name">
                Название страны
              </label>


              <input
                id="country-name"
                name="nameRu"
                type="text"
                value={form.nameRu}
                onChange={handleInputChange}
                maxLength={100}
                disabled={isSaving}
                placeholder="Например: Турция"
                required
              />
            </div>


            <div className="admin-field">
              <label htmlFor="country-iso">
                ISO-код
              </label>


              <input
                id="country-iso"
                name="isoCode"
                type="text"
                value={form.isoCode}
                onChange={handleInputChange}
                maxLength={2}
                disabled={isSaving}
                placeholder="Например: TR"
                required
              />


              <p className="admin-field-hint">
                Две латинские буквы, например RU, TR, TH, AE.
              </p>
            </div>


            {form.countryId && (
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={form.isActive}
                  onChange={handleInputChange}
                  disabled={isSaving}
                />


                <span>Страна опубликована</span>
              </label>
            )}


            <div className="admin-form-actions">
              <button
                className="admin-primary-button"
                type="submit"
                disabled={isSaving}
              >
                {isSaving
                  ? 'Сохраняем...'
                  : form.countryId
                    ? 'Сохранить изменения'
                    : 'Создать страну'}
              </button>


              {form.countryId && (
                <button
                  className="admin-secondary-button"
                  type="button"
                  onClick={startCreate}
                  disabled={isSaving}
                >
                  Отменить
                </button>
              )}
            </div>
          </form>


          <div className="admin-list-column">
            <div className="admin-list-header">
              <h2>Все страны</h2>


              <span className="admin-count">
                {countries.length}
              </span>
            </div>


            {countries.length === 0 ? (
              <div className="admin-empty">
                <p>
                  Страны пока не добавлены.
                  Создайте первую страну в форме слева.
                </p>
              </div>
            ) : (
              <ul className="admin-city-list">
                {countries.map((country) => (
                  <li
                    key={country.countryId}
                    className="admin-city-card"
                  >
                    <div className="admin-city-info">
                      <div className="admin-city-title">
                        <h3>{country.nameRu}</h3>


                        <span
                          className={
                            country.isActive === 1
                              ? 'admin-status admin-status-active'
                              : 'admin-status admin-status-hidden'
                          }
                        >
                          {country.isActive === 1
                            ? 'Опубликована'
                            : 'Скрыта'}
                        </span>
                      </div>


                      <p className="admin-city-country">
                        ISO-код: {country.isoCode}
                      </p>
                    </div>


                    <div className="admin-city-actions">
                      <button
                        className="admin-secondary-button"
                        type="button"
                        onClick={() => startEdit(country)}
                        disabled={isSaving}
                      >
                        Редактировать
                      </button>


                      <button
                        className="admin-ghost-button"
                        type="button"
                        onClick={() => toggleCountry(country)}
                        disabled={isSaving}
                      >
                        {country.isActive === 1
                          ? 'Скрыть'
                          : 'Опубликовать'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}


      {error && (
        <p className="admin-alert admin-alert-error" role="alert">
          {error}
        </p>
      )}


      {message && (
        <p className="admin-alert admin-alert-success" role="status">
          {message}
        </p>
      )}
    </section>
  );
}