import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import errorHandler from './middleware/errorHandler.js';
import adminTravelRoutes from './routes/adminTravel.js';
import adminUsersRouter from './routes/adminUsers.js';
import authRoutes from './routes/auth.js';
import catalogRouter from './routes/catalog.js';
import citiesRoutes from './routes/cities.js';
import countriesRoutes from './routes/countries.js';
import healthRoutes from './routes/health.js';
import travelRoutes from './routes/travel.js';
import tripsRoutes from './routes/trips.js';
import usersRoutes from './routes/users.js';

dotenv.config({
  path: fileURLToPath(new URL('./.env', import.meta.url))
});

const app = express();

app.set('trust proxy', 'loopback');
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'img-src': ["'self'", 'data:', 'https:'],
        'style-src': ["'self'", "'unsafe-inline'", 'https:'],
        'font-src': ["'self'", 'data:', 'https:'],
        'upgrade-insecure-requests': null
      }
    }
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/catalog/cities', citiesRoutes);
app.use('/api/v1/catalog/countries', countriesRoutes);
app.use('/api/v1/travel', travelRoutes);
app.use('/api/v1/trips', tripsRoutes);
app.use('/api/v1/admin/travel', adminTravelRoutes);
app.use('/api/v1/admin/users', adminUsersRouter);
app.use('/api/v1/catalog', catalogRouter);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);

const frontendDist = process.env.FRONTEND_DIST
  ? path.resolve(process.env.FRONTEND_DIST)
  : '';

if (frontendDist && fs.existsSync(path.join(frontendDist, 'index.html'))) {
  app.use(express.static(frontendDist));

  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }

    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'Маршрут не найден'
    }
  });
});

app.use(errorHandler);

export default app;