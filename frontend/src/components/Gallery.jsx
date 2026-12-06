import { useState } from 'react';

export default function Gallery({ photos, alt }) {
  const [active, setActive] = useState(0);

  if (photos.length === 0) {
    return <div className="ct-gallery-main" />;
  }

  const current = photos[Math.min(active, photos.length - 1)];

  return (
    <div className="ct-gallery">
      <div className="ct-gallery-main">
        <img src={current} alt={alt} />
      </div>

      {photos.length > 1 && (
        <div className="ct-gallery-thumbs">
          {photos.map((photo, index) => (
            <button
              key={photo}
              type="button"
              className={
                index === active
                  ? 'ct-gallery-thumb ct-gallery-thumb-active'
                  : 'ct-gallery-thumb'
              }
              onClick={() => setActive(index)}
              aria-label={`Фото ${index + 1}`}
            >
              <img src={photo} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}