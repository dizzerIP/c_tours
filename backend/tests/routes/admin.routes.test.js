import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../middleware/authCheck.js', () => ({
  default: (req, res, next) => {
    const raw = req.get('x-test-user');

    if (!raw) {
      return res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Необходима авторизация.' } });
    }

    req.user = JSON.parse(decodeURIComponent(raw));

    return next();
  }
}));

vi.mock('../../models/adminUsers.js', () => ({
  deleteUserWithData: vi.fn(),
  getAdminUserById: vi.fn(),
  listAdminUsers: vi.fn(),
  setUserRole: vi.fn(),
  setUserStatus: vi.fn()
}));

vi.mock('../../services/adminTravel.js', () => ({
  ENTITIES: { hotels: { title: 'Отели' }, events: { title: 'События' } },
  getMeta: vi.fn(),
  listRows: vi.fn(),
  getRow: vi.fn(),
  createRow: vi.fn(),
  updateRow: vi.fn(),
  deleteRow: vi.fn()
}));

import { BadRequestError } from '../../errors.js';
import errorHandler from '../../middleware/errorHandler.js';
import {
  deleteUserWithData,
  getAdminUserById,
  listAdminUsers,
  setUserRole,
  setUserStatus
} from '../../models/adminUsers.js';
import usersRouter from '../../routes/adminUsers.js';
import travelRouter from '../../routes/adminTravel.js';
import {
  ENTITIES,
  createRow,
  deleteRow,
  getMeta,
  getRow,
  listRows,
  updateRow
} from '../../services/adminTravel.js';

const app = express();

app.use(express.json());
app.use('/api/v1/admin/users', usersRouter);
app.use('/api/v1/admin/travel', travelRouter);
app.use(errorHandler);

const USER = { userId: 'u1', role: 'user' };
const ADMIN = { userId: 'a1', role: 'admin' };

function call(method, url, { user, body } = {}) {
  const req = request(app)[method](url);

  if (user) {
    req.set('x-test-user', encodeURIComponent(JSON.stringify(user)));
  }

  return body === undefined ? req : req.send(body);
}

const U = '/api/v1/admin/users';
const T = '/api/v1/admin/travel';

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});

  getAdminUserById.mockImplementation((id) => {
    if (id === 'u2') return { userId: 'u2', status: 'active', role: 'user' };
    if (id === 'a1') return { userId: 'a1', status: 'active', role: 'admin' };
    if (id === 'gone') return { userId: 'gone', status: 'deleted', role: 'user' };

    return undefined;
  });
  setUserRole.mockImplementation((userId, role) => ({ userId, role }));
  setUserStatus.mockImplementation((userId, status) => ({ userId, status }));
  getRow.mockReturnValue({ id: 'r1' });
});

describe('admin/users: доступ', () => {
  it.each([
    ['get', U],
    ['patch', `${U}/u2/role`],
    ['patch', `${U}/u2/status`],
    ['delete', `${U}/u2`]
  ])('%s %s: без токена 401, обычному пользователю 403', async (method, url) => {
    expect((await call(method, url)).status).toBe(401);
    expect((await call(method, url, { user: USER })).status).toBe(403);
  });

  it('список пользователей для администратора', async () => {
    listAdminUsers.mockReturnValue([{ userId: 'u2' }]);

    expect((await call('get', U, { user: ADMIN })).body).toEqual({ data: [{ userId: 'u2' }] });
  });
});

describe('admin/users: роль', () => {
  const role = (userId, value, user = ADMIN) =>
    call('patch', `${U}/${userId}/role`, { user, body: { role: value } });

  it('неизвестный аккаунт даёт 404', async () => {
    const res = await role('nope', 'admin');

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Аккаунт не найден.');
  });

  it('нельзя менять собственную роль', async () => {
    const res = await role('a1', 'user');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Нельзя изменить роль/);
    expect(setUserRole).not.toHaveBeenCalled();
  });

  it('идентификатор администратора сравнивается как строка', async () => {
    getAdminUserById.mockReturnValue({ userId: '1', status: 'active' });

    const res = await role('1', 'user', { userId: 1, role: 'admin' });

    expect(res.status).toBe(400);
  });

  it.fails('BUG №28: сообщение о запрете смены своей роли должно быть грамматически верным', async () => {
    const res = await role('a1', 'user');

    expect(res.body.error.message).toBe('Нельзя изменить роль у собственного аккаунта.');
  });

  it.each(['superuser', '', undefined, 1, 'ADMIN'])('роль %j недопустима', async (value) => {
    const res = await role('u2', value);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Недопустимая роль.');
  });

  it.each(['user', 'manager', 'admin'])('роль %s устанавливается', async (value) => {
    const res = await role('u2', value);

    expect(res.status).toBe(200);
    expect(setUserRole).toHaveBeenCalledWith('u2', value);
    expect(res.body.data).toEqual({ userId: 'u2', role: value });
  });

  it('проверка «себя» идёт раньше проверки роли', async () => {
    expect((await role('a1', 'bogus')).body.error.message).toMatch(/Нельзя изменить роль/);
  });
});

describe('admin/users: статус', () => {
  const status = (userId, value) =>
    call('patch', `${U}/${userId}/status`, { user: ADMIN, body: { status: value } });

  it('неизвестный аккаунт даёт 404', async () => {
    expect((await status('nope', 'blocked')).status).toBe(404);
  });

  it('нельзя блокировать собственный аккаунт', async () => {
    const res = await status('a1', 'blocked');

    expect(res.body.error.message).toBe('Нельзя заблокировать собственный аккаунт.');
    expect(setUserStatus).not.toHaveBeenCalled();
  });

  it.each(['deleted', '', undefined, 'banned'])('статус %j недопустим', async (value) => {
    const res = await status('u2', value);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Недопустимый статус.');
  });

  it('удалённый аккаунт менять нельзя', async () => {
    const res = await status('gone', 'active');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Аккаунт помечен как удалённый.');
  });

  it.each(['active', 'blocked'])('статус %s устанавливается', async (value) => {
    const res = await status('u2', value);

    expect(res.status).toBe(200);
    expect(setUserStatus).toHaveBeenCalledWith('u2', value);
  });
});

describe('admin/users: удаление', () => {
  const remove = (userId) => call('delete', `${U}/${userId}`, { user: ADMIN });

  it('неизвестный аккаунт даёт 404', async () => {
    expect((await remove('nope')).status).toBe(404);
  });

  it('нельзя удалить собственный аккаунт', async () => {
    const res = await remove('a1');

    expect(res.body.error.message).toBe('Нельзя удалить собственный аккаунт.');
    expect(deleteUserWithData).not.toHaveBeenCalled();
  });

  it('удаляет аккаунт', async () => {
    const res = await remove('u2');

    expect(res.status).toBe(200);
    expect(deleteUserWithData).toHaveBeenCalledWith('u2');
    expect(res.body.data).toEqual({ userId: 'u2', deleted: true });
  });

  it('связанные данные дают 400 с понятным текстом', async () => {
    deleteUserWithData.mockImplementation(() => {
      throw Object.assign(new Error('FK'), { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' });
    });

    const res = await remove('u2');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Аккаунт нельзя удалить: есть связанные данные.');
  });

  it('прочие ошибки удаления дают 500', async () => {
    deleteUserWithData.mockImplementation(() => {
      throw new Error('disk failure');
    });

    const res = await remove('u2');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});

describe('admin/travel: доступ', () => {
  it.each([
    ['get', `${T}/meta`],
    ['get', `${T}/hotels`],
    ['post', `${T}/hotels`],
    ['patch', `${T}/hotels/r1`],
    ['delete', `${T}/hotels/r1`]
  ])('%s %s: без токена 401, обычному пользователю 403', async (method, url) => {
    expect((await call(method, url)).status).toBe(401);
    expect((await call(method, url, { user: USER })).status).toBe(403);
  });
});

describe('admin/travel: чтение', () => {
  it('/meta отдаёт описание разделов, а не список записей', async () => {
    getMeta.mockReturnValue({ entities: {}, lookups: {} });

    const res = await call('get', `${T}/meta`, { user: ADMIN });

    expect(res.body).toEqual({ data: { entities: {}, lookups: {} } });
    expect(listRows).not.toHaveBeenCalled();
  });

  it('/:entity отдаёт записи раздела', async () => {
    listRows.mockReturnValue([{ id: 'r1' }]);

    const res = await call('get', `${T}/hotels`, { user: ADMIN });

    expect(res.body).toEqual({ data: [{ id: 'r1' }] });
    expect(listRows).toHaveBeenCalledWith(ENTITIES.hotels);
  });

  it.each(['unknown', 'constructor', '__proto__', 'toString'])(
    'неизвестный раздел %s даёт 404 для всех методов',
    async (name) => {
      for (const [method, url] of [
        ['get', `${T}/${name}`],
        ['post', `${T}/${name}`],
        ['patch', `${T}/${name}/r1`],
        ['delete', `${T}/${name}/r1`]
      ]) {
        const res = await call(method, url, { user: ADMIN, body: {} });

        expect(res.status).toBe(404);
        expect(res.body.error.message).toBe('Раздел не найден.');
      }
    }
  );
});

describe('admin/travel: изменения', () => {
  it('POST создаёт запись и возвращает 201', async () => {
    createRow.mockReturnValue({ id: 'new' });

    const res = await call('post', `${T}/hotels`, { user: ADMIN, body: { name: 'Отель' } });

    expect(res.status).toBe(201);
    expect(createRow).toHaveBeenCalledWith(ENTITIES.hotels, { name: 'Отель' });
    expect(res.body.data).toEqual({ id: 'new' });
  });

  it('ошибка проверки данных превращается в 400', async () => {
    createRow.mockImplementation(() => {
      throw new BadRequestError('Заполните поле «Название».');
    });

    const res = await call('post', `${T}/hotels`, { user: ADMIN, body: {} });

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'BAD_REQUEST', message: 'Заполните поле «Название».' });
  });

  it('PATCH обновляет существующую запись', async () => {
    updateRow.mockReturnValue({ id: 'r1', name: 'Новый' });

    const res = await call('patch', `${T}/hotels/r1`, { user: ADMIN, body: { name: 'Новый' } });

    expect(res.status).toBe(200);
    expect(getRow).toHaveBeenCalledWith(ENTITIES.hotels, 'r1');
    expect(updateRow).toHaveBeenCalledWith(ENTITIES.hotels, 'r1', { name: 'Новый' });
  });

  it('PATCH несуществующей записи даёт 404 и ничего не меняет', async () => {
    getRow.mockReturnValue(undefined);

    const res = await call('patch', `${T}/hotels/nope`, { user: ADMIN, body: {} });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Запись не найдена.');
    expect(updateRow).not.toHaveBeenCalled();
  });

  it('DELETE удаляет существующую запись', async () => {
    const res = await call('delete', `${T}/events/r1`, { user: ADMIN });

    expect(res.status).toBe(200);
    expect(deleteRow).toHaveBeenCalledWith(ENTITIES.events, 'r1');
    expect(res.body.data).toEqual({ id: 'r1', deleted: true });
  });

  it('DELETE несуществующей записи даёт 404', async () => {
    getRow.mockReturnValue(undefined);

    const res = await call('delete', `${T}/events/nope`, { user: ADMIN });

    expect(res.status).toBe(404);
    expect(deleteRow).not.toHaveBeenCalled();
  });
});