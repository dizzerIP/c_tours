import { Link } from 'react-router-dom';

import { formatPrice } from '../utils/format';

function parseDate(value) {
  return new Date(`${value}T00:00:00`);
}

export default function EventCard({ event }) {
  const start = parseDate(event.startsAt);
  const end = parseDate(event.endsAt);
  const isRange = event.startsAt !== event.endsAt;

  const month = (date) =>
    date.toLocaleDateString('ru-RU', { month: 'short' });

  return (
    <li className="event-card">
      <div className="event-image-wrap">
        {event.imageUrl && (
          <img src={event.imageUrl} alt="" loading="lazy" />
        )}

        <div className="date-badge">
          <strong>{start.getDate()}</strong>
          <span>{month(start)}</span>

          {isRange && (
            <small>
              до {end.getDate()} {month(end)}
            </small>
          )}
        </div>
      </div>

      <div className="event-body">
        <p className="event-place">
          {event.cityName}, {event.countryName}
        </p>

        <h3>{event.title}</h3>

        <p className="event-text">{event.description}</p>

        <div className="event-tags">
          {event.category && <span>{event.category}</span>}

          <span>
            {event.price > 0 ? formatPrice(event.price) : 'Бесплатно'}
          </span>
        </div>

        <Link
          className="event-button"
          to={`/tours?country=${event.countryId}&event=${event.eventId}`}
        >
          Собрать тур с этим событием
        </Link>
      </div>
    </li>
  );
}