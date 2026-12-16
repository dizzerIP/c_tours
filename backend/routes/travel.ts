import { Router } from 'express';

import {
  getEvents,
  getActiveCities,
  getHotels,
  getCarriers,
  getPackages
} from '../models/travel.js';
import { buildQuote } from '../services/tripQuote.js';
import type { TravelEvent } from '../types.js';

const router = Router();

interface DestinationCountry {
  countryId: string;
  nameRu: string;
  cities: Array<{
    cityId: string;
    nameRu: string;
    events: TravelEvent[];
  }>;
}

router.get('/events', (_req, res) => {
  res.json({ data: getEvents() });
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

  res.json({ data: packages });
});

router.get('/destinations', (_req, res) => {
  const events = getEvents();
  const hotels = getHotels();
  const carriers = getCarriers();
  const countries = new Map<string, DestinationCountry>();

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

    countries.get(city.countryId)!.cities.push({
      cityId: city.cityId,
      nameRu: city.nameRu,
      events: events.filter((event) => event.cityId === city.cityId)
    });
  });

  res.json({ data: Array.from(countries.values()) });
});

router.post('/quote', (req, res) => {
  res.json({ data: buildQuote(req.body) });
});

export default router;