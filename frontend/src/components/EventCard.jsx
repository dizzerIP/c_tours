import { Link } from 'react-router-dom';

import CoverImage from './CoverImage';
import { formatPrice, formatShortDate } from '../utils/format';

export default function EventCard({ event }) {
  const start = new Date(`${event.startsAt}T00:00:00`);
  const isRange = event.startsAt !== event.endsAt;

  return (
    <li className="ct-card">
      <CoverImage src={event.imageUrl}>
        <div className="ct-chip">
          <strong>{start.getDate()}</strong>

          <span>
            {start.toLocaleDateString('ru-RU', { month: 'short' })}
          </span>
        </div>
      </CoverImage>

      <div className="ct-card-body">
        <p className="ct-meta">
          {event.cityName}, {event.countryName}
          {isRange &&
            ` · ${formatShortDate(event.startsAt)} – ${formatShortDate(event.endsAt)}`}
        </p>

        <h3>{event.title}</h3>

        <p className="ct-clamp">{event.description}</p>

        <div className="ct-tags">
          {event.category && <span>{event.category}</span>}

          <span>
            {event.price > 0 ? formatPrice(event.price) : 'Бесплатно'}
          </span>
        </div>

        <div className="ct-card-foot">
          <Link
            className="ct-btn ct-btn-ghost"
            to={`/tours?country=${event.countryId}&event=${event.eventId}`}
          >
            Собрать тур с этим событием
          </Link>
        </div>
      </div>
    </li>
  );
}