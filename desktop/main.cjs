const { app, BrowserWindow, dialog, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const PORT = 47001;
const HOST = '127.0.0.1';

const root = app.isPackaged
  ? path.join(process.resourcesPath, 'server')
  : path.join(__dirname, 'build');

let serverProcess = null;
let mainWindow = null;

function startServer() {
  const userData = app.getPath('userData');
  fs.mkdirSync(userData, { recursive: true });

  const dbPath = path.join(userData, 'tour-platform.db');

  if (!fs.existsSync(dbPath)) {
    fs.copyFileSync(path.join(root, 'seed.db'), dbPath);
  }

  const logStream = fs.createWriteStream(path.join(userData, 'server.log'), {
    flags: 'a'
  });

  const env = {
    ...process.env,
    PORT: String(PORT),
    HOST,
    DATABASE_PATH: dbPath,
    FRONTEND_DIST: path.join(root, 'frontend'),
    APP_ORIGIN: `http://${HOST}:${PORT}`
  };

  delete env.ELECTRON_RUN_AS_NODE;

  const backendDir = path.join(root, 'backend');

  serverProcess = spawn(
    path.join(root, 'node', 'node.exe'),
    [path.join(backendDir, 'server.js')],
    { cwd: backendDir, env, windowsHide: true }
  );

  serverProcess.stdout.pipe(logStream);
  serverProcess.stderr.pipe(logStream);

  serverProcess.stdout.on('data', (chunk) => {
    const match = /\[DEV OTP\]\s+(\+\d+):\s+код\s+(\d{6})/.exec(
      chunk.toString('utf8')
    );

    if (match) {
      dialog.showMessageBox({
        type: 'info',
        title: 'c.tours: демо-код',
        message: `Код подтверждения: ${match[2]}`,
        detail: `Номер: ${match[1]}. Код действует 2 минуты.`
      });
    }
  });

  serverProcess.on('exit', (code) => {
    if (code && !app.isQuitting) {
      dialog.showErrorBox(
        'c.tours',
        `Сервер остановился с кодом ${code}. Подробности в файле server.log в папке ${userData}.`
      );
      app.quit();
    }
  });
}

function waitForServer(timeoutMs = 20000) {
  const started = Date.now();

  return new Promise((resolve, reject) => {
    function attempt() {
      const request = http.get(
        { host: HOST, port: PORT, path: '/api/v1/health', timeout: 1000 },
        (response) => {
          response.resume();

          if (response.statusCode === 200) {
            resolve();
          } else {
            retry();
          }
        }
      );

      request.on('error', retry);
      request.on('timeout', () => {
        request.destroy();
        retry();
      });
    }

    function retry() {
      if (Date.now() - started > timeoutMs) {
        reject(new Error('Сервер не запустился за 20 секунд.'));
        return;
      }

      setTimeout(attempt, 400);
    }

    attempt();
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1000,
    minHeight: 640,
    autoHideMenuBar: true,
    title: 'c.tours',
    webPreferences: { contextIsolation: true }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);

    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://${HOST}:${PORT}`);
}

const hasLock = app.requestSingleInstanceLock();

if (!hasLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }

      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      startServer();
      await waitForServer();
      await createWindow();
    } catch (error) {
      dialog.showErrorBox('c.tours', error.message);
      app.quit();
    }
  });

  app.on('before-quit', () => {
    app.isQuitting = true;

    if (serverProcess) {
      serverProcess.kill();
    }
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}