import { randomUUID } from 'node:crypto';

import db from '../db.js';
import type { Review, ReviewStats, ReviewTarget } from '../types.js';

interface AddReviewInput {
  type: ReviewTarget;
  id: string;
  userId: string | null;
  authorName: string;
  rating: number;
  body: string;
}

const selectReviews = db.prepare<[ReviewTarget, string], Review>(`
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

const selectStats = db.prepare<
  [ReviewTarget, string],
  { count: number; average: number | null }
>(`
  SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average
  FROM reviews
  WHERE target_type = ? AND target_id = ?
`);

const selectPhotos = db.prepare<[ReviewTarget, string], { url: string }>(`
  SELECT url FROM photos
  WHERE target_type = ? AND target_id = ?
  ORDER BY sort_order
`);

const selectUserReview = db.prepare<[string, ReviewTarget, string], { 1: number }>(`
  SELECT 1 FROM reviews
  WHERE user_id = ? AND target_type = ? AND target_id = ?
`);

const insertReview = db.prepare<
  [string, ReviewTarget, string, string | null, string, number, string]
>(`
  INSERT INTO reviews (
    review_id, target_type, target_id, user_id,
    author_name, rating, body, is_demo
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, 0)
`);

const selectReviewById = db.prepare<[string], { reviewId: string }>(`
  SELECT review_id AS reviewId FROM reviews WHERE review_id = ?
`);

const deleteReviewStatement = db.prepare<[string]>(`
  DELETE FROM reviews WHERE review_id = ?
`);

export function listReviews(type: ReviewTarget, id: string): Review[] {
  return selectReviews.all(type, id);
}

export function getReviewStats(type: ReviewTarget, id: string): ReviewStats {
  const row = selectStats.get(type, id) as {
    count: number;
    average: number | null;
  };

  return { count: row.count, average: row.average ?? 0 };
}

export function listPhotos(type: ReviewTarget, id: string): string[] {
  return (selectPhotos.all(type, id) as { url: string }[]).map(
    (row) => row.url
  );
}

export function hasUserReview(
  userId: string,
  type: ReviewTarget,
  id: string
): boolean {
  return Boolean(selectUserReview.get(userId, type, id));
}

export function addReview({
  type,
  id,
  userId,
  authorName,
  rating,
  body
}: AddReviewInput): void {
  insertReview.run(randomUUID(), type, id, userId, authorName, rating, body);
}

export function getReviewById(reviewId: string): { reviewId: string } | undefined {
  return selectReviewById.get(reviewId);
}

export function removeReview(reviewId: string): void {
  deleteReviewStatement.run(reviewId);
}