import { Router } from 'express';

import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';

import { NotFoundError } from '../errors.js';

import {
  ENTITIES,
  getMeta,
  listRows,
  getRow,
  createRow,
  updateRow,
  deleteRow
} from '../services/adminTravel.js';

const router = Router();

router.use(authCheck, requireAdmin);

function getEntity(name) {
  if (!Object.hasOwn(ENTITIES, name)) {
    throw new NotFoundError('Раздел не найден.');
  }

  return ENTITIES[name];
}

function getRowOrFail(entity, id) {
  const row = getRow(entity, id);

  if (!row) {
    throw new NotFoundError('Запись не найдена.');
  }

  return row;
}

router.get('/meta', (_req, res) => {
  return res.json({ data: getMeta() });
});

router.get('/:entity', (req, res) => {
  const entity = getEntity(req.params.entity);

  return res.json({ data: listRows(entity) });
});

router.post('/:entity', (req, res) => {
  const entity = getEntity(req.params.entity);

  return res.status(201).json({ data: createRow(entity, req.body) });
});

router.patch('/:entity/:id', (req, res) => {
  const entity = getEntity(req.params.entity);

  getRowOrFail(entity, req.params.id);

  return res.json({ data: updateRow(entity, req.params.id, req.body) });
});

router.delete('/:entity/:id', (req, res) => {
  const entity = getEntity(req.params.entity);

  getRowOrFail(entity, req.params.id);

  deleteRow(entity, req.params.id);

  return res.json({ data: { id: req.params.id, deleted: true } });
});

export default router;