import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { getDestinations, requestQuote } from '../api/travel';
import { formatPrice } from '../utils/format';

import '../styles/travel.css';

const emptyOverrides = { carrierId: '', hotels: {} };

export default function TourBuilderPage() {
  const [searchParams] = useSearchParams();

  const [destinations, setDestinations] = useState([]);
  const [countryId, setCountryId] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [nightsByCity, setNightsByCity] = useState({});
  const [eventIds, setEventIds] = useState([]);
  const [tier, setTier] = useState('standard');
  const [overrides, setOverrides] = useState(emptyOverrides);

  const [quote, setQuote] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [quoteError, setQuoteError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const data = await getDestinations();

        setDestinations(data);

        const country = data.find(
          (entry) => entry.countryId === searchParams.get('country')
        );

        if (country) {
          setCountryId(country.countryId);

          const event = country.cities
            .flatMap((city) => city.events)
            .find((entry) => entry.eventId === searchParams.get('event'));

          if (event) {
            setNightsByCity({ [event.cityId]: 3 });
            setEventIds([event.eventId]);
          }
        }
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setIsLoading(false);
      }
    }

    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const country = destinations.find(
    (entry) => entry.countryId === countryId
  );

  const selectionKey = JSON.stringify({
    countryId,
    travelers,
    nightsByCity,
    eventIds,
    tier,
    overrides
  });

  useEffect(() => {
    const items = Object.entries(nightsByCity).map(
      ([cityId, nights]) => ({ cityId, nights })
    );

    if (!countryId || items.length === 0) {
      setQuote(null);
      setQuoteError('');

      return undefined;
    }

    let cancelled = false;

    requestQuote({
      countryId,
      travelers,
      items,
      eventIds,
      tier,
      overrides
    })
      .then((data) => {
        if (!cancelled) {
          setQuote(data);
          setQuoteError('');
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(requestError.message);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);

  function selectCountry(id) {
    setCountryId(id);
    setNightsByCity({});
    setEventIds([]);
    setOverrides(emptyOverrides);
    setQuote(null);
  }

  function toggleCity(city) {
    setNightsByCity((current) => {
      if (current[city.cityId]) {
        const next = { ...current };

        delete next[city.cityId];

        return next;
      }

      return { ...current, [city.cityId]: 3 };
    });

    setEventIds((current) =>
      current.filter(
        (id) => !city.events.some((event) => event.eventId === id)
      )
    );
  }

  function changeNights(cityId, value) {
    const nights = Math.min(30, Math.max(1, Number(value) || 1));

    setNightsByCity((current) => ({ ...current, [cityId]: nights }));
  }

  function toggleEvent(eventId) {
    setEventIds((current) =>
      current.includes(eventId)
        ? current.filter((id) => id !== eventId)
        : [...current, eventId]
    );
  }

  function changeTier(nextTier) {
    setTier(nextTier);
    setOverrides(emptyOverrides);
  }

  const hasOverrides =
    Boolean(overrides.carrierId) ||
    Object.keys(overrides.hotels).length > 0;

  const current = quote?.current;

  return (
    <section className="page-section">
      <div>
        <h2>Соберите свой тур</h2>

        <p>
          Выберите страну, города и события. Стоимость пересчитывается
          автоматически.
        </p>
      </div>

      {isLoading && <p>Загружаем направления...</p>}

      {error && (
        <p className="admin-alert admin-alert-error" role="alert">
          {error}
        </p>
      )}

      {!isLoading && !error && destinations.length === 0 && (
        <p>
          Направления пока недоступны. Для страны нужны города с отелями и
          перевозчики.
        </p>
      )}

      {destinations.length > 0 && (
        <div className="builder">
          <div className="builder-panel">
            <h2>1. Страна и состав</h2>

            <label>
              Страна
              <select
                value={countryId}
                onChange={(event) => selectCountry(event.target.value)}
              >
                <option value="">Выберите страну</option>

                {destinations.map((entry) => (
                  <option key={entry.countryId} value={entry.countryId}>
                    {entry.nameRu}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Путешественников
              <select
                value={travelers}
                onChange={(event) =>
                  setTravelers(Number(event.target.value))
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
            </label>

            {country && (
              <>
                <h2>2. Города и события</h2>

                {country.cities.map((city) => {
                  const isChecked = Boolean(nightsByCity[city.cityId]);

                  return (
                    <div key={city.cityId} className="city-item">
                      <div className="city-head">
                        <label>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCity(city)}
                          />{' '}
                          {city.nameRu}
                        </label>

                        {isChecked && (
                          <label>
                            Ночей{' '}
                            <input
                              type="number"
                              min="1"
                              max="30"
                              value={nightsByCity[city.cityId]}
                              onChange={(event) =>
                                changeNights(
                                  city.cityId,
                                  event.target.value
                                )
                              }
                            />
                          </label>
                        )}
                      </div>

                      {isChecked && city.events.length > 0 && (
                        <div className="city-events">
                          {city.events.map((event) => (
                            <label key={event.eventId}>
                              <input
                                type="checkbox"
                                checked={eventIds.includes(event.eventId)}
                                onChange={() => toggleEvent(event.eventId)}
                              />{' '}
                              {event.title} ({event.startsAt},{' '}
                              {event.price > 0
                                ? formatPrice(event.price)
                                : 'бесплатно'}
                              )
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="builder-results">
            <h2>3. Варианты поездки</h2>

            {!quote && !quoteError && (
              <p>Выберите страну и хотя бы один город.</p>
            )}

            {quoteError && (
              <p className="admin-alert admin-alert-error" role="alert">
                {quoteError}
              </p>
            )}

            {quote && current && (
              <>
                <div className="variant-row">
                  {quote.variants.map((variant) => (
                    <button
                      key={variant.tier}
                      type="button"
                      className={
                        variant.tier === tier
                          ? 'variant-card variant-card-active'
                          : 'variant-card'
                      }
                      onClick={() => changeTier(variant.tier)}
                    >
                      <strong>{variant.label}</strong>

                      <span>{formatPrice(variant.totals.total)}</span>

                      <small>
                        {formatPrice(variant.totals.perPerson)} на человека
                      </small>
                    </button>
                  ))}
                </div>

                <div className="result-block">
                  <h3>Как добраться</h3>

                  <label>
                    Перевозчик
                    <select
                      value={current.carrier.carrierId}
                      onChange={(event) =>
                        setOverrides((value) => ({
                          ...value,
                          carrierId: event.target.value
                        }))
                      }
                    >
                      {quote.options.carriers.map((carrier) => (
                        <option
                          key={carrier.carrierId}
                          value={carrier.carrierId}
                        >
                          {carrier.name} — {formatPrice(carrier.price)} за
                          человека
                        </option>
                      ))}
                    </select>
                  </label>

                  <p className="event-text">
                    {current.carrier.description}
                  </p>

                  <div className="result-line">
                    <span>Перелёт × {travelers}</span>

                    <strong>{formatPrice(current.carrier.cost)}</strong>
                  </div>
                </div>

                {current.stays.map((stay) => (
                  <div key={stay.cityId} className="result-block">
                    <h3>
                      {stay.cityName}, {stay.nights} ноч.
                    </h3>

                    <label>
                      Отель
                      <select
                        value={stay.hotel.hotelId}
                        onChange={(event) =>
                          setOverrides((value) => ({
                            ...value,
                            hotels: {
                              ...value.hotels,
                              [stay.cityId]: event.target.value
                            }
                          }))
                        }
                      >
                        {quote.options.hotelsByCity[stay.cityId].map(
                          (hotel) => (
                            <option
                              key={hotel.hotelId}
                              value={hotel.hotelId}
                            >
                              {hotel.name} ({hotel.stars}★) —{' '}
                              {formatPrice(hotel.pricePerNight)} за ночь
                            </option>
                          )
                        )}
                      </select>
                    </label>

                    <div className="result-line">
                      <span>Проживание</span>

                      <strong>{formatPrice(stay.cost)}</strong>
                    </div>
                  </div>
                ))}

                {current.events.length > 0 && (
                  <div className="result-block">
                    <h3>События</h3>

                    {current.events.map((event) => (
                      <div key={event.eventId} className="result-line">
                        <span>
                          {event.title} ({event.cityName})
                        </span>

                        <strong>
                          {event.cost > 0
                            ? formatPrice(event.cost)
                            : 'бесплатно'}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}

                <div className="result-total">
                  <span>
                    Итого{hasOverrides ? ' (с вашими изменениями)' : ''}
                  </span>

                  <span>{formatPrice(current.totals.total)}</span>
                </div>

                {hasOverrides && (
                  <button
                    className="admin-secondary-button"
                    type="button"
                    onClick={() => setOverrides(emptyOverrides)}
                  >
                    Сбросить изменения
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}