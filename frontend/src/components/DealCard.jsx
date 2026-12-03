import { Link } from 'react-router-dom';

import CoverImage from './CoverImage';
import { formatPrice, pluralDays } from '../utils/format';

export default function DealCard({ deal }) {
  const hasDiscount = deal.discountPercent > 0;

  return (
    <li className="ct-card">
      <CoverImage src={deal.imageUrl}>
        {hasDiscount && (
          <span className="ct-sale-badge">−{deal.discountPercent}%</span>
        )}
      </CoverImage>

      <div className="ct-card-body">
        <p className="ct-meta">
          {deal.countryName} · {deal.days} {pluralDays(deal.days)}
          {deal.season && ` · ${deal.season}`}
        </p>

        <h3>{deal.title}</h3>

        {deal.description && (
          <p className="ct-clamp">{deal.description}</p>
        )}

        {deal.includes.length > 0 && (
          <ul className="ct-checks">
            {deal.includes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}

        {deal.transport && (
          <p className="ct-fact">
            <span>Как добраться</span>
            {deal.transport}
          </p>
        )}

        <div className="ct-card-foot">
          <div className="ct-price-row">
            {hasDiscount && (
              <span className="ct-price-old">
                {formatPrice(deal.price)}
              </span>
            )}

            <span
              className={
                hasDiscount ? 'ct-price ct-price-sale' : 'ct-price'
              }
            >
              {formatPrice(deal.discountedPrice)}
            </span>

            <span className="ct-price-note">за человека</span>
          </div>

          <p />

          <Link
            className="ct-btn"
            to={`/tours?country=${deal.countryId}`}
          >
            Настроить тур
          </Link>
        </div>
      </div>
    </li>
  );
}