import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware.js';
import { buildRouter } from './routes.js';

/** Build the Express app. It neither connects to the database nor listens, so tests can drive it directly. */
export function createApp({ rateLimitAuth = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  // Slow down password guessing: 20 sign-in / sign-up attempts per 15 minutes per IP.
  const authLimiter = rateLimitAuth
    ? rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
        message: { error: 'Too many attempts. Please try again later.' } })
    : undefined;

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', buildRouter({ authLimiter }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
