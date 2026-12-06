import { randomUUID } from 'node:crypto';

import db from '../db.js';

const selectReviews = db.prepare(`
  SELECT
    review_id AS reviewId,
    author_name AS authorName,
    rating,
    body,
    is_demo AS isDemo,
    created_at AS createdAt
  FROM reviews
  WHERE target_type = ? AND target_id = ?
  ORDER BY created_at DESC
  LIMIT 50
`);

const selectStats = db.prepare(`
  SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average
  FROM reviews
  WHERE target_type = ? AND target_id = ?
`);

const selectPhotos = db.prepare(`
  SELECT url FROM photos
  WHERE target_type = ? AND target_id = ?
  ORDER BY sort_order
`);

const selectUserReview = db.prepare(`
  SELECT 1 FROM reviews
  WHERE user_id = ? AND target_type = ? AND target_id = ?
`);

const insertReview = db.prepare(`
  INSERT INTO reviews (
    review_id, target_type, target_id, user_id,
    author_name, rating, body, is_demo
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, 0)
`);

const selectReviewById = db.prepare(`
  SELECT review_id AS reviewId FROM reviews WHERE review_id = ?
`);

const deleteReviewStatement = db.prepare(`
  DELETE FROM reviews WHERE review_id = ?
`);

export function listReviews(type, id) {
  return selectReviews.all(type, id);
}

export function getReviewStats(type, id) {
  const row = selectStats.get(type, id);

  return { count: row.count, average: row.average ?? 0 };
}

export function listPhotos(type, id) {
  return selectPhotos.all(type, id).map((row) => row.url);
}

export function hasUserReview(userId, type, id) {
  return Boolean(selectUserReview.get(userId, type, id));
}

export function addReview({ type, id, userId, authorName, rating, body }) {
  insertReview.run(randomUUID(), type, id, userId, authorName, rating, body);
}

export function getReviewById(reviewId) {
  return selectReviewById.get(reviewId);
}

export function removeReview(reviewId) {
  deleteReviewStatement.run(reviewId);
}