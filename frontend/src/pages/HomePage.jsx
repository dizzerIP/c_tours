import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { getEvents } from '../api/travel';
import EventCard from '../components/EventCard';

import '../styles/travel.css';

export default function HomePage() {
  const [events, setEvents] = useState([]);
  const [countryId, setCountryId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        setEvents(await getEvents());
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, []);

  const countries = useMemo(() => {
    const map = new Map();

    events.forEach((event) => {
      const entry = map.get(event.countryId) ?? {
        countryId: event.countryId,
        name: event.countryName,
        count: 0
      };

      entry.count += 1;
      map.set(event.countryId, entry);
    });

    return Array.from(map.values());
  }, [events]);

  const visibleEvents = (
    countryId
      ? events.filter((event) => event.countryId === countryId)
      : events
  ).slice(0, 8);

  return (
    <>
      <section className="hero">
        <h1>Соберите путешествие своей мечты</h1>

        <p>
          Выберите страну, города и события. Мы подберём перевозчика и
          отели и сразу посчитаем стоимость.
        </p>

        <div className="hero-actions">
          <Link className="hero-button" to="/tours">
            Собрать свой тур
          </Link>

          <Link className="hero-button hero-button-outline" to="/deals">
            Смотреть акции
          </Link>
        </div>
      </section>

      <section className="page-section">
        <h2>Главные события</h2>

        {isLoading && <p>Загружаем события...</p>}

        {error && (
          <p className="admin-alert admin-alert-error" role="alert">
            {error}
          </p>
        )}

        {!isLoading && !error && events.length === 0 && (
          <p>Ближайших событий пока нет.</p>
        )}

        {events.length > 0 && (
          <>
            <div className="country-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                className={
                  countryId === ''
                    ? 'country-tab country-tab-active'
                    : 'country-tab'
                }
                onClick={() => setCountryId('')}
              >
                Все страны
              </button>

              {countries.map((country) => (
                <button
                  key={country.countryId}
                  type="button"
                  role="tab"
                  className={
                    countryId === country.countryId
                      ? 'country-tab country-tab-active'
                      : 'country-tab'
                  }
                  onClick={() => setCountryId(country.countryId)}
                >
                  {country.name}
                </button>
              ))}
            </div>

            <ul className="event-grid">
              {visibleEvents.map((event) => (
                <EventCard key={event.eventId} event={event} />
              ))}
            </ul>
          </>
        )}
      </section>

      {countries.length > 0 && (
        <section className="page-section">
          <h2>Куда поехать</h2>

          <div className="destination-grid">
            {countries.map((country) => (
              <Link
                key={country.countryId}
                className="destination-tile"
                to={`/tours?country=${country.countryId}`}
              >
                <strong>{country.name}</strong>

                <span>Событий: {country.count}</span>

                <span>Собрать тур →</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}