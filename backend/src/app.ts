import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { globalRateLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { directoryRouter } from './modules/directory/directory.routes';
import { civicRouter } from './modules/civic/civic.routes';
import { favoritesRouter } from './modules/favorites/favorites.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { mapRouter } from './modules/map/map.routes';
import { providersRouter } from './modules/providers/providers.routes';
import { bookingsRouter } from './modules/bookings/bookings.routes';
import { transportRouter } from './modules/transport/transport.routes';
import { marketplaceRouter } from './modules/marketplace/marketplace.routes';
import { foodRouter } from './modules/food/food.routes';
import { accommodationRouter } from './modules/accommodation/accommodation.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { reviewsRouter } from './modules/reviews/reviews.routes';
import { communicationsRouter } from './modules/communications/communications.routes';
import { eventsRouter } from './modules/events/events.routes';
import { jobsRouter } from './modules/jobs/jobs.routes';
import { uploadsRouter } from './modules/uploads/uploads.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { openApiSpec } from './docs/openapi';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOriginList.includes(origin)) {
          return callback(null, true);
        }
        if (
          env.NODE_ENV === 'development' &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(globalRateLimiter);

  // Serve uploaded media files securely
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Interactive OpenAPI Docs
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));

  // Health Check with PostgreSQL Verification
  app.get('/api/v1/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        success: true,
        data: {
          service: 'JubaConnect API',
          status: 'healthy',
          database: 'connected',
          city: 'Juba, South Sudan',
          timestamp: new Date().toISOString(),
          integrations: {
            maps: env.MAPS_PROVIDER,
            storage: env.STORAGE_PROVIDER,
            ai: env.AI_PROVIDER,
            payments: env.enabledPaymentProviders,
          },
        },
      });
    } catch {
      res.status(503).json({
        success: false,
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Unable to reach PostgreSQL database',
        },
      });
    }
  });

  // Core API v1 Routes
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/directory', directoryRouter);
  app.use('/api/v1/civic', civicRouter);
  app.use('/api/v1/favorites', favoritesRouter);
  app.use('/api/v1/map', mapRouter);
  app.use('/api/v1/providers', providersRouter);
  app.use('/api/v1/bookings', bookingsRouter);
  app.use('/api/v1/transport', transportRouter);
  app.use('/api/v1/marketplace', marketplaceRouter);
  app.use('/api/v1/food', foodRouter);
  app.use('/api/v1/accommodation', accommodationRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/reviews', reviewsRouter);
  app.use('/api/v1/communications', communicationsRouter);
  app.use('/api/v1/events', eventsRouter);
  app.use('/api/v1/jobs', jobsRouter);
  app.use('/api/v1/uploads', uploadsRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
