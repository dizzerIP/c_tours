import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { profiles } from './config.js';
import { startBackend } from './backend.js';
import { createDriver } from './driver.js';

const OTP = /\[DEV OTP\]\s+(\+\d+):\s+код\s+(\d{6})/g;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createWebTarget(name, port) {
  const backend = await startBackend(port);
  const driver = await createDriver(name);

  return {
    origin: backend.origin,
    driver,
    forgetCode: (phone) => backend.forgetCode(phone),
    getCode: (phone, timeout) => backend.getCode(phone, timeout),

    async stop() {
      await driver.quit();
      await backend.stop();
    }
  };
}

async function createDesktopTarget() {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ctours-desktop-'));
  const logFile = path.join(userData, 'server.log');
  const origin = profiles.desktop.baseUrl;

  const driver = await createDriver('desktop', { userDataDir: userData });

  const deadline = Date.now() + 40000;

  while (Date.now() < deadline) {
    const url = await driver.getCurrentUrl().catch(() => '');

    if (url.startsWith(origin)) {
      break;
    }

    await sleep(500);
  }

  let offset = 0;

  function readNew() {
    if (!fs.existsSync(logFile)) {
      return '';
    }

    return fs.readFileSync(logFile, 'utf8').slice(offset);
  }

  return {
    origin,
    driver,

    forgetCode() {
      offset = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').length : 0;
    },

    async getCode(phone, timeout = 10000) {
      const until = Date.now() + timeout;

      while (Date.now() < until) {
        const matches = [...readNew().matchAll(OTP)].filter((match) => match[1] === phone);

        if (matches.length > 0) {
          return matches[matches.length - 1][2];
        }

        await sleep(200);
      }

      throw new Error(`Код для ${phone} не появился в ${logFile}.`);
    },

    async stop() {
      await driver.quit();
      await sleep(1500);
      fs.rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    }
  };
}

export async function createTarget(name, port) {
  return name === 'desktop' ? createDesktopTarget() : createWebTarget(name, port);
}