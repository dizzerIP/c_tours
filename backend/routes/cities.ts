import { Router } from 'express';

import { BadRequestError, NotFoundError } from '../errors.js';
import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';
import {
  getCities,
  getCityById,
  getCountries,
  getAdminCities,
  getAdminCityById,
  createCity,
  saveCity
} from '../models/cities.js';

const router = Router();

const NAME_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 2000;

interface CityBody {
  nameRu?: unknown;
  description?: unknown;
  countryId?: unknown;
  latitude?: unknown;
  longitude?: unknown;
}

function normalizeText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim().replace(/\s+/g, ' ');
}

function normalizeDescription(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim();
}

function parseCoordinate(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return null;
  }

  return number;
}

function validateCityPayload(body: CityBody = {}) {
  const nameRu = normalizeText(body.nameRu);
  const description = normalizeDescription(body.description);
  const countryId = normalizeText(body.countryId);

  const latitude = parseCoordinate(body.latitude);
  const longitude = parseCoordinate(body.longitude);

  if (!nameRu) {
    throw new BadRequestError('Введите название города.');
  }

  if (nameRu.length > NAME_MAX_LENGTH) {
    throw new BadRequestError(
      `Название города не должно превышать ${NAME_MAX_LENGTH} символов.`
    );
  }

  if (description.length > DESCRIPTION_MAX_LENGTH) {
    throw new BadRequestError(
      `Описание не должно превышать ${DESCRIPTION_MAX_LENGTH} символов.`
    );
  }

  if (!countryId) {
    throw new BadRequestError('Выберите страну.');
  }

  if (latitude !== null && (latitude < -90 || latitude > 90)) {
    throw new BadRequestError('Широта должна быть от -90 до 90.');
  }

  if (longitude !== null && (longitude < -180 || longitude > 180)) {
    throw new BadRequestError('Долгота должна быть от -180 до 180.');
  }

  return {
    nameRu,
    description: description || null,
    countryId,
    latitude,
    longitude
  };
}

router.get('/admin', authCheck, requireAdmin, (_req, res) => {
  res.json({
    data: {
      cities: getAdminCities(),
      countries: getCountries()
    }
  });
});

router.post('/admin', authCheck, requireAdmin, (req, res) => {
  const data = validateCityPayload(req.body);
  const city = createCity(data);

  res.status(201).json({
    data: city
  });
});

router.patch('/admin/:id', authCheck, requireAdmin, (req, res) => {
  const cityId = req.params.id as string;

  if (!getAdminCityById(cityId)) {
    throw new NotFoundError('Город не найден.');
  }

  const data = validateCityPayload(req.body);
  const isActive = req.body?.isActive === false ? 0 : 1;

  const city = saveCity({
    cityId,
    ...data,
    isActive
  });

  res.json({
    data: city
  });
});

router.get('/', (_req, res) => {
  res.json({
    data: getCities()
  });
});

router.get('/:id', (req, res) => {
  const city = getCityById(req.params.id);

  if (!city) {
    throw new NotFoundError('Город не найден.');
  }

  res.json({
    data: city
  });
});

export default router;