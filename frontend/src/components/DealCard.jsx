import { Link } from 'react-router-dom';

import { formatPrice } from '../utils/format';

export default function DealCard({ deal }) {
  const discount = Number(deal.discountPercent) || 0;

  const finalPrice = Math.round((deal.price * (100 - discount)) / 100);

  const includesList = Array.isArray(deal.includes)
    ? deal.includes
    : String(deal.includes || '').split('\n');

  const includes = includesList
    .map((line) => String(line).trim())
    .filter(Boolean)
    .slice(0, 3);

  return (
    <li className="ct-card">
      <div className="ct-cover">
        {deal.imageUrl && <img src={deal.imageUrl} alt={deal.title} />}

        {discount > 0 && (
          <span className="ct-sale-badge">−{discount}%</span>
        )}
      </div>

      <div className="ct-card-body">
        <p className="ct-meta">
          {deal.countryName}
          {deal.season ? ` · ${deal.season}` : ''} · {deal.days} дн.
        </p>

        <h3>{deal.title}</h3>

        {includes.length > 0 && (
          <ul className="ct-checks">
            {includes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}

        {deal.transport && (
          <p className="ct-fact">
            <span>Как добираются</span>
            {deal.transport}
          </p>
        )}

        <div className="ct-price-row">
          {discount > 0 && (
            <span className="ct-price-old">{formatPrice(deal.price)}</span>
          )}

          <span
            className={discount > 0 ? 'ct-price ct-price-sale' : 'ct-price'}
          >
            {formatPrice(finalPrice)}
          </span>

          <span className="ct-price-note">на человека</span>
        </div>

        <div className="ct-card-foot">
          <Link className="ct-btn" to={`/deals/${deal.packageId}`}>
            Подробнее
          </Link>
        </div>
      </div>
    </li>
  );
}