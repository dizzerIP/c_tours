import { Router } from 'express';

import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';

import {
  BadRequestError,
  NotFoundError
} from '../errors.js';

import { buildQuote } from '../services/tripQuote.js';

import {
  createTripRequest,
  getAllTripRequests,
  getTripRequestById,
  getTripRequestsByUser,
  setTripRequestStatus
} from '../models/tripRequests.js';

const router = Router();

const ADMIN_STATUSES = ['new', 'confirmed', 'rejected'];

function getUserId(req) {
  const source = req.user ?? req.auth ?? {};
  const id = source.userId ?? source.id ?? source.user_id ?? source.sub;

  if (!id) {
    throw new Error('Не удалось определить пользователя из токена.');
  }

  return String(id);
}

function parseContact(value) {
  const contact = value && typeof value === 'object' ? value : {};

  const name =
    typeof contact.name === 'string'
      ? contact.name.trim().replace(/\s+/g, ' ')
      : '';

  const phone =
    typeof contact.phone === 'string' ? contact.phone.trim() : '';

  const comment =
    typeof contact.comment === 'string'
      ? contact.comment.trim().slice(0, 500)
      : '';

  if (name.length < 2 || name.length > 100) {
    throw new BadRequestError('Укажите имя (от 2 до 100 символов).');
  }

  if (!/^\+?[0-9\s\-()]{10,20}$/.test(phone)) {
    throw new BadRequestError('Укажите корректный номер телефона.');
  }

  return { name, phone, comment };
}

function mapRequest(row) {
  if (!row) {
    return row;
  }

  let snapshot = null;

  try {
    snapshot = JSON.parse(row.snapshot);
  } catch {
    snapshot = null;
  }

  return { ...row, snapshot };
}

router.post('/', authCheck, (req, res) => {
  const userId = getUserId(req);
  const contact = parseContact(req.body?.contact);

  if (!req.body?.startDate) {
    throw new BadRequestError('Выберите дату начала поездки.');
  }

  const { current, meta } = buildQuote(req.body);

  const request = createTripRequest({
    userId,
    countryId: String(req.body.countryId),
    tier: current.tier,
    travelers: Number(req.body.travelers),
    startDate: meta.startDate,
    endDate: meta.endDate,
    total: current.totals.total,
    perPerson: current.totals.perPerson,
    snapshot: JSON.stringify({
      countryName: meta.countryName,
      nights: meta.nights,
      season: meta.season,
      current
    }),
    contactName: contact.name,
    contactPhone: contact.phone,
    comment: contact.comment
  });

  return res.status(201).json({ data: mapRequest(request) });
});

router.get('/my', authCheck, (req, res) => {
  const rows = getTripRequestsByUser(getUserId(req));

  return res.json({ data: rows.map(mapRequest) });
});

router.patch('/my/:requestId/cancel', authCheck, (req, res) => {
  const request = getTripRequestById(req.params.requestId);

  if (!request || request.userId !== getUserId(req)) {
    throw new NotFoundError('Заявка не найдена.');
  }

  if (request.status !== 'new') {
    throw new BadRequestError('Отменить можно только новую заявку.');
  }

  const updated = setTripRequestStatus(request.requestId, 'cancelled');

  return res.json({ data: mapRequest(updated) });
});

router.get('/admin', authCheck, requireAdmin, (_req, res) => {
  return res.json({ data: getAllTripRequests().map(mapRequest) });
});

router.patch(
  '/admin/:requestId/status',
  authCheck,
  requireAdmin,
  (req, res) => {
    const request = getTripRequestById(req.params.requestId);

    if (!request) {
      throw new NotFoundError('Заявка не найдена.');
    }

    if (request.status === 'cancelled') {
      throw new BadRequestError('Заявка отменена пользователем.');
    }

    const status = req.body?.status;

    if (!ADMIN_STATUSES.includes(status)) {
      throw new BadRequestError('Недопустимый статус.');
    }

    const updated = setTripRequestStatus(request.requestId, status);

    return res.json({ data: mapRequest(updated) });
  }
);

export default router;