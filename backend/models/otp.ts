import { randomUUID } from 'node:crypto';

import db from '../db.js';
import type { OtpRow } from '../types.js';

interface SaveOtpInput {
  phoneNumber: string;
  codeHash: string;
  createdAt: number;
  expiresAt: number;
}

const insertOtp = db.prepare<SaveOtpInput & { otpId: string }>(`
  INSERT INTO phone_otp (
    otp_id,
    phone_number,
    code_hash,
    created_at,
    expires_at
  )
  VALUES (
    @otpId,
    @phoneNumber,
    @codeHash,
    @createdAt,
    @expiresAt
  )
`);

const selectLatestOtp = db.prepare<[string], OtpRow>(`
  SELECT
    otp_id AS otpId,
    phone_number AS phoneNumber,
    code_hash AS codeHash,
    attempts,
    created_at AS createdAt,
    expires_at AS expiresAt,
    consumed_at AS consumedAt
  FROM phone_otp
  WHERE phone_number = ?
  ORDER BY created_at DESC, rowid DESC
  LIMIT 1
`);

const selectRecentCount = db.prepare<[string, number], { total: number }>(`
  SELECT COUNT(*) AS total
  FROM phone_otp
  WHERE
    phone_number = ?
    AND created_at >= ?
`);

const consumeOutstanding = db.prepare<[number, string]>(`
  UPDATE phone_otp
  SET consumed_at = ?
  WHERE
    phone_number = ?
    AND consumed_at IS NULL
`);

const incrementAttempts = db.prepare<[string]>(`
  UPDATE phone_otp
  SET attempts = attempts + 1
  WHERE
    otp_id = ?
    AND consumed_at IS NULL
    AND attempts < 5
`);

const consumeOtp = db.prepare<[number, string]>(`
  UPDATE phone_otp
  SET consumed_at = ?
  WHERE
    otp_id = ?
    AND consumed_at IS NULL
`);

export function saveOtp({
  phoneNumber,
  codeHash,
  createdAt,
  expiresAt
}: SaveOtpInput): string {
  const otpId = randomUUID();

  insertOtp.run({
    otpId,
    phoneNumber,
    codeHash,
    createdAt,
    expiresAt
  });

  return otpId;
}

export function getLatestOtp(phoneNumber: string): OtpRow | undefined {
  return selectLatestOtp.get(phoneNumber);
}

export function countRecentOtp(phoneNumber: string, since: number): number {
  return (selectRecentCount.get(phoneNumber, since) as { total: number }).total;
}

export function invalidateOutstandingOtp(phoneNumber: string, now: number): number {
  return consumeOutstanding.run(now, phoneNumber).changes;
}

export function increaseOtpAttempts(otpId: string): number {
  return incrementAttempts.run(otpId).changes;
}

export function markOtpConsumed(otpId: string, now: number): number {
  return consumeOtp.run(now, otpId).changes;
}