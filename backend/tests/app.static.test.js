import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const originalDist = process.env.FRONTEND_DIST;
const dirs = [];

async function loadApp(dist) {
  if (dist === undefined) {
    delete process.env.FRONTEND_DIST;
  } else {
    process.env.FRONTEND_DIST = dist;
  }

  vi.resetModules();

  const module = await import('../app.js');

  return module.default;
}

let distDir;
let emptyDir;

beforeAll(() => {
  distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctours-dist-'));
  emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctours-empty-'));
  dirs.push(distDir, emptyDir);

  fs.mkdirSync(path.join(distDir, 'assets'));
  fs.writeFileSync(
    path.join(distDir, 'index.html'),
    '<!doctype html><html><head><title>TEST-INDEX</title></head></html>'
  );
  fs.writeFileSync(path.join(distDir, 'assets', 'app.js'), 'console.log("asset");');
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  for (const dir of dirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (originalDist === undefined) {
    delete process.env.FRONTEND_DIST;
  } else {
    process.env.FRONTEND_DIST = originalDist;
  }
});

describe('раздача собранного фронтенда (FRONTEND_DIST)', () => {
  it('корень отдаёт index.html', async () => {
    const app = await loadApp(distDir);
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('TEST-INDEX');
  });

  it('статические файлы отдаются как есть', async () => {
    const app = await loadApp(distDir);
    const res = await request(app).get('/assets/app.js');

    expect(res.status).toBe(200);
    expect(res.text).toContain('console.log("asset")');
  });

  it.each(['/tours/42', '/admin/users', '/profile'])(
    'клиентский маршрут %s отдаёт index.html',
    async (route) => {
      const app = await loadApp(distDir);
      const res = await request(app).get(route);

      expect(res.status).toBe(200);
      expect(res.text).toContain('TEST-INDEX');
    }
  );

  it('неизвестный API-маршрут остаётся JSON-ошибкой 404', async () => {
    const app = await loadApp(distDir);
    const res = await request(app).get('/api/v1/no-such-route');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('не-GET запрос к клиентскому маршруту не отдаёт страницу', async () => {
    const app = await loadApp(distDir);
    const res = await request(app).post('/tours/42').send({});

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('API продолжает работать рядом с фронтендом', async () => {
    const app = await loadApp(distDir);
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
  });

  it('без FRONTEND_DIST корень отвечает JSON 404', async () => {
    const app = await loadApp(undefined);
    const res = await request(app).get('/');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('папка без index.html не подключается', async () => {
    const app = await loadApp(emptyDir);
    const res = await request(app).get('/');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('несуществующая папка не подключается', async () => {
    const app = await loadApp(path.join(os.tmpdir(), 'ctours-no-such-dir'));
    const res = await request(app).get('/');

    expect(res.status).toBe(404);
  });
});

describe('ограничение размера тела запроса', () => {
  const bigBody = (size) => `{"phone":"${'a'.repeat(size)}"}`;

  it('тело до 100 КБ разбирается и проверяется как обычно', async () => {
    const app = await loadApp(undefined);
    const res = await request(app)
      .post('/api/v1/auth/otp/send')
      .set('Content-Type', 'application/json')
      .send(bigBody(50 * 1024));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PHONE');
  });

  it('слишком большое тело не принимается', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const app = await loadApp(undefined);
    const res = await request(app)
      .post('/api/v1/auth/otp/send')
      .set('Content-Type', 'application/json')
      .send(bigBody(110 * 1024));

    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it.fails('BUG №18: слишком большое тело должно давать 413', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const app = await loadApp(undefined);
    const res = await request(app)
      .post('/api/v1/auth/otp/send')
      .set('Content-Type', 'application/json')
      .send(bigBody(110 * 1024));

    expect(res.status).toBe(413);
  });
});

describe('заголовки безопасности', () => {
  it('ответ 404 тоже содержит заголовки helmet', async () => {
    const app = await loadApp(undefined);
    const res = await request(app).get('/nothing');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});