import { randomUUID } from 'node:crypto';

import db from '../db.js';
import type { RefreshTokenRow } from '../types.js';

interface SaveRefreshTokenInput {
  userId: string;
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
}

interface RevokeRefreshTokenInput {
  tokenId: string;
  now: number;
  replacedByTokenId?: string | null;
}

const insertToken = db.prepare<SaveRefreshTokenInput & { tokenId: string }>(`
  INSERT INTO refresh_tokens (
    token_id,
    user_id,
    token_hash,
    created_at,
    expires_at
  )
  VALUES (
    @tokenId,
    @userId,
    @tokenHash,
    @createdAt,
    @expiresAt
  )
`);

const selectByHash = db.prepare<[string], RefreshTokenRow>(`
  SELECT
    token_id AS tokenId,
    user_id AS userId,
    token_hash AS tokenHash,
    created_at AS createdAt,
    expires_at AS expiresAt,
    revoked_at AS revokedAt,
    replaced_by_token_id AS replacedByTokenId
  FROM refresh_tokens
  WHERE token_hash = ?
`);

const revokeToken = db.prepare<{
  tokenId: string;
  now: number;
  replacedByTokenId: string | null;
}>(`
  UPDATE refresh_tokens
  SET
    revoked_at = @now,
    replaced_by_token_id = @replacedByTokenId
  WHERE
    token_id = @tokenId
    AND revoked_at IS NULL
`);

const revokeUserTokens = db.prepare<[number, string]>(`
  UPDATE refresh_tokens
  SET revoked_at = ?
  WHERE
    user_id = ?
    AND revoked_at IS NULL
`);

export function saveRefreshToken({
  userId,
  tokenHash,
  createdAt,
  expiresAt
}: SaveRefreshTokenInput): string {
  const tokenId = randomUUID();

  insertToken.run({
    tokenId,
    userId,
    tokenHash,
    createdAt,
    expiresAt
  });

  return tokenId;
}

export function getRefreshTokenByHash(
  tokenHash: string
): RefreshTokenRow | undefined {
  return selectByHash.get(tokenHash);
}

export function revokeRefreshToken({
  tokenId,
  now,
  replacedByTokenId = null
}: RevokeRefreshTokenInput): number {
  return revokeToken.run({
    tokenId,
    now,
    replacedByTokenId
  }).changes;
}

export function revokeAllUserTokens(userId: string, now: number): number {
  return revokeUserTokens.run(now, userId).changes;
}