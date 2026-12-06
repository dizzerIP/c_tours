import { useState } from 'react';
import { Link } from 'react-router-dom';

import StarRating from './StarRating';

import { deleteReview, postReview } from '../api/catalog';
import { useAuth } from '../store/useAuth';
import { pluralReviews } from '../utils/plural';
import { sanitizeText } from '../utils/validation';

function formatReviewDate(value) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
}

function initial(name) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

export default function ReviewsBlock({
  type,
  id,
  stats,
  reviews,
  onChanged,
  hideTitle = false
}) {
  const { accessToken, isAuthenticated, user } = useAuth();

  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter(
      (review) => Math.round(review.rating) === star
    ).length;

    return {
      star,
      count,
      percent: reviews.length > 0 ? (count / reviews.length) * 100 : 0
    };
  });

  async function handleSubmit(event) {
    event.preventDefault();

    if (rating < 1) {
      setError('Поставьте оценку от 1 до 5.');
      return;
    }

    if (text.trim().length < 10) {
      setError('Напишите отзыв не короче 10 символов.');
      return;
    }

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      await postReview({
        token: accessToken,
        type,
        id,
        rating,
        text: text.trim()
      });

      setRating(0);
      setText('');
      setMessage('Спасибо! Ваш отзыв опубликован.');

      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(review) {
    if (!window.confirm('Удалить этот отзыв?')) {
      return;
    }

    try {
      await deleteReview({ token: accessToken, reviewId: review.reviewId });

      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="ct-rv" aria-label="Отзывы">
      {!hideTitle && <h3 className="ct-rv-title">Отзывы</h3>}

      {stats.count > 0 ? (
        <div className="ct-rv-summary">
          <div className="ct-rv-score">
            <strong>{stats.average}</strong>

            <StarRating value={stats.average} />

            <span>{pluralReviews(stats.count)}</span>
          </div>

          <ul className="ct-rv-bars" aria-label="Распределение оценок">
            {distribution.map((row) => (
              <li key={row.star}>
                <span className="ct-rv-bar-label">{row.star} ★</span>

                <span className="ct-rv-bar">
                  <span style={{ width: `${row.percent}%` }} />
                </span>

                <span className="ct-rv-bar-count">{row.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="ct-rv-empty">
          Отзывов пока нет. Станьте первым, кто поделится впечатлениями.
        </div>
      )}

      {reviews.length > 0 && (
        <div className="ct-rv-list">
          {reviews.map((review) => (
            <article key={review.reviewId} className="ct-rv-card">
              <div className="ct-rv-avatar" aria-hidden="true">
                {initial(review.authorName)}
              </div>

              <div className="ct-rv-body">
                <div className="ct-rv-head">
                  <div>
                    <strong>{review.authorName}</strong>

                    <span className="ct-rv-date">
                      {formatReviewDate(review.createdAt)}
                    </span>
                  </div>

                  <div className="ct-rv-head-right">
                    <StarRating value={review.rating} />
                  </div>
                </div>

                <p>{review.body}</p>

                {user?.role === 'admin' && (
                  <button
                    className="ct-link-btn"
                    type="button"
                    onClick={() => handleDelete(review)}
                  >
                    Удалить отзыв
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {isAuthenticated ? (
        <form className="ct-rv-form" onSubmit={handleSubmit} noValidate>
          <h4>Оставить отзыв</h4>

          <div className="ct-rv-form-rating">
            <span>Ваша оценка</span>

            <StarRating value={rating} onChange={setRating} />
          </div>

          <textarea
            className="ct-input"
            placeholder="Расскажите о впечатлениях (от 10 символов)"
            value={text}
            onChange={(event) => {
              setText(sanitizeText(event.target.value, 1000));
            }}
            maxLength={1000}
            disabled={isSaving}
          />

          {error && (
            <p className="ct-alert" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="ct-alert ct-alert-success" role="status">
              {message}
            </p>
          )}

          <div>
            <button className="ct-btn" type="submit" disabled={isSaving}>
              {isSaving ? 'Отправляем...' : 'Опубликовать'}
            </button>
          </div>
        </form>
      ) : (
        <p className="ct-rv-login">
          <Link to="/login">Войдите</Link>, чтобы оставить отзыв.
        </p>
      )}
    </section>
  );
}