import { randomUUID } from 'node:crypto';

import db from '../db.js';
import type { User } from '../types.js';

const selectById = db.prepare<[string], User>(`
  SELECT
    user_id AS userId,
    phone_number AS phoneNumber,
    full_name AS fullName,
    email,
    role,
    status,
    created_at AS createdAt,
    updated_at AS updatedAt
  FROM users
  WHERE user_id = ?
`);

const selectByPhone = db.prepare<[string], User>(`
  SELECT
    user_id AS userId,
    phone_number AS phoneNumber,
    full_name AS fullName,
    email,
    role,
    status,
    created_at AS createdAt,
    updated_at AS updatedAt
  FROM users
  WHERE phone_number = ?
`);

const insertUser = db.prepare<[string, string]>(`
  INSERT INTO users (
    user_id,
    phone_number
  )
  VALUES (?, ?)
  ON CONFLICT(phone_number) DO NOTHING
`);

const updateUserProfile = db.prepare<{
  userId: string;
  fullName: string | null;
  email: string | null;
  updatedAt: number;
}>(`
  UPDATE users
  SET
    full_name = @fullName,
    email = @email,
    updated_at = @updatedAt
  WHERE user_id = @userId
`);

export function getUserById(userId: string): User | undefined {
  return selectById.get(userId);
}

export function getUserByPhone(phoneNumber: string): User | undefined {
  return selectByPhone.get(phoneNumber);
}

export function createUserIfMissing(phoneNumber: string): User | undefined {
  insertUser.run(randomUUID(), phoneNumber);

  return getUserByPhone(phoneNumber);
}

export function saveUserProfile({
  userId,
  fullName,
  email
}: {
  userId: string;
  fullName: string | null;
  email: string | null;
}): User | undefined {
  updateUserProfile.run({
    userId,
    fullName,
    email,
    updatedAt: Date.now()
  });

  return getUserById(userId);
}