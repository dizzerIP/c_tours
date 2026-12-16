import { Router } from 'express';
import type { Request } from 'express';

import { BadRequestError, NotFoundError } from '../errors.js';
import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';
import {
  createTripRequest,
  deleteTripRequest,
  getAllTripRequests,
  getTripRequestById,
  getTripRequestsByUser,
  setTripRequestStatus
} from '../models/tripRequests.js';
import { buildQuote } from '../services/tripQuote.js';
import type { TripRequest } from '../types.js';

const router = Router();

const ADMIN_STATUSES = ['new', 'confirmed', 'rejected'];

const NAME_PATTERN = /^\p{L}[\p{L}\s'’.-]*$/u;
const PHONE_PATTERN = /^\+7\d{10}$/;
const COMMENT_FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/;

function getUserId(req: Request): string {
  const source = (req.user ??
    (req as unknown as { auth?: Record<string, unknown> }).auth ??
    {}) as Record<string, unknown>;

  const id = source.userId ?? source.id ?? source.user_id ?? source.sub;

  if (!id) {
    throw new Error('Не удалось определить пользователя из токена.');
  }

  return String(id);
}

function parseContact(value: unknown) {
  const contact = (value && typeof value === 'object' ? value : {}) as {
    name?: unknown;
    phone?: unknown;
    comment?: unknown;
  };

  const name =
    typeof contact.name === 'string'
      ? contact.name.trim().replace(/\s+/g, ' ')
      : '';

  const phone =
    typeof contact.phone === 'string' ? contact.phone.trim() : '';

  const comment =
    typeof contact.comment === 'string' ? contact.comment.trim() : '';

  if (name.length < 2 || name.length > 100) {
    throw new BadRequestError('Укажите имя (от 2 до 100 символов).');
  }

  if (!NAME_PATTERN.test(name)) {
    throw new BadRequestError(
      'Имя может содержать только буквы, пробелы, дефис и апостроф.'
    );
  }

  if (!PHONE_PATTERN.test(phone)) {
    throw new BadRequestError(
      'Укажите номер телефона в формате +79991234567.'
    );
  }

  if (comment.length > 500) {
    throw new BadRequestError(
      'Комментарий не должен превышать 500 символов.'
    );
  }

  if (COMMENT_FORBIDDEN.test(comment)) {
    throw new BadRequestError('Комментарий содержит недопустимые символы.');
  }

  return { name, phone, comment };
}

function mapRequest(row: TripRequest | undefined) {
  if (!row) {
    return row;
  }

  let snapshot: unknown = null;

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
    startDate: meta.startDate as string,
    endDate: meta.endDate as string,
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

  res.status(201).json({ data: mapRequest(request) });
});

router.get('/my', authCheck, (req, res) => {
  const rows = getTripRequestsByUser(getUserId(req));

  res.json({ data: rows.map((row) => mapRequest(row)) });
});

router.patch('/my/:requestId/cancel', authCheck, (req, res) => {
  const request = getTripRequestById(req.params.requestId as string);

  if (!request || request.userId !== getUserId(req)) {
    throw new NotFoundError('Заявка не найдена.');
  }

  if (request.status !== 'new') {
    throw new BadRequestError('Отменить можно только новую заявку.');
  }

  const updated = setTripRequestStatus(request.requestId, 'cancelled');

  res.json({ data: mapRequest(updated) });
});

router.get('/admin', authCheck, requireAdmin, (_req, res) => {
  res.json({ data: getAllTripRequests().map((row) => mapRequest(row)) });
});

router.patch(
  '/admin/:requestId/status',
  authCheck,
  requireAdmin,
  (req, res) => {
    const request = getTripRequestById(req.params.requestId as string);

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

    res.json({ data: mapRequest(updated) });
  }
);

router.delete(
  '/admin/:requestId',
  authCheck,
  requireAdmin,
  (req, res) => {
    const request = getTripRequestById(req.params.requestId as string);

    if (!request) {
      throw new NotFoundError('Заявка не найдена.');
    }

    deleteTripRequest(request.requestId);

    res.json({
      data: { requestId: request.requestId, deleted: true }
    });
  }
);

export default router;