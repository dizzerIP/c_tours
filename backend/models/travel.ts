import db from '../db.js';
import type {
  ActiveCity,
  Carrier,
  Hotel,
  TravelEvent,
  TravelPackage
} from '../types.js';

const selectEvents = db.prepare<[], TravelEvent>(`
  SELECT
    e.event_id AS eventId,
    e.title,
    e.description,
    e.category,
    e.image_url AS imageUrl,
    e.starts_at AS startsAt,
    e.ends_at AS endsAt,
    e.is_permanent AS isPermanent,
    e.price,
    c.city_id AS cityId,
    c.name_ru AS cityName,
    co.country_id AS countryId,
    co.name_ru AS countryName
  FROM events AS e
  JOIN cities AS c ON c.city_id = e.city_id
  JOIN countries AS co ON co.country_id = c.country_id
  WHERE
    e.is_active = 1
    AND c.is_active = 1
    AND co.is_active = 1
    AND e.ends_at >= date('now', 'localtime')
  ORDER BY e.is_permanent, e.starts_at, e.title
`);

const selectCities = db.prepare<[], ActiveCity>(`
  SELECT
    c.city_id AS cityId,
    c.name_ru AS nameRu,
    co.country_id AS countryId,
    co.name_ru AS countryName
  FROM cities AS c
  JOIN countries AS co ON co.country_id = c.country_id
  WHERE c.is_active = 1 AND co.is_active = 1
  ORDER BY co.name_ru, c.name_ru
`);

const selectHotels = db.prepare<[], Hotel>(`
  SELECT
    hotel_id AS hotelId,
    city_id AS cityId,
    name,
    stars,
    price_per_night AS pricePerNight,
    image_url AS imageUrl
  FROM hotels
  WHERE is_active = 1
  ORDER BY stars, price_per_night
`);

const selectCarriers = db.prepare<[], Carrier>(`
  SELECT
    carrier_id AS carrierId,
    country_id AS countryId,
    name,
    kind,
    tier,
    price,
    description
  FROM carriers
  WHERE is_active = 1
  ORDER BY price
`);

const selectPackages = db.prepare<[], TravelPackage>(`
  SELECT
    p.package_id AS packageId,
    p.title,
    p.description,
    p.days,
    p.price,
    p.discount_percent AS discountPercent,
    p.season,
    p.includes,
    p.transport,
    p.image_url AS imageUrl,
    co.country_id AS countryId,
    co.name_ru AS countryName
  FROM packages AS p
  JOIN countries AS co ON co.country_id = p.country_id
  WHERE p.is_active = 1 AND co.is_active = 1
  ORDER BY p.discount_percent DESC, p.title
`);

export const getEvents = (): TravelEvent[] => selectEvents.all();
export const getActiveCities = (): ActiveCity[] => selectCities.all();
export const getHotels = (): Hotel[] => selectHotels.all();
export const getCarriers = (): Carrier[] => selectCarriers.all();
export const getPackages = (): TravelPackage[] => selectPackages.all();