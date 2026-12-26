import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { connectDb } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { loadUser, sameOriginOnly } from './middleware/guards.js';
import { authRoutes } from './routes/auth.js';
import { committeeRoutes } from './routes/committees.js';
import { demoRoutes } from './routes/demo.js';
import { inviteRoutes } from './routes/invites.js';
import { paymentRoutes } from './routes/payments.js';

// Puts the whole API, and the website if there is one, on an Express app.
export function setUpApp(app, { mongoUri, trustProxy = 0, site = null }) {
  app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');

  const api = express.Router();
  api.use(helmet());
  // Answers are personal, so no browser or proxy may keep a copy.
  api.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  api.use(sameOriginOnly);
  api.use(express.json({ limit: '20kb' }));
  api.use(cookieParser());
  api.use(async (_req, _res, next) => { await connectDb(mongoUri); next(); });

  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use(loadUser);
  api.use('/auth', authRoutes);
  api.use('/demo', demoRoutes);
  api.use('/invites', inviteRoutes);
  api.use('/committees', committeeRoutes);
  api.use('/payments', paymentRoutes);

  api.use(notFound);

  app.use('/api', api);
  if (site) app.use(site);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
