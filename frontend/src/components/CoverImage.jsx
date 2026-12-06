import { useState } from 'react';

export default function CoverImage({ src, alt = '', children }) {
  const [isFailed, setIsFailed] = useState(false);

  return (
    <div className="ct-cover">
      {src && !isFailed && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setIsFailed(true)}
        />
      )}

      {children}
    </div>
  );
}