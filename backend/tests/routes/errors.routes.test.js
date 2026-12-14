import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../app.js';

describe('Обработка ошибок на уровне приложения', () => {
  const sendBrokenJson = () =>
    request(app)
      .post('/api/v1/auth/otp/send')
      .set('Content-Type', 'application/json')
      .send('{"phone":');

  it('битый JSON даёт 400 INVALID_JSON', async () => {
    const res = await sendBrokenJson();

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('ответ об ошибке содержит только code и message', async () => {
    const res = await sendBrokenJson();

    expect(Object.keys(res.body)).toEqual(['error']);
    expect(Object.keys(res.body.error).sort()).toEqual(['code', 'message']);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules/i);
  });
});