import { Router } from 'express';

import {
  getEvents,
  getActiveCities,
  getHotels,
  getCarriers,
  getPackages
} from '../models/travel.js';

import { buildQuote } from '../services/tripQuote.js';

const router = Router();

router.get('/events', (_req, res) => {
  return res.json({ data: getEvents() });
});

router.get('/packages', (_req, res) => {
  const packages = getPackages().map((item) => ({
    ...item,
    includes: item.includes
      ? item.includes.split('\n').filter(Boolean)
      : [],
    discountedPrice:
      Math.round(item.price * (100 - item.discountPercent)) / 100
  }));

  return res.json({ data: packages });
});

router.get('/destinations', (_req, res) => {
  const events = getEvents();
  const hotels = getHotels();
  const carriers = getCarriers();
  const countries = new Map();

  getActiveCities().forEach((city) => {
    const hasHotels = hotels.some((hotel) => hotel.cityId === city.cityId);
    const hasCarriers = carriers.some(
      (carrier) => carrier.countryId === city.countryId
    );

    if (!hasHotels || !hasCarriers) {
      return;
    }

    if (!countries.has(city.countryId)) {
      countries.set(city.countryId, {
        countryId: city.countryId,
        nameRu: city.countryName,
        cities: []
      });
    }

    countries.get(city.countryId).cities.push({
      cityId: city.cityId,
      nameRu: city.nameRu,
      events: events.filter((event) => event.cityId === city.cityId)
    });
  });

  return res.json({ data: Array.from(countries.values()) });
});

router.post('/quote', (req, res) => {
  return res.json({ data: buildQuote(req.body) });
});

export default router;