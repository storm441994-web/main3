import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import type { DatabaseSync } from 'node:sqlite';
import { rateLimit } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createGeographyRouter } from './routes/geography.routes.js';
import { createFamilyRouter } from './routes/family.routes.js';
import { createPassesRouter } from './routes/passes.routes.js';
import { createVendorsRouter } from './routes/vendors.routes.js';
import { createAdminRouter } from './routes/admin.routes.js';
import { createContentRouter } from './routes/content.routes.js';
import { createFilesRouter } from './routes/files.routes.js';
import { createDocsRouter } from './routes/docs.routes.js';

export function createApp(db: DatabaseSync): express.Express {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/, /^capacitor:\/\/localhost$/],
      credentials: false,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.use('/api/v1/auth', rateLimit(60, 60_000), createAuthRouter(db));
  app.use('/api/v1/geography', createGeographyRouter(db));
  app.use('/api/v1', createFamilyRouter(db));
  app.use('/api/v1', createPassesRouter(db));
  app.use('/api/v1', createVendorsRouter(db));
  app.use('/api/v1', createAdminRouter(db));
  app.use('/api/v1', createContentRouter(db));
  app.use('/api/v1', createFilesRouter(db));
  app.use('/api/v1', createDocsRouter());

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API ERROR]', err.message);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'حدث خطأ غير متوقع في الخادم' });
  });

  return app;
}
