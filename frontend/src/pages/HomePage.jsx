import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  getEvents,
  getPackages,
  getDestinations
} from '../api/travel';

import CoverImage from '../components/CoverImage';
import DealCard from '../components/DealCard';
import EventCard from '../components/EventCard';

export default function HomePage() {
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [deals, setDeals] = useState([]);
  const [destinations, setDestinations] = useState([]);

  const [countryTab, setCountryTab] = useState('');
  const [searchCountry, setSearchCountry] = useState('');
  const [searchTravelers, setSearchTravelers] = useState(2);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const [eventsResult, dealsResult, destinationsResult] =
        await Promise.allSettled([
          getEvents(),
          getPackages(),
          getDestinations()
        ]);

      if (eventsResult.status === 'fulfilled') {
        setEvents(eventsResult.value);
      } else {
        setError(eventsResult.reason.message);
      }

      if (dealsResult.status === 'fulfilled') {
        setDeals(dealsResult.value);
      }

      if (destinationsResult.status === 'fulfilled') {
        setDestinations(destinationsResult.value);
      }

      setIsLoading(false);
    }

    void load();
  }, []);

  const countries = useMemo(() => {
    const map = new Map();

    events.forEach((event) => {
      const entry = map.get(event.countryId) ?? {
        countryId: event.countryId,
        name: event.countryName,
        imageUrl: event.imageUrl,
        count: 0
      };

      entry.count += 1;
      map.set(event.countryId, entry);
    });

    return Array.from(map.values());
  }, [events]);

  const visibleEvents = (
    countryTab
      ? events.filter((event) => event.countryId === countryTab)
      : events
  ).slice(0, 8);

  function handleSearch(event) {
    event.preventDefault();

    const params = new URLSearchParams();

    if (searchCountry) {
      params.set('country', searchCountry);
    }

    params.set('travelers', String(searchTravelers));

    navigate(`/tours?${params.toString()}`);
  }

  return (
    <>
      <section className="ct-hero">
        <div className="ct-hero-inner">
          <p className="ct-eyebrow">Путешествия по вашему маршруту</p>

          <h1>Соберите поездку, которая подходит именно вам</h1>

          <p>
            Выберите страну, города и события. Мы подберём перевозчика
            и отели и сразу покажем стоимость в трёх вариантах.
          </p>

          <div className="ct-hero-actions">
            <Link className="ct-btn ct-btn-light" to="/tours">
              Собрать свой тур
            </Link>

            <Link className="ct-btn ct-btn-outline-light" to="/deals">
              Готовые туры со скидкой
            </Link>
          </div>
        </div>
      </section>

      {destinations.length > 0 && (
        <form className="ct-booking" onSubmit={handleSearch}>
          <div className="ct-field">
            <label htmlFor="home-country">Куда поедем</label>

            <select
              id="home-country"
              className="ct-select"
              value={searchCountry}
              onChange={(event) => setSearchCountry(event.target.value)}
            >
              <option value="">Выберите страну</option>

              {destinations.map((country) => (
                <option
                  key={country.countryId}
                  value={country.countryId}
                >
                  {country.nameRu}
                </option>
              ))}
            </select>
          </div>

          <div className="ct-field">
            <label htmlFor="home-travelers">Путешественников</label>

            <select
              id="home-travelers"
              className="ct-select"
              value={searchTravelers}
              onChange={(event) =>
                setSearchTravelers(Number(event.target.value))
              }
            >
              {Array.from({ length: 10 }, (_, index) => index + 1).map(
                (count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                )
              )}
            </select>
          </div>

          <button className="ct-btn" type="submit">
            Подобрать тур
          </button>
        </form>
      )}

      <section className="ct-section">
        <div className="ct-section-head">
          <div>
            <p className="ct-eyebrow">Три шага</p>

            <h2>Как собрать тур</h2>
          </div>
        </div>

        <ol className="ct-steps">
          <li>
            <strong>01</strong>

            <h3>Страна и города</h3>

            <p>
              Выберите страну и отметьте города, которые хотите
              посетить, с количеством ночей в каждом.
            </p>
          </li>

          <li>
            <strong>02</strong>

            <h3>События</h3>

            <p>
              Добавьте фестивали, концерты и экскурсии, которые
              проходят в выбранных городах.
            </p>
          </li>

          <li>
            <strong>03</strong>

            <h3>Три варианта цены</h3>

            <p>
              Сравните бюджетный, комфортный и премиальный варианты и
              замените перевозчика или отель на свой.
            </p>
          </li>
        </ol>
      </section>

      <section className="ct-section">
        <div className="ct-section-head">
          <div>
            <p className="ct-eyebrow">Афиша</p>

            <h2>Главные события</h2>

            <p>
              Ближайшие мероприятия в разных странах. Нажмите на событие,
              и мы начнём собирать тур вокруг него.
            </p>
          </div>
        </div>

        {isLoading && <p className="ct-hint">Загружаем события...</p>}

        {error && (
          <p className="ct-alert" role="alert">
            {error}
          </p>
        )}

        {!isLoading && !error && events.length === 0 && (
          <div className="ct-empty">Ближайших событий пока нет.</div>
        )}

        {events.length > 0 && (
          <>
            <div className="ct-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={countryTab === ''}
                className={
                  countryTab === '' ? 'ct-tab ct-tab-active' : 'ct-tab'
                }
                onClick={() => setCountryTab('')}
              >
                Все страны
              </button>

              {countries.map((country) => (
                <button
                  key={country.countryId}
                  type="button"
                  role="tab"
                  aria-selected={countryTab === country.countryId}
                  className={
                    countryTab === country.countryId
                      ? 'ct-tab ct-tab-active'
                      : 'ct-tab'
                  }
                  onClick={() => setCountryTab(country.countryId)}
                >
                  {country.name}
                </button>
              ))}
            </div>

            <ul className="ct-grid">
              {visibleEvents.map((event) => (
                <EventCard key={event.eventId} event={event} />
              ))}
            </ul>
          </>
        )}
      </section>

      {countries.length > 0 && (
        <section className="ct-section">
          <div className="ct-section-head">
            <div>
              <p className="ct-eyebrow">Направления</p>

              <h2>Куда поехать</h2>
            </div>
          </div>

          <ul className="ct-grid">
            {countries.map((country) => (
              <li key={country.countryId} className="ct-card ct-tile">
                <Link
                  to={`/tours?country=${country.countryId}`}
                  style={{ color: 'inherit', textDecoration: 'none' }}
                >
                  <CoverImage src={country.imageUrl} />

                  <div className="ct-card-body">
                    <h3>{country.name}</h3>

                    <p className="ct-meta">
                      Событий в афише: {country.count}
                    </p>

                    <span className="ct-link-arrow">
                      Собрать тур →
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deals.length > 0 && (
        <section className="ct-section">
          <div className="ct-section-head">
            <div>
              <p className="ct-eyebrow">Акции</p>

              <h2>Готовые туры со скидкой</h2>

              <p>
                Маршруты, которые мы уже собрали. Скидка зависит от
                сезона.
              </p>
            </div>

            <Link className="ct-link-arrow" to="/deals">
              Все акции →
            </Link>
          </div>

          <ul className="ct-grid ct-grid-wide">
            {deals.slice(0, 3).map((deal) => (
              <DealCard key={deal.packageId} deal={deal} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}