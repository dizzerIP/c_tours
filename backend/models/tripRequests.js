import { randomUUID } from 'node:crypto';

import db from '../db.js';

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

const selectById = db.prepare(`
  SELECT ${columns} FROM trip_requests WHERE request_id = ?
`);

const selectByUser = db.prepare(`
  SELECT ${columns} FROM trip_requests
  WHERE user_id = ?
  ORDER BY created_at DESC
`);

const selectAll = db.prepare(`
  SELECT ${columns} FROM trip_requests
  ORDER BY created_at DESC
`);

const insertRequest = db.prepare(`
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

const updateStatus = db.prepare(`
  UPDATE trip_requests SET status = ? WHERE request_id = ?
`);

const deleteRequestStatement = db.prepare(`
  DELETE FROM trip_requests WHERE request_id = ?
`);

export function getTripRequestById(requestId) {
  return selectById.get(requestId);
}

export function getTripRequestsByUser(userId) {
  return selectByUser.all(userId);
}

export function getAllTripRequests() {
  return selectAll.all();
}

export function createTripRequest(data) {
  const requestId = randomUUID();

  insertRequest.run({
    requestId,
    ...data,
    createdAt: Date.now()
  });

  return getTripRequestById(requestId);
}

export function setTripRequestStatus(requestId, status) {
  updateStatus.run(status, requestId);

  return getTripRequestById(requestId);
}

export function deleteTripRequest(requestId) {
  deleteRequestStatement.run(requestId);
}