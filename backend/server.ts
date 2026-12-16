import app from './app.js';

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';

if (
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
) {
  throw new Error('PORT должен быть целым числом от 1 до 65535');
}

const server = app.listen(port, host, () => {
  console.log(`Сервер запущен: http://${host}:${port}`);
  console.log(
    `Проверка API: http://${host}:${port}/api/v1/health`
  );
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Порт ${port} уже занят. Остановите другой сервер или измените PORT в .env.`
    );
  } else {
    console.error('Ошибка запуска сервера:', error.message);
  }

  process.exitCode = 1;
});