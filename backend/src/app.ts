import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import { sanitizeRequest } from './middleware/sanitize';
import analyticsRoutes from './routes/analyticsRoutes';
import authRoutes from './routes/authRoutes';
import eventRoutes from './routes/eventRoutes';
import focusRoutes from './routes/focusRoutes';
import noteRoutes from './routes/noteRoutes';
import notificationRoutes from './routes/notificationRoutes';
import projectRoutes from './routes/projectRoutes';
import settingsRoutes from './routes/settingsRoutes';
import taskRoutes from './routes/taskRoutes';
import avatarRoutes from './routes/avatarRoutes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);
  app.use(requestLogger);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        name: 'DAYLINE API',
        time: new Date().toISOString(),
      },
    });
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/focus', focusRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/avatar', avatarRoutes);

  app.use('/api', notFoundHandler);

  const clientDist = path.resolve(__dirname, '../../frontend/dist');
  if (env.isProduction && env.serveStatic && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
