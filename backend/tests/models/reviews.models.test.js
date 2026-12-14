import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import db from '../../db.js';
import {
  addReview,
  getReviewById,
  getReviewStats,
  hasUserReview,
  listPhotos,
  listReviews,
  removeReview
} from '../../models/reviews.js';
import { createUserIfMissing } from '../../models/users.js';

let user;
let other;

function insertReview(id, extra = {}) {
  const r = {
    type: 'hotel',
    target: 'h1',
    userId: null,
    author: 'Автор',
    rating: 5,
    body: 'Текст отзыва',
    demo: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...extra
  };

  db.prepare(
    `INSERT INTO reviews (review_id, target_type, target_id, user_id, author_name,
       rating, body, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, r.type, r.target, r.userId, r.author, r.rating, r.body, r.demo, r.createdAt);
}

const errorOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return null;
};

const review = (extra = {}) => ({
  type: 'hotel',
  id: 'h1',
  userId: user.userId,
  authorName: 'Иван',
  rating: 4,
  body: 'Хороший отель',
  ...extra
});

beforeAll(() => {
  user = createUserIfMissing('+79990000101');
  other = createUserIfMissing('+79990000102');
});

beforeEach(() => {
  db.exec('DELETE FROM reviews');
  db.exec('DELETE FROM photos');
});

describe('listReviews', () => {
  it('без отзывов возвращает пустой список', () => {
    expect(listReviews('hotel', 'h1')).toEqual([]);
  });

  it('возвращает поля отзыва', () => {
    insertReview('r1', { demo: 1 });

    expect(listReviews('hotel', 'h1')).toEqual([
      {
        reviewId: 'r1',
        authorName: 'Автор',
        rating: 5,
        body: 'Текст отзыва',
        isDemo: 1,
        createdAt: '2026-12-01T10:00:00.000Z'
      }
    ]);
  });

  it('сортирует от новых к старым', () => {
    insertReview('r1', { createdAt: '2026-12-01T10:00:00.000Z' });
    insertReview('r3', { createdAt: '2026-12-03T10:00:00.000Z' });
    insertReview('r2', { createdAt: '2026-12-02T10:00:00.000Z' });

    expect(listReviews('hotel', 'h1').map((item) => item.reviewId)).toEqual(['r3', 'r2', 'r1']);
  });

  it('фильтрует по типу и идентификатору', () => {
    insertReview('r1');
    insertReview('r2', { target: 'h2' });
    insertReview('r3', { type: 'event' });

    expect(listReviews('hotel', 'h1').map((item) => item.reviewId)).toEqual(['r1']);
  });

  it('возвращает не больше 50 самых новых отзывов', () => {
    for (let i = 0; i < 55; i += 1) {
      insertReview(`r${i}`, {
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()
      });
    }

    const list = listReviews('hotel', 'h1');

    expect(list).toHaveLength(50);
    expect(list[0].reviewId).toBe('r54');
    expect(list[49].reviewId).toBe('r5');
  });
});

describe('getReviewStats', () => {
  it('без отзывов: 0 и 0', () => {
    expect(getReviewStats('hotel', 'h1')).toEqual({ count: 0, average: 0 });
  });

  it.each([
    [[5], 1, 5],
    [[3], 1, 3],
    [[5, 4], 2, 4.5],
    [[5, 4, 4], 3, 4.3],
    [[5, 5, 4], 3, 4.7],
    [[1, 1, 2], 3, 1.3]
  ])('оценки %j: количество %i, среднее %f', (ratings, count, average) => {
    ratings.forEach((rating, index) => insertReview(`r${index}`, { rating }));

    expect(getReviewStats('hotel', 'h1')).toEqual({ count, average });
  });

  it('считает только выбранный объект', () => {
    insertReview('r1', { rating: 5 });
    insertReview('r2', { rating: 1, target: 'h2' });

    expect(getReviewStats('hotel', 'h1')).toEqual({ count: 1, average: 5 });
  });
});

describe('listPhotos', () => {
  const addPhoto = (id, url, order, target = 'h1', type = 'hotel') =>
    db
      .prepare(
        'INSERT INTO photos (photo_id, target_type, target_id, url, sort_order) VALUES (?, ?, ?, ?, ?)'
      )
      .run(id, type, target, url, order);

  it('без фото возвращает пустой список', () => {
    expect(listPhotos('hotel', 'h1')).toEqual([]);
  });

  it('возвращает адреса в порядке sort_order', () => {
    addPhoto('p3', 'c.jpg', 2);
    addPhoto('p1', 'a.jpg', 0);
    addPhoto('p2', 'b.jpg', 1);

    expect(listPhotos('hotel', 'h1')).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });

  it('не смешивает разные объекты', () => {
    addPhoto('p1', 'a.jpg', 0);
    addPhoto('p2', 'b.jpg', 0, 'h2');
    addPhoto('p3', 'c.jpg', 0, 'h1', 'event');

    expect(listPhotos('hotel', 'h1')).toEqual(['a.jpg']);
  });

  it('схема отклоняет неизвестный тип', () => {
    expect(() => addPhoto('p1', 'a.jpg', 0, 'h1', 'country')).toThrow(/CHECK constraint/);
  });
});

describe('addReview и hasUserReview', () => {
  it('сохраняет отзыв и возвращает undefined', () => {
    expect(addReview(review())).toBeUndefined();

    const [saved] = listReviews('hotel', 'h1');

    expect(saved).toMatchObject({
      authorName: 'Иван',
      rating: 4,
      body: 'Хороший отель',
      isDemo: 0
    });
    expect(saved.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('hasUserReview: нет до добавления, есть после', () => {
    expect(hasUserReview(user.userId, 'hotel', 'h1')).toBe(false);

    addReview(review());

    expect(hasUserReview(user.userId, 'hotel', 'h1')).toBe(true);
  });

  it('hasUserReview не путает пользователей, типы и объекты', () => {
    addReview(review());

    expect(hasUserReview(other.userId, 'hotel', 'h1')).toBe(false);
    expect(hasUserReview(user.userId, 'event', 'h1')).toBe(false);
    expect(hasUserReview(user.userId, 'hotel', 'h2')).toBe(false);
  });

  it('второй отзыв того же пользователя на тот же объект запрещён индексом', () => {
    addReview(review());

    expect(errorOf(() => addReview(review())).code).toBe('SQLITE_CONSTRAINT_UNIQUE');
  });

  it('тот же пользователь может оценить другой объект', () => {
    addReview(review());

    expect(() => addReview(review({ id: 'h2' }))).not.toThrow();
  });

  it('разные пользователи могут оценить один объект', () => {
    addReview(review());

    expect(() => addReview(review({ userId: other.userId }))).not.toThrow();
  });

  it('демо-отзывы без пользователя не конфликтуют между собой', () => {
    insertReview('d1');
    insertReview('d2');

    expect(listReviews('hotel', 'h1')).toHaveLength(2);
  });

  it.each([
    ['тип', { type: 'country' }],
    ['оценка 0', { rating: 0 }],
    ['оценка 6', { rating: 6 }]
  ])('схема отклоняет некорректное значение (%s)', (_name, extra) => {
    expect(errorOf(() => addReview(review(extra))).code).toBe('SQLITE_CONSTRAINT_CHECK');
  });

  it('текст обязателен', () => {
    expect(errorOf(() => addReview(review({ body: null }))).code).toBe(
      'SQLITE_CONSTRAINT_NOTNULL'
    );
  });
});

describe('getReviewById и removeReview', () => {
  const idOf = (userId) =>
    db.prepare('SELECT review_id AS id FROM reviews WHERE user_id = ?').get(userId).id;

  it('находит существующий отзыв', () => {
    addReview(review());

    const id = idOf(user.userId);

    expect(getReviewById(id)).toEqual({ reviewId: id });
  });

  it('для неизвестного идентификатора возвращает undefined', () => {
    expect(getReviewById('nope')).toBeUndefined();
  });

  it('удаляет отзыв и обновляет статистику', () => {
    addReview(review());
    addReview(review({ userId: other.userId, rating: 2 }));

    removeReview(idOf(user.userId));

    expect(getReviewStats('hotel', 'h1')).toEqual({ count: 1, average: 2 });
    expect(hasUserReview(user.userId, 'hotel', 'h1')).toBe(false);
  });

  it('удаление неизвестного отзыва не вызывает ошибку', () => {
    expect(() => removeReview('nope')).not.toThrow();
  });

  it('после удаления пользователь может оставить отзыв заново', () => {
    addReview(review());
    removeReview(idOf(user.userId));

    expect(() => addReview(review())).not.toThrow();
  });
});