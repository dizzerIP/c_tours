import { useEffect, useMemo, useState } from 'react';

import { getPackages } from '../api/travel';
import DealCard from '../components/DealCard';

export default function DealsPage() {
  const [deals, setDeals] = useState([]);
  const [season, setSeason] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        setDeals(await getPackages());
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, []);

  const seasons = useMemo(
    () => Array.from(new Set(deals.map((deal) => deal.season).filter(Boolean))),
    [deals]
  );

  const visibleDeals = season
    ? deals.filter((deal) => deal.season === season)
    : deals;

  return (
    <div className="ct-page">
      <div className="ct-page-head">
        <p className="ct-eyebrow">Сезонные предложения</p>

        <h1>Акции</h1>

        <p>
          Готовые маршруты с описанием, транспортом и составом тура.
          Скидка зависит от сезона. Откройте любой тур, чтобы узнать
          подробности, прочитать отзывы и сразу оставить заявку.
        </p>
      </div>

      {isLoading && <p className="ct-hint">Загружаем предложения...</p>}

      {error && (
        <p className="ct-alert" role="alert">
          {error}
        </p>
      )}

      {!isLoading && !error && deals.length === 0 && (
        <div className="ct-empty">Предложений пока нет.</div>
      )}

      {seasons.length > 0 && (
        <div className="ct-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={season === ''}
            className={season === '' ? 'ct-tab ct-tab-active' : 'ct-tab'}
            onClick={() => setSeason('')}
          >
            Все сезоны
          </button>

          {seasons.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={season === item}
              className={
                season === item ? 'ct-tab ct-tab-active' : 'ct-tab'
              }
              onClick={() => setSeason(item)}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <ul className="ct-grid ct-grid-wide">
        {visibleDeals.map((deal) => (
          <DealCard key={deal.packageId} deal={deal} />
        ))}
      </ul>
    </div>
  );
}