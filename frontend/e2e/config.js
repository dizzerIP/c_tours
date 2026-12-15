import path from 'node:path';

const ROOT = path.resolve(process.cwd(), '..');

export const HEADLESS = process.env.E2E_HEADLESS !== '0';

export const profiles = {
  web: {
    name: 'web',
    baseUrl: process.env.E2E_WEB_URL ?? 'http://127.0.0.1:5173',
    width: 1366,
    height: 768
  },
  mobile: {
    name: 'mobile',
    baseUrl: process.env.E2E_WEB_URL ?? 'http://127.0.0.1:5173',
    width: 390,
    height: 844
  },
  desktop: {
    name: 'desktop',
    baseUrl: process.env.E2E_DESKTOP_URL ?? 'http://127.0.0.1:47001',
    width: 1360,
    height: 860
  }
};

export const electron = {
  binary:
    process.env.ELECTRON_BIN ??
    path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', 'electron.exe'),
  app: process.env.ELECTRON_APP ?? path.join(ROOT, 'desktop'),
  chromedriver:
    process.env.CHROMEDRIVER_PATH ??
    path.join(process.cwd(), 'node_modules', 'electron-chromedriver', 'bin', 'chromedriver.exe')
};