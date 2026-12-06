const STARS = [1, 2, 3, 4, 5];

export default function StarRating({ value = 0, onChange }) {
  if (!onChange) {
    return (
      <span
        className="ct-stars"
        role="img"
        aria-label={`Оценка ${value} из 5`}
      >
        {STARS.map((star) => (
          <span
            key={star}
            className={
              star <= Math.round(value) ? 'ct-star ct-star-on' : 'ct-star'
            }
            aria-hidden="true"
          >
            ★
          </span>
        ))}
      </span>
    );
  }

  return (
    <span
      className="ct-stars ct-stars-input"
      role="radiogroup"
      aria-label="Ваша оценка"
    >
      {STARS.map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} из 5`}
          className={star <= value ? 'ct-star ct-star-on' : 'ct-star'}
          onClick={() => onChange(star)}
        >
          ★
        </button>
      ))}
    </span>
  );
}