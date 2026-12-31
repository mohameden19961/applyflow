import express from 'express';
import helmet from 'helmet';
import { db } from './db';
import { isVercel } from './env';
import { authenticate } from './middleware/authenticate';
import { errorHandler, unknownRoute } from './middleware/error-handler';
import { sameOrigin } from './middleware/same-origin';
import { applications } from './routes/applications';
import { auth } from './routes/auth';
import { companies } from './routes/companies';
import { interviews } from './routes/interviews';
import { stats } from './routes/stats';

export function createApp() {
  const app = express();

  // Vercel sets X-Forwarded-For itself, so the client address in it can be trusted there.
  app.set('trust proxy', isVercel ? 1 : false);
  app.use(helmet());
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(sameOrigin);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', async (_req, res) => {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', auth);
  app.use('/api/applications', authenticate, applications);
  app.use('/api/interviews', authenticate, interviews);
  app.use('/api/companies', authenticate, companies);
  app.use('/api/stats', authenticate, stats);

  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
