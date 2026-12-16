import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';


import BookingDialog from '../components/BookingDialog';
import DatePicker from '../components/DatePicker';
import Gallery from '../components/Gallery';
import ReviewsBlock from '../components/ReviewsBlock';


import { getDetails, requestPackage } from '../api/catalog';
import { useAuth } from '../store/useAuth';
import { addDays, formatDate } from '../utils/dates';
import { formatPrice } from '../utils/format';


function splitDescription(text) {
  const paragraphs = (text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);


  if (paragraphs.length > 1) {
    return { lead: paragraphs[0], rest: paragraphs.slice(1) };
  }


  const sentences = (paragraphs[0] || '').split(/(?<=[.!?])\s+/);


  if (sentences.length > 2) {
    return { lead: sentences[0], rest: [sentences.slice(1).join(' ')] };
  }


  return { lead: paragraphs[0] || '', rest: [] };
}


function Card({ title, subtitle, children }) {
  return (
    <section className="ct-pkg-card">
      <header className="ct-pkg-card-head">
        <h2>{title}</h2>


        {subtitle && <p>{subtitle}</p>}
      </header>


      {children}
    </section>
  );
}


export default function PackageDetailsPage() {
  const { packageId } = useParams();
  const navigate = useNavigate();


  const { accessToken, isAuthenticated, user } = useAuth();


  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');


  const [startDate, setStartDate] = useState('');
  const [travelers, setTravelers] = useState(2);


  const [pageError, setPageError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [done, setDone] = useState(false);


  const today = new Date().toLocaleDateString('sv-SE');


  const load = useCallback(async () => {
    try {
      setData(await getDetails('package', packageId));
      setLoadError('');
    } catch (requestError) {
      setLoadError(requestError.message);
    }
  }, [packageId]);


  useEffect(() => {
    void load();
  }, [load]);


  function openBooking() {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }


    if (!startDate || startDate < today) {
      setPageError('Выберите дату начала поездки не раньше сегодняшнего дня.');
      return;
    }


    setPageError('');
    setBookingError('');
    setDialogOpen(true);
  }


  async function handleSubmit(contact) {
    setIsSaving(true);
    setBookingError('');


    try {
      await requestPackage({
        token: accessToken,
        packageId,
        startDate,
        travelers,
        contact
      });


      setDialogOpen(false);
      setDone(true);
    } catch (requestError) {
      setBookingError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }


  if (loadError) {
    return (
      <div className="ct-page">
        <p className="ct-alert" role="alert">
          {loadError}
        </p>


        <Link className="ct-link-arrow" to="/deals">
          ← Все акции
        </Link>
      </div>
    );
  }


  if (!data) {
    return (
      <div className="ct-page">
        <p className="ct-hint">Загружаем тур...</p>
      </div>
    );
  }


  const item = data.item;
  const stats = data.stats;
  const discount = Number(item.discountPercent) || 0;


  const perPerson = Math.round((item.price * (100 - discount)) / 100);
  const saving = item.price - perPerson;
  const total = perPerson * travelers;


  const includes = (item.includes || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);


  const programEvents = (item.programEvents || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);


  const { lead, rest } = splitDescription(item.description);


  const nights = Math.max(item.days - 1, 0);
  const endDate = startDate ? addDays(startDate, nights) : '';


  const heroStyle = item.imageUrl
    ? { '--ct-hero-image': `url("${item.imageUrl}")` }
    : undefined;


  const infoRows = [
    ['Страна', item.countryName],
    ['Длительность', `${item.days} дн. / ${nights} ноч.`],
    ['Сезон', item.season || 'Круглый год']
  ];


  if (item.carrierName) {
    infoRows.push(['Перевозчик', item.carrierName]);
  }


  if (item.hotelName) {
    infoRows.push(['Проживание', item.hotelName]);
  }


  return (
    <div className="ct-page">
      <Link className="ct-pkg-back" to="/deals">
        ← Все акции
      </Link>


      <header className="ct-pkg-hero" style={heroStyle}>
        <div className="ct-pkg-hero-inner">
          <div className="ct-pkg-badges">
            {item.season && <span className="ct-pkg-badge">{item.season}</span>}


            {discount > 0 && (
              <span className="ct-pkg-badge ct-pkg-badge-sale">
                Скидка {discount}%
              </span>
            )}
          </div>


          <h1>{item.title}</h1>


          <p className="ct-pkg-hero-sub">
            {item.countryName} · {item.days} дн.
          </p>
        </div>
      </header>


      <div className="ct-pkg-layout">
        <div className="ct-pkg-main">
          <div className="ct-pkg-tiles">
            <div className="ct-pkg-tile">
              <span>Длительность</span>


              <strong>{item.days} дн.</strong>
            </div>


            <div className="ct-pkg-tile">
              <span>Сезон</span>


              <strong>{item.season || 'Круглый год'}</strong>
            </div>


            <div className="ct-pkg-tile">
              <span>Страна</span>


              <strong>{item.countryName}</strong>
            </div>


            <div className="ct-pkg-tile">
              <span>Рейтинг</span>


              <strong>
                {stats.count > 0 ? `${stats.average} / 5` : 'Новый'}
              </strong>
            </div>
          </div>


          {item.description && (
            <Card title="О туре">
              <p className="ct-pkg-lead">{lead}</p>


              {rest.map((paragraph) => (
                <p key={paragraph} className="ct-pkg-text">
                  {paragraph}
                </p>
              ))}
            </Card>
          )}


          {includes.length > 0 && (
            <Card
              title="Что включено"
              subtitle={`${includes.length} пунктов в стоимости тура`}
            >
              <ul className="ct-pkg-includes">
                {includes.map((line) => (
                  <li key={line}>
                    <span className="ct-pkg-tick" aria-hidden="true" />


                    {line}
                  </li>
                ))}
              </ul>
            </Card>
          )}


          <Card title="Параметры тура">
            <dl className="ct-pkg-info">
              {infoRows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>


                  <dd>{value}</dd>
                </div>
              ))}


              {programEvents.length > 0 && (
                <div>
                  <dt>Мероприятия</dt>


                  <dd>
                    <ul className="ct-pkg-info-list">
                      {programEvents.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </Card>


          {data.photos.length > 1 && (
            <Card title="Фотографии">
              <Gallery photos={data.photos} alt={item.title} />
            </Card>
          )}


          <Card title="Отзывы путешественников">
            <ReviewsBlock
              type="package"
              id={packageId}
              stats={stats}
              reviews={data.reviews}
              onChanged={load}
              hideTitle
            />
          </Card>
        </div>


        <aside className="ct-pkg-booking" aria-label="Оформление заявки">
          <div className="ct-pkg-price">
            <span className="ct-pkg-price-label">Цена на человека</span>


            <div className="ct-pkg-price-top">
              <span className="ct-pkg-price-main">{formatPrice(perPerson)}</span>


              {discount > 0 && (
                <span className="ct-price-old">{formatPrice(item.price)}</span>
              )}
            </div>


            {discount > 0 && (
              <span className="ct-pkg-saving">
                Экономия {formatPrice(saving)} на человека
              </span>
            )}
          </div>


          {done ? (
            <div className="ct-pkg-done">
              <p className="ct-alert ct-alert-success" role="status">
                Заявка отправлена. Менеджер свяжется с вами для подтверждения.
              </p>


              <Link className="ct-btn" to="/profile">
                Мои заявки
              </Link>


              <button
                className="ct-link-btn"
                type="button"
                onClick={() => setDone(false)}
              >
                Оформить ещё одну
              </button>
            </div>
          ) : (
            <>
              <div className="ct-field">
                <label htmlFor="package-date">Дата начала поездки</label>


                <DatePicker
                  id="package-date"
                  min={today}
                  value={startDate}
                  onChange={setStartDate}
                  placeholder="Выберите дату"
                />


                {endDate && (
                  <span className="ct-date-line">
                    Окончание: {formatDate(endDate)}
                  </span>
                )}
              </div>


              <div className="ct-field">
                <span>Путешественников</span>


                <div className="ct-stepper">
                  <button
                    type="button"
                    onClick={() =>
                      setTravelers((count) => Math.max(1, count - 1))
                    }
                    disabled={travelers <= 1}
                    aria-label="Меньше"
                  >
                    −
                  </button>


                  <span>{travelers}</span>


                  <button
                    type="button"
                    onClick={() =>
                      setTravelers((count) => Math.min(20, count + 1))
                    }
                    disabled={travelers >= 20}
                    aria-label="Больше"
                  >
                    +
                  </button>
                </div>
              </div>


              <div className="ct-pkg-total">
                <span>Итого за {travelers} чел.</span>


                <strong>{formatPrice(total)}</strong>
              </div>


              {pageError && (
                <p className="ct-alert" role="alert">
                  {pageError}
                </p>
              )}


              <button className="ct-btn" type="button" onClick={openBooking}>
                {isAuthenticated ? 'Оставить заявку' : 'Войти и оставить заявку'}
              </button>
            </>
          )}
        </aside>
      </div>


      {dialogOpen && (
        <BookingDialog
          total={total}
          defaultName={user?.fullName}
          defaultPhone={user?.phoneNumber}
          isSaving={isSaving}
          error={bookingError}
          onClose={() => setDialogOpen(false)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}