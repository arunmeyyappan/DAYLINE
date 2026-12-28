import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env';
import { CSRF_RESPONSE_HEADER } from './utils/auth';
import { csrfProtection } from './middleware/csrf';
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
import taskTemplateRoutes from './routes/templateRoutes';
import habitRoutes from './routes/habitRoutes';
import avatarRoutes from './routes/avatarRoutes';
import exportRoutes from './routes/exportRoutes';
import pushRoutes from './routes/pushRoutes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
          mediaSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          manifestSrc: ["'self'"],
          workerSrc: ["'self'"],
          ...(env.isProduction ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      crossOriginEmbedderPolicy: false,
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
      exposedHeaders: [CSRF_RESPONSE_HEADER],
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));
  app.use(cookieParser());
  app.use(csrfProtection);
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
  app.use('/api/task-templates', taskTemplateRoutes);
  app.use('/api/habits', habitRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/focus', focusRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/avatar', avatarRoutes);
  app.use('/api/export', exportRoutes);
  app.use('/api/push', pushRoutes);

  app.use('/api', notFoundHandler);

  const clientDist = path.resolve(__dirname, '../../frontend/dist');
  if (env.isProduction && env.serveStatic && fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        index: false,
        maxAge: '1h',
        setHeaders(res, filePath) {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/assets/')) {
            // Vite emits content-hashed filenames, so these are safe to cache forever.
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/(?:index\.html|sw\.js|manifest\.json|logo\.svg)$/.test(normalized)) {
            // The app shell and service worker must revalidate so new deployments
            // are picked up immediately.
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (req, res, next) => {
      // Do not answer requests for missing static files (e.g. /assets/missing.js)
      // with the SPA HTML page; let them fall through to the 404 handler.
      if (req.path.includes('.')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
