import { Router } from 'express';

import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';

import {
  BadRequestError,
  NotFoundError
} from '../errors.js';

import {
  getCountries,
  getAdminCountries,
  getCountryById,
  createCountry,
  saveCountry
} from '../models/countries.js';

const router = Router();

const NAME_MAX_LENGTH = 100;

function parseName(value) {
  const nameRu =
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';

  if (!nameRu) {
    throw new BadRequestError('Введите название страны.');
  }

  if (nameRu.length > NAME_MAX_LENGTH) {
    throw new BadRequestError(
      `Название не должно превышать ${NAME_MAX_LENGTH} символов.`
    );
  }

  return nameRu;
}

router.get('/', (_req, res) => {
  return res.json({ data: getCountries() });
});

router.get('/admin', authCheck, requireAdmin, (_req, res) => {
  return res.json({ data: getAdminCountries() });
});

router.post('/admin', authCheck, requireAdmin, (req, res) => {
  const country = createCountry({
    nameRu: parseName(req.body?.nameRu)
  });

  return res.status(201).json({ data: country });
});

router.patch(
  '/admin/:countryId',
  authCheck,
  requireAdmin,
  (req, res) => {
    const country = getCountryById(req.params.countryId);

    if (!country) {
      throw new NotFoundError('Страна не найдена.');
    }

    const updated = saveCountry({
      countryId: country.countryId,
      nameRu: parseName(req.body?.nameRu),
      isActive: req.body?.isActive === false ? 0 : 1
    });

    return res.json({ data: updated });
  }
);

export default router;