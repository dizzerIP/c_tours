import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { BadRequestError, NotFoundError } from '../errors.js';
import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';
import {
  addReview,
  getReviewById,
  getReviewStats,
  hasUserReview,
  listPhotos,
  listReviews,
  removeReview
} from '../models/reviews.js';
import { createTripRequest } from '../models/tripRequests.js';
import { ENTITIES, getRow } from '../services/adminTravel.js';
import { isValidDate } from '../services/tripDates.js';
import type { ReviewTarget, User } from '../types.js';

const router = Router();

const TYPE_TO_ENTITY = {
  package: 'packages',
  hotel: 'hotels',
  carrier: 'carriers',
  event: 'events'
} as const;

type TargetType = keyof typeof TYPE_TO_ENTITY;

interface PackageRow {
  id: string;
  title: string;
  countryId: string;
  countryName: string;
  days: number;
  price: number;
  discountPercent: number;
  season: string | null;
  transport: string | null;
}

const NAME_PATTERN = /^\p{L}[\p{L}\s'’.-]*$/u;
const PHONE_PATTERN = /^\+7\d{10}$/;
const TEXT_FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/;

const reviewLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Слишком много запросов. Повторите позднее.'
    }
  }
});

function loadTarget(type: unknown, id: unknown) {
  if (
    typeof type !== 'string' ||
    !Object.prototype.hasOwnProperty.call(TYPE_TO_ENTITY, type)
  ) {
    throw new NotFoundError('Раздел не найден.');
  }

  if (typeof id !== 'string' || !id) {
    throw new NotFoundError('Не найдено.');
  }

  const item = getRow(ENTITIES[TYPE_TO_ENTITY[type as TargetType]], id);

  if (!item || !item.isActive) {
    throw new NotFoundError('Не найдено.');
  }

  return item;
}

function firstName(fullName: unknown): string {
  if (typeof fullName === 'string' && fullName.trim()) {
    return (fullName.trim().split(/\s+/)[0] ?? '').slice(0, 40);
  }

  return 'Гость';
}

function addDays(dateText: string, days: number): string {
  const date = new Date(`${dateText}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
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

  if (name.length < 2 || name.length > 100 || !NAME_PATTERN.test(name)) {
    throw new BadRequestError(
      'Укажите имя: только буквы, пробелы, дефис и апостроф.'
    );
  }

  if (!PHONE_PATTERN.test(phone)) {
    throw new BadRequestError(
      'Укажите номер телефона в формате +79991234567.'
    );
  }

  if (comment.length > 500 || TEXT_FORBIDDEN.test(comment)) {
    throw new BadRequestError('Проверьте комментарий (до 500 символов).');
  }

  return { name, phone, comment };
}

/* ---------- Подробности ---------- */

router.get('/details/:type/:id', (req, res) => {
  const { type, id } = req.params;

  const item = loadTarget(type, id);

  const target = type as ReviewTarget;
  const photos = [item.imageUrl, ...listPhotos(target, id)].filter(Boolean);

  res.json({
    data: {
      type,
      item,
      photos,
      stats: getReviewStats(target, id),
      reviews: listReviews(target, id)
    }
  });
});

/* ---------- Отзывы ---------- */

router.post('/reviews', authCheck, reviewLimiter, (req, res) => {
  const user = req.user as User;
  const type = req.body?.type as ReviewTarget;
  const id = typeof req.body?.id === 'string' ? req.body.id : '';

  loadTarget(type, id);

  const rating = Number(req.body?.rating);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new BadRequestError('Оценка должна быть от 1 до 5.');
  }

  const text =
    typeof req.body?.text === 'string' ? req.body.text.trim() : '';

  if (text.length < 10 || text.length > 1000) {
    throw new BadRequestError(
      'Отзыв должен содержать от 10 до 1000 символов.'
    );
  }

  if (TEXT_FORBIDDEN.test(text)) {
    throw new BadRequestError('Отзыв содержит недопустимые символы.');
  }

  const userId = String(user.userId);

  if (hasUserReview(userId, type, id)) {
    throw new BadRequestError('Вы уже оставили отзыв на этот вариант.');
  }

  addReview({
    type,
    id,
    userId,
    authorName: firstName(user.fullName),
    rating,
    body: text
  });

  res.status(201).json({
    data: {
      stats: getReviewStats(type, id),
      reviews: listReviews(type, id)
    }
  });
});

router.delete('/reviews/:reviewId', authCheck, requireAdmin, (req, res) => {
  const review = getReviewById(req.params.reviewId as string);

  if (!review) {
    throw new NotFoundError('Отзыв не найден.');
  }

  removeReview(review.reviewId);

  res.json({ data: { reviewId: review.reviewId, deleted: true } });
});

/* ---------- Заявка на готовый тур ---------- */

router.post('/packages/:packageId/request', authCheck, (req, res) => {
  const user = req.user as User;

  const pkg = loadTarget(
    'package',
    req.params.packageId
  ) as unknown as PackageRow;

  const startDate = req.body?.startDate;

  if (typeof startDate !== 'string' || !isValidDate(startDate)) {
    throw new BadRequestError('Выберите дату начала поездки.');
  }

  const today = new Date().toLocaleDateString('sv-SE');

  if (startDate < today) {
    throw new BadRequestError('Дата поездки не может быть в прошлом.');
  }

  const travelers = Number(req.body?.travelers);

  if (!Number.isInteger(travelers) || travelers < 1 || travelers > 20) {
    throw new BadRequestError('Количество путешественников: от 1 до 20.');
  }

  const contact = parseContact(req.body?.contact);

  const perPerson = Math.round(
    (pkg.price * (100 - pkg.discountPercent)) / 100
  );

  const total = perPerson * travelers;

  const request = createTripRequest({
    userId: String(user.userId),
    countryId: String(pkg.countryId),
    tier: 'standard',
    travelers,
    startDate,
    endDate: addDays(startDate, Math.max(pkg.days - 1, 0)),
    total,
    perPerson,
    snapshot: JSON.stringify({
      countryName: pkg.countryName,
      nights: Math.max(pkg.days - 1, 0),
      season: pkg.season,
      package: {
        packageId: pkg.id,
        title: pkg.title,
        discountPercent: pkg.discountPercent
      },
      current: {
        tier: 'standard',
        label: `Готовый тур «${pkg.title}»`,
        carrier: { name: pkg.transport || 'Транспорт по программе' },
        stays: [],
        events: [],
        totals: { total, perPerson }
      }
    }),
    contactName: contact.name,
    contactPhone: contact.phone,
    comment: contact.comment
  });

  res.status(201).json({
    data: { requestId: request!.requestId, total }
  });
});

export default router;