import { BadRequestError } from '../errors.js';

import {
  getEvents,
  getActiveCities,
  getHotels,
  getCarriers
} from '../models/travel.js';

const TIERS = [
  { id: 'budget', label: 'Бюджетный' },
  { id: 'standard', label: 'Комфорт' },
  { id: 'premium', label: 'Премиум' }
];

const tierIndex = (id) => TIERS.findIndex((tier) => tier.id === id);

function tierOfStars(stars) {
  if (stars <= 3) return 'budget';
  if (stars === 4) return 'standard';
  return 'premium';
}

function pick(items, tier, getTier, getPrice) {
  const target = tierIndex(tier);

  return (
    [...items].sort(
      (a, b) =>
        Math.abs(tierIndex(getTier(a)) - target) -
          Math.abs(tierIndex(getTier(b)) - target) ||
        getPrice(a) - getPrice(b)
    )[0] ?? null
  );
}

export function buildQuote(body = {}) {
  const countryId = String(body.countryId || '');
  const travelers = Number(body.travelers);

  if (!Number.isInteger(travelers) || travelers < 1 || travelers > 10) {
    throw new BadRequestError('Количество путешественников — от 1 до 10.');
  }

  const tier = tierIndex(body.tier) >= 0 ? body.tier : 'standard';

  const cities = getActiveCities().filter(
    (city) => city.countryId === countryId
  );

  if (cities.length === 0) {
    throw new BadRequestError('Выберите страну.');
  }

  const items = Array.isArray(body.items) ? body.items : [];

  if (items.length === 0 || items.length > 10) {
    throw new BadRequestError('Выберите от 1 до 10 городов.');
  }

  const seen = new Set();

  const stays = items.map((item) => {
    const city = cities.find((entry) => entry.cityId === item?.cityId);
    const nights = Number(item?.nights);

    if (!city || seen.has(city.cityId)) {
      throw new BadRequestError('Некорректный список городов.');
    }

    if (!Number.isInteger(nights) || nights < 1 || nights > 30) {
      throw new BadRequestError('Число ночей — от 1 до 30.');
    }

    seen.add(city.cityId);

    return { city, nights };
  });

  const countryEvents = getEvents().filter(
    (event) => event.countryId === countryId
  );

  const eventIds = Array.isArray(body.eventIds) ? body.eventIds : [];

  const chosenEvents = eventIds
    .map((id) => countryEvents.find((event) => event.eventId === id))
    .filter(
      (event) =>
        event && stays.some((stay) => stay.city.cityId === event.cityId)
    );

  const carriers = getCarriers().filter(
    (carrier) => carrier.countryId === countryId
  );

  if (carriers.length === 0) {
    throw new BadRequestError('Для этой страны пока нет перевозчиков.');
  }

  const allHotels = getHotels();
  const hotelsByCity = {};

  stays.forEach(({ city }) => {
    hotelsByCity[city.cityId] = allHotels.filter(
      (hotel) => hotel.cityId === city.cityId
    );

    if (hotelsByCity[city.cityId].length === 0) {
      throw new BadRequestError(`В городе ${city.nameRu} пока нет отелей.`);
    }
  });

  const rooms = Math.ceil(travelers / 2);

  function buildVariant(tierId, overrides) {
    const carrier =
      carriers.find((entry) => entry.carrierId === overrides.carrierId) ??
      pick(carriers, tierId, (c) => c.tier, (c) => c.price);

    const stayLines = stays.map(({ city, nights }) => {
      const list = hotelsByCity[city.cityId];

      const hotel =
        list.find((entry) => entry.hotelId === overrides.hotels[city.cityId]) ??
        pick(list, tierId, (h) => tierOfStars(h.stars), (h) => h.pricePerNight);

      return {
        cityId: city.cityId,
        cityName: city.nameRu,
        nights,
        hotel,
        cost: hotel.pricePerNight * nights * rooms
      };
    });

    const eventLines = chosenEvents.map((event) => ({
      eventId: event.eventId,
      title: event.title,
      cityName: event.cityName,
      cost: event.price * travelers
    }));

    const transport = carrier.price * travelers;
    const hotelsTotal = stayLines.reduce((sum, line) => sum + line.cost, 0);
    const eventsTotal = eventLines.reduce((sum, line) => sum + line.cost, 0);
    const total = transport + hotelsTotal + eventsTotal;

    return {
      tier: tierId,
      label: TIERS[tierIndex(tierId)].label,
      carrier: { ...carrier, cost: transport },
      stays: stayLines,
      events: eventLines,
      totals: {
        transport,
        hotels: hotelsTotal,
        events: eventsTotal,
        total,
        perPerson: Math.round(total / travelers)
      }
    };
  }

  const rawOverrides = body.overrides ?? {};

  const overrides = {
    carrierId:
      typeof rawOverrides.carrierId === 'string' ? rawOverrides.carrierId : '',
    hotels:
      rawOverrides.hotels && typeof rawOverrides.hotels === 'object'
        ? rawOverrides.hotels
        : {}
  };

  return {
    variants: TIERS.map((entry) =>
      buildVariant(entry.id, { carrierId: '', hotels: {} })
    ),
    current: buildVariant(tier, overrides),
    options: { carriers, hotelsByCity }
  };
}