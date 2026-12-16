import { Router } from 'express';

import { NotFoundError } from '../errors.js';
import authCheck from '../middleware/authCheck.js';
import requireAdmin from '../middleware/requireAdmin.js';
import {
  ENTITIES,
  getMeta,
  listRows,
  getRow,
  createRow,
  updateRow,
  deleteRow
} from '../services/adminTravel.js';
import type { EntityDef, EntityName } from '../services/adminTravel.js';

const router = Router();

router.use(authCheck, requireAdmin);

function getEntity(name: string): EntityDef {
  if (!Object.prototype.hasOwnProperty.call(ENTITIES, name)) {
    throw new NotFoundError('Раздел не найден.');
  }

  return ENTITIES[name as EntityName];
}

function getRowOrFail(entity: EntityDef, id: string) {
  const row = getRow(entity, id);

  if (!row) {
    throw new NotFoundError('Запись не найдена.');
  }

  return row;
}

router.get('/meta', (_req, res) => {
  res.json({ data: getMeta() });
});

router.get('/:entity', (req, res) => {
  const entity = getEntity(req.params.entity as string);

  res.json({ data: listRows(entity) });
});

router.post('/:entity', (req, res) => {
  const entity = getEntity(req.params.entity as string);

  res.status(201).json({ data: createRow(entity, req.body) });
});

router.patch('/:entity/:id', (req, res) => {
  const entity = getEntity(req.params.entity as string);
  const id = req.params.id as string;

  getRowOrFail(entity, id);

  res.json({ data: updateRow(entity, id, req.body) });
});

router.delete('/:entity/:id', (req, res) => {
  const entity = getEntity(req.params.entity as string);
  const id = req.params.id as string;

  getRowOrFail(entity, id);

  deleteRow(entity, id);

  res.json({ data: { id, deleted: true } });
});

export default router;