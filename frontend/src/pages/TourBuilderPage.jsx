import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

import BookingDialog from '../components/BookingDialog';
import DetailsDialog from '../components/DetailsDialog';

import { getDestinations, requestQuote } from '../api/travel';
import { createTripRequest } from '../api/trips';
import { useAuth } from '../store/useAuth';
import { addDays, formatDate, todayString } from '../utils/dates';
import { formatPrice, formatShortDate } from '../utils/format';

const emptyOverrides = { carrierId: '', hotels: {} };

function Stepper({ value, min, max, onChange, label }) {
  return (
    <div className="ct-stepper" role="group" aria-label={label}>
      <button
        type="button"
        aria-label="Меньше"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>

      <span>{value}</span>

      <button
        type="button"
        aria-label="Больше"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

function percent(factor) {
  const value = Math.round((factor - 1) * 100);

  return value > 0 ? `+${value}%` : `−${Math.abs(value)}%`;
}

function fitsStay(event, stay) {
  return (
    Boolean(stay) &&
    event.startsAt <= stay.depart &&
    event.endsAt >= stay.arrive
  );
}

function eventDates(event) {
  if (event.isPermanent) {
    return 'Доступно в любые даты';
  }

  if (event.startsAt === event.endsAt) {
    return formatShortDate(event.startsAt);
  }

  return `${formatShortDate(event.startsAt)} – ${formatShortDate(
    event.endsAt
  )}`;
}

export default function TourBuilderPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { accessToken, isAuthenticated, user } = useAuth();

  const today = todayString();

  const [destinations, setDestinations] = useState([]);
  const [countryId, setCountryId] = useState('');
  const [startDate, setStartDate] = useState(addDays(today, 14));
  const [travelers, setTravelers] = useState(() => {
    const value = Number(searchParams.get('travelers'));

    return Number.isInteger(value) && value >= 1 && value <= 10
      ? value
      : 2;
  });
  const [nightsByCity, setNightsByCity] = useState({});
  const [eventIds, setEventIds] = useState([]);
  const [tier, setTier] = useState('standard');
  const [overrides, setOverrides] = useState(emptyOverrides);

  const [quote, setQuote] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [quoteError, setQuoteError] = useState('');

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [isBooked, setIsBooked] = useState(false);

  const [details, setDetails] = useState(null);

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

            if (!event.isPermanent) {
              setStartDate(
                event.startsAt > todayString()
                  ? event.startsAt
                  : todayString()
              );
            }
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

  const timeline = useMemo(() => {
    const result = {};

    if (!startDate) {
      return result;
    }

    let cursor = startDate;

    Object.entries(nightsByCity).forEach(([cityId, nights]) => {
      const depart = addDays(cursor, nights);

      result[cityId] = { arrive: cursor, depart };
      cursor = depart;
    });

    return result;
  }, [startDate, nightsByCity]);

  const tripEnd = useMemo(() => {
    const stays = Object.values(timeline);

    return stays.length > 0 ? stays[stays.length - 1].depart : '';
  }, [timeline]);

  const effectiveEventIds = useMemo(() => {
    if (!country) {
      return [];
    }

    const allEvents = country.cities.flatMap((city) => city.events);

    return eventIds.filter((id) => {
      const event = allEvents.find((entry) => entry.eventId === id);

      return event && fitsStay(event, timeline[event.cityId]);
    });
  }, [eventIds, country, timeline]);

  function buildPayload() {
    return {
      countryId,
      travelers,
      startDate,
      items: Object.entries(nightsByCity).map(([cityId, nights]) => ({
        cityId,
        nights
      })),
      eventIds: effectiveEventIds,
      tier,
      overrides
    };
  }

  const selectionKey = JSON.stringify({
    countryId,
    travelers,
    startDate,
    nightsByCity,
    effectiveEventIds,
    tier,
    overrides
  });

  useEffect(() => {
    if (!countryId || !startDate || Object.keys(nightsByCity).length === 0) {
      setQuote(null);
      setQuoteError('');

      return undefined;
    }

    let cancelled = false;

    requestQuote(buildPayload())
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
    setIsBooked(false);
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

    setIsBooked(false);
  }

  function changeNights(cityId, value) {
    const nights = Math.min(30, Math.max(1, value));

    setNightsByCity((current) => ({ ...current, [cityId]: nights }));
    setIsBooked(false);
  }

  function toggleEvent(eventId) {
    setEventIds((current) =>
      current.includes(eventId)
        ? current.filter((id) => id !== eventId)
        : [...current, eventId]
    );

    setIsBooked(false);
  }

  function changeTier(nextTier) {
    setTier(nextTier);
    setOverrides(emptyOverrides);
    setIsBooked(false);
  }

  function openBooking() {
    if (!isAuthenticated) {
      navigate('/login');

      return;
    }

    setBookingError('');
    setIsBookingOpen(true);
  }

  async function submitBooking(contact) {
    setIsBooking(true);
    setBookingError('');

    try {
      await createTripRequest({
        token: accessToken,
        payload: { ...buildPayload(), contact }
      });

      setIsBookingOpen(false);
      setIsBooked(true);
    } catch (requestError) {
      setBookingError(requestError.message);
    } finally {
      setIsBooking(false);
    }
  }

  const hasOverrides =
    Boolean(overrides.carrierId) ||
    Object.keys(overrides.hotels).length > 0;

  const current = quote?.current;
  const season = quote?.meta?.season;

  return (
    <div className="ct-page">
      <div className="ct-page-head">
        <p className="ct-eyebrow">Конструктор</p>

        <h1>Соберите свой тур</h1>

        <p>
          Выберите страну, даты, города и события. Мы подберём перевозчика
          и отели и пересчитаем стоимость при каждом изменении.
        </p>
      </div>

      {isLoading && <p className="ct-hint">Загружаем направления...</p>}

      {error && (
        <p className="ct-alert" role="alert">
          {error}
        </p>
      )}

      {!isLoading && !error && destinations.length === 0 && (
        <div className="ct-empty">
          Направления пока недоступны. Для страны нужны города с отелями
          и перевозчики.
        </div>
      )}

      {destinations.length > 0 && (
        <div className="ct-builder">
          <div className="ct-builder-main">
            <section className="ct-step">
              <div className="ct-step-head">
                <span className="ct-step-num">1</span>

                <h2>Страна, даты и состав группы</h2>
              </div>

              <div className="ct-form">
                <div className="ct-form-row">
                  <div className="ct-field">
                    <label htmlFor="builder-country">Страна</label>

                    <select
                      id="builder-country"
                      className="ct-select"
                      value={countryId}
                      onChange={(event) => selectCountry(event.target.value)}
                    >
                      <option value="">Выберите страну</option>

                      {destinations.map((entry) => (
                        <option
                          key={entry.countryId}
                          value={entry.countryId}
                        >
                          {entry.nameRu}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ct-field">
                    <span>Путешественников</span>

                    <Stepper
                      value={travelers}
                      min={1}
                      max={10}
                      label="Количество путешественников"
                      onChange={(value) => {
                        setTravelers(value);
                        setIsBooked(false);
                      }}
                    />
                  </div>
                </div>

                <div className="ct-form-row">
                  <div className="ct-field">
                    <label htmlFor="builder-start">Дата начала поездки</label>

                    <input
                      id="builder-start"
                      className="ct-input"
                      type="date"
                      min={today}
                      value={startDate}
                      onChange={(event) => {
                        setStartDate(event.target.value);
                        setIsBooked(false);
                      }}
                    />
                  </div>

                  <div className="ct-field">
                    <span>Возвращение</span>

                    <p className="ct-date-line">
                      {tripEnd
                        ? formatDate(tripEnd)
                        : 'Появится после выбора городов'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="ct-step">
              <div className="ct-step-head">
                <span className="ct-step-num">2</span>

                <h2>Города и события</h2>
              </div>

              {!country && (
                <p className="ct-hint">
                  Сначала выберите страну. Затем отметьте города и
                  события, которые хотите включить в поездку.
                </p>
              )}

              {country &&
                country.cities.map((city) => {
                  const isChecked = Boolean(nightsByCity[city.cityId]);
                  const stay = timeline[city.cityId];

                  return (
                    <div
                      key={city.cityId}
                      className={
                        isChecked ? 'ct-city ct-city-selected' : 'ct-city'
                      }
                    >
                      <div className="ct-city-head">
                        <div>
                          <label className="ct-check">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleCity(city)}
                            />

                            {city.nameRu}
                          </label>

                          {isChecked && stay && (
                            <p className="ct-date-line">
                              {formatShortDate(stay.arrive)} –{' '}
                              {formatShortDate(stay.depart)}
                            </p>
                          )}
                        </div>

                        {isChecked && (
                          <div className="ct-nights">
                            <span>Ночей</span>

                            <Stepper
                              value={nightsByCity[city.cityId]}
                              min={1}
                              max={30}
                              label={`Ночей в городе ${city.nameRu}`}
                              onChange={(value) =>
                                changeNights(city.cityId, value)
                              }
                            />
                          </div>
                        )}
                      </div>

                      {isChecked && city.events.length > 0 && (
                        <div className="ct-city-events">
                          <h4>События в городе</h4>

                          {city.events.map((event) => {
                            const fits = fitsStay(event, stay);

                            return (
                              <label
                                key={event.eventId}
                                className={
                                  fits
                                    ? 'ct-event-row'
                                    : 'ct-event-row ct-event-off'
                                }
                              >
                                <input
                                  type="checkbox"
                                  disabled={!fits}
                                  checked={effectiveEventIds.includes(
                                    event.eventId
                                  )}
                                  onChange={() => toggleEvent(event.eventId)}
                                />

                                <span>
                                  {event.title}

                                  <small>
                                    {eventDates(event)}
                                    {!fits &&
                                      !event.isPermanent &&
                                      ' · не попадает в даты пребывания'}
                                  </small>

                                  <button
                                    className="ct-link-btn"
                                    type="button"
                                    onClick={(clickEvent) => {
                                      clickEvent.preventDefault();
                                      setDetails({
                                        type: 'event',
                                        id: event.eventId
                                      });
                                    }}
                                  >
                                    Подробнее
                                  </button>
                                </span>

                                <strong>
                                  {event.price > 0
                                    ? formatPrice(event.price)
                                    : 'Бесплатно'}
                                </strong>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </section>

            <section className="ct-step">
              <div className="ct-step-head">
                <span className="ct-step-num">3</span>

                <h2>Вариант поездки</h2>
              </div>

              {!quote && !quoteError && (
                <p className="ct-hint">
                  Выберите страну, дату и хотя бы один город. Здесь
                  появятся три варианта с ценой.
                </p>
              )}

              {quoteError && (
                <p className="ct-alert" role="alert">
                  {quoteError}
                </p>
              )}

              {quote && current && (
                <>
                  <div className="ct-variants">
                    {quote.variants.map((variant) => {
                      const stars = Array.from(
                        new Set(variant.stays.map((stay) => stay.hotel.stars))
                      )
                        .sort()
                        .join(', ');

                      return (
                        <button
                          key={variant.tier}
                          type="button"
                          aria-pressed={variant.tier === tier}
                          className={
                            variant.tier === tier
                              ? 'ct-variant ct-variant-active'
                              : 'ct-variant'
                          }
                          onClick={() => changeTier(variant.tier)}
                        >
                          <strong>{variant.label}</strong>

                          <span className="ct-price">
                            {formatPrice(variant.totals.total)}
                          </span>

                          <small>
                            {formatPrice(variant.totals.perPerson)} на
                            человека
                          </small>

                          <small>
                            {variant.carrier.name} · отели {stars}★
                          </small>
                        </button>
                      );
                    })}
                  </div>

                  <div className="ct-details">
                    <div className="ct-detail">
                      <h3>Как добраться</h3>

                      <div className="ct-field">
                        <label htmlFor="builder-carrier">Перевозчик</label>

                        <select
                          id="builder-carrier"
                          className="ct-select"
                          value={current.carrier.carrierId}
                          onChange={(event) => {
                            setOverrides((value) => ({
                              ...value,
                              carrierId: event.target.value
                            }));
                            setIsBooked(false);
                          }}
                        >
                          {quote.options.carriers.map((carrier) => (
                            <option
                              key={carrier.carrierId}
                              value={carrier.carrierId}
                            >
                              {carrier.name} —{' '}
                              {formatPrice(carrier.price)} за человека
                            </option>
                          ))}
                        </select>
                      </div>

                      <p className="ct-note">
                        {current.carrier.description}
                      </p>

                      <button
                        className="ct-link-btn"
                        type="button"
                        onClick={() =>
                          setDetails({
                            type: 'carrier',
                            id: current.carrier.carrierId
                          })
                        }
                      >
                        Подробнее о перевозчике
                      </button>

                      <div className="ct-row">
                        <span>Перелёт, {travelers} чел.</span>

                        <strong>{formatPrice(current.carrier.cost)}</strong>
                      </div>
                    </div>

                    {current.stays.map((stay) => (
                      <div key={stay.cityId} className="ct-detail">
                        <h3>
                          {stay.cityName}, {stay.nights} ноч.
                        </h3>

                        <p className="ct-date-line">
                          {formatDate(stay.arrive)} – {formatDate(stay.depart)}
                        </p>

                        <div className="ct-field">
                          <label htmlFor={`hotel-${stay.cityId}`}>
                            Отель
                          </label>

                          <select
                            id={`hotel-${stay.cityId}`}
                            className="ct-select"
                            value={stay.hotel.hotelId}
                            onChange={(event) => {
                              setOverrides((value) => ({
                                ...value,
                                hotels: {
                                  ...value.hotels,
                                  [stay.cityId]: event.target.value
                                }
                              }));
                              setIsBooked(false);
                            }}
                          >
                            {quote.options.hotelsByCity[stay.cityId].map(
                              (hotel) => (
                                <option
                                  key={hotel.hotelId}
                                  value={hotel.hotelId}
                                >
                                  {hotel.name} ({hotel.stars}★) —{' '}
                                  {formatPrice(hotel.pricePerNight)} за
                                  ночь, базовая цена
                                </option>
                              )
                            )}
                          </select>
                        </div>

                        <button
                          className="ct-link-btn"
                          type="button"
                          onClick={() =>
                            setDetails({
                              type: 'hotel',
                              id: stay.hotel.hotelId
                            })
                          }
                        >
                          Подробнее об отеле
                        </button>

                        <div className="ct-row">
                          <span>Проживание с учётом сезона</span>

                          <strong>{formatPrice(stay.cost)}</strong>
                        </div>
                      </div>
                    ))}

                    {hasOverrides && (
                      <button
                        className="ct-btn ct-btn-ghost"
                        type="button"
                        onClick={() => setOverrides(emptyOverrides)}
                      >
                        Вернуть подбор сайта
                      </button>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>

          <aside className="ct-summary" aria-label="Стоимость тура">
            <h2>Ваш тур</h2>

            {!current && (
              <p className="ct-hint">
                Выберите страну, дату и город, и здесь появится стоимость.
              </p>
            )}

            {current && (
              <>
                <p className="ct-meta">
                  {country?.nameRu} · {travelers} чел. · вариант «
                  {current.label}»
                  {hasOverrides && ' с вашими изменениями'}
                </p>

                <p className="ct-date-line">
                  {formatDate(quote.meta.startDate)} –{' '}
                  {formatDate(quote.meta.endDate)} · {quote.meta.nights} ноч.
                </p>

                {season && season.id !== 'regular' && (
                  <p className="ct-note">
                    {season.label}: отели {percent(season.hotelFactor)},
                    перелёт {percent(season.transportFactor)}.
                  </p>
                )}

                <ul className="ct-summary-list">
                  <li className="ct-row">
                    <span>Перелёт: {current.carrier.name}</span>

                    <strong>{formatPrice(current.totals.transport)}</strong>
                  </li>

                  {current.stays.map((stay) => (
                    <li key={stay.cityId} className="ct-row">
                      <span>
                        {stay.cityName}, {stay.nights} ноч.
                        <br />
                        <small className="ct-meta">{stay.hotel.name}</small>
                      </span>

                      <strong>{formatPrice(stay.cost)}</strong>
                    </li>
                  ))}

                  {current.events.length > 0 && (
                    <li className="ct-row">
                      <span>События: {current.events.length}</span>

                      <strong>{formatPrice(current.totals.events)}</strong>
                    </li>
                  )}
                </ul>

                <div className="ct-summary-total">
                  <span className="ct-meta">Итого</span>

                  <span className="ct-price">
                    {formatPrice(current.totals.total)}
                  </span>

                  <span className="ct-meta">
                    {formatPrice(current.totals.perPerson)} на человека
                  </span>
                </div>

                <div className="ct-summary-actions">
                  <button
                    className="ct-btn"
                    type="button"
                    onClick={openBooking}
                  >
                    Оформить заявку
                  </button>

                  {isBooked && (
                    <p className="ct-alert ct-alert-success" role="status">
                      Заявка отправлена. Статус можно посмотреть в
                      разделе <Link to="/my-trips">«Мои туры»</Link>.
                    </p>
                  )}
                </div>

                <p className="ct-note">
                  Стоимость ориентировочная и считается по ценам
                  перевозчиков и отелей из каталога.
                </p>
              </>
            )}
          </aside>
        </div>
      )}

      {isBookingOpen && current && (
        <BookingDialog
          total={current.totals.total}
          defaultName={user?.fullName}
          defaultPhone={user?.phoneNumber}
          isSaving={isBooking}
          error={bookingError}
          onClose={() => setIsBookingOpen(false)}
          onSubmit={submitBooking}
        />
      )}

      {details && (
        <DetailsDialog
          type={details.type}
          id={details.id}
          onClose={() => setDetails(null)}
        />
      )}
    </div>
  );
}