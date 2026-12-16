import { randomUUID } from 'node:crypto';

import db from '../db.js';
import type { NewTripRequest, TripRequest } from '../types.js';

const columns = `
  request_id AS requestId,
  user_id AS userId,
  country_id AS countryId,
  tier,
  travelers,
  start_date AS startDate,
  end_date AS endDate,
  total,
  per_person AS perPerson,
  snapshot,
  contact_name AS contactName,
  contact_phone AS contactPhone,
  comment,
  status,
  created_at AS createdAt
`;

const selectById = db.prepare<[string], TripRequest>(`
  SELECT ${columns} FROM trip_requests WHERE request_id = ?
`);

const selectByUser = db.prepare<[string], TripRequest>(`
  SELECT ${columns} FROM trip_requests
  WHERE user_id = ?
  ORDER BY created_at DESC
`);

const selectAll = db.prepare<[], TripRequest>(`
  SELECT ${columns} FROM trip_requests
  ORDER BY created_at DESC
`);

const insertRequest = db.prepare<NewTripRequest & { requestId: string; createdAt: number }>(`
  INSERT INTO trip_requests (
    request_id, user_id, country_id, tier, travelers,
    start_date, end_date, total, per_person, snapshot,
    contact_name, contact_phone, comment, status, created_at
  )
  VALUES (
    @requestId, @userId, @countryId, @tier, @travelers,
    @startDate, @endDate, @total, @perPerson, @snapshot,
    @contactName, @contactPhone, @comment, 'new', @createdAt
  )
`);

const updateStatus = db.prepare<[string, string]>(`
  UPDATE trip_requests SET status = ? WHERE request_id = ?
`);

const deleteRequestStatement = db.prepare<[string]>(`
  DELETE FROM trip_requests WHERE request_id = ?
`);

export function getTripRequestById(requestId: string): TripRequest | undefined {
  return selectById.get(requestId);
}

export function getTripRequestsByUser(userId: string): TripRequest[] {
  return selectByUser.all(userId);
}

export function getAllTripRequests(): TripRequest[] {
  return selectAll.all();
}

export function createTripRequest(data: NewTripRequest): TripRequest | undefined {
  const requestId = randomUUID();

  insertRequest.run({
    requestId,
    ...data,
    createdAt: Date.now()
  });

  return getTripRequestById(requestId);
}

export function setTripRequestStatus(
  requestId: string,
  status: string
): TripRequest | undefined {
  updateStatus.run(status, requestId);

  return getTripRequestById(requestId);
}

export function deleteTripRequest(requestId: string): void {
  deleteRequestStatement.run(requestId);
}