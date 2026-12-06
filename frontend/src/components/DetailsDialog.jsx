import { useCallback, useEffect, useState } from 'react';

import Gallery from './Gallery';
import ReviewsBlock from './ReviewsBlock';
import StarRating from './StarRating';

import { getDetails } from '../api/catalog';
import { formatDate } from '../utils/dates';
import { formatPrice } from '../utils/format';
import { pluralReviews } from '../utils/plural';

const TYPE_LABELS = {
  hotel: 'Отель',
  carrier: 'Перевозчик',
  event: 'Событие'
};

const KIND_LABELS = {
  air: 'Авиа',
  train: 'Поезд',
  bus: 'Автобус',
  ship: 'Паром'
};

const TIER_LABELS = {
  budget: 'Бюджетный',
  standard: 'Комфорт',
  premium: 'Премиум'
};

function factsFor(type, item) {
  if (type === 'hotel') {
    return [
      ['Город', item.cityName],
      ['Категория', `${item.stars}★`],
      ['Цена за ночь', formatPrice(item.pricePerNight)]
    ];
  }

  if (type === 'carrier') {
    return [
      ['Страна назначения', item.countryName],
      ['Транспорт', KIND_LABELS[item.kind] ?? item.kind],
      ['Класс', TIER_LABELS[item.tier] ?? item.tier],
      ['Цена на человека', formatPrice(item.price)]
    ];
  }

  return [
    ['Город', item.cityName],
    ['Категория', item.category || '—'],
    [
      'Даты',
      item.isPermanent
        ? 'Круглый год'
        : item.startsAt === item.endsAt
          ? formatDate(item.startsAt)
          : `${formatDate(item.startsAt)} – ${formatDate(item.endsAt)}`
    ],
    ['Цена за человека', formatPrice(item.price)]
  ];
}

export default function DetailsDialog({ type, id, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await getDetails(type, id));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [type, id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const item = data?.item;
  const title = item ? (item.name ?? item.title) : 'Загрузка...';

  return (
    <div
      className="ct-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="ct-modal ct-modal-wide">
        <div className="ct-dialog-head">
          <div>
            <p className="ct-eyebrow">{TYPE_LABELS[type]}</p>

            <h2 id="details-title">{title}</h2>

            {data && data.stats.count > 0 && (
              <span className="ct-rating-line">
                <StarRating value={data.stats.average} />

                <strong>{data.stats.average}</strong>

                <span className="ct-meta">
                  {pluralReviews(data.stats.count)}
                </span>
              </span>
            )}
          </div>

          <button
            className="ct-btn ct-btn-ghost ct-btn-small"
            type="button"
            onClick={onClose}
          >
            Закрыть
          </button>
        </div>

        {error && (
          <p className="ct-alert" role="alert">
            {error}
          </p>
        )}

        {data && (
          <>
            {data.photos.length > 0 && (
              <Gallery photos={data.photos} alt={title} />
            )}

            <dl className="ct-facts">
              {factsFor(type, item).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            {item.description && <p>{item.description}</p>}

            <ReviewsBlock
              type={type}
              id={id}
              stats={data.stats}
              reviews={data.reviews}
              onChanged={load}
            />
          </>
        )}
      </div>
    </div>
  );
}