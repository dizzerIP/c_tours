import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), '..');
const BACKEND_DIR = process.env.E2E_BACKEND_DIR ?? path.join(ROOT, 'backend');
const DIST = process.env.E2E_FRONTEND_DIST ?? path.join(ROOT, 'frontend', 'dist');
const SEED_DB = process.env.E2E_SEED_DB ?? path.join(ROOT, 'desktop', 'build', 'seed.db');

const OTP = /\[DEV OTP\]\s+(\+\d+):\s+код\s+(\d{6})/g;

function health(port) {
  return new Promise((resolve) => {
    const request = http.get(
      { host: '127.0.0.1', port, path: '/api/v1/health', timeout: 1000 },
      (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      }
    );

    request.on('error', () => resolve(false));
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
  });
}

export async function startBackend(port) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error(`Нет сборки frontend: ${DIST}. Выполните npm run build.`);
  }

  if (!fs.existsSync(SEED_DB)) {
    throw new Error(`Нет файла базы: ${SEED_DB}. Задайте E2E_SEED_DB.`);
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctours-e2e-'));
  const dbPath = path.join(tmp, 'e2e.db');

  fs.copyFileSync(SEED_DB, dbPath);

  const origin = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    DATABASE_PATH: dbPath,
    FRONTEND_DIST: DIST,
    APP_ORIGIN: origin
  };

  delete env.NODE_ENV;
  delete env.VITEST;
  delete env.VITEST_WORKER_ID;
  delete env.VITEST_POOL_ID;

  const child = spawn(process.execPath, [path.join(BACKEND_DIR, 'server.js')], {
    cwd: BACKEND_DIR,
    env,
    windowsHide: true
  });

  const codes = new Map();
  let buffer = '';
  let log = '';

  function collect(chunk) {
    const text = chunk.toString('utf8');

    log = (log + text).slice(-4000);
    buffer = (buffer + text).slice(-2000);

    for (const match of buffer.matchAll(OTP)) {
      codes.set(match[1], match[2]);
    }
  }

  child.stdout.on('data', collect);
  child.stderr.on('data', collect);

  const started = Date.now();

  while (!(await health(port))) {
    if (Date.now() - started > 20000 || child.exitCode !== null) {
      child.kill();
      throw new Error(`Backend не запустился на порту ${port}.\n${log}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  return {
    origin,

    forgetCode(phone) {
      codes.delete(phone);
      buffer = '';
    },

    async getCode(phone, timeout = 10000) {
      const until = Date.now() + timeout;

      while (Date.now() < until) {
        if (codes.has(phone)) {
          return codes.get(phone);
        }

        await new Promise((resolve) => setTimeout(resolve, 150));
      }

      throw new Error(`Код для ${phone} не появился в выводе backend.\n${log}`);
    },

    async stop() {
      child.kill();
      await new Promise((resolve) => setTimeout(resolve, 300));
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  };
}