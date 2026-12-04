import { Router } from 'express';
import { pool } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { alertRouter } from './alert.routes.js';
import { authRouter } from './auth.routes.js';
import { changeRouter, decisionRouter } from './change.routes.js';
import { comparisonRouter } from './comparison.routes.js';
import { projectRouter, versionRouter } from './project.routes.js';

// Everything here is mounted under /api (see app.js).
export const apiRouter = Router();

// Unauthenticated liveness check for the hosting platform.
apiRouter.get(
  '/health',
  asyncHandler(async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'database unavailable' });
    }
  })
);

apiRouter.use('/auth', authRouter);
apiRouter.use('/projects', projectRouter);
apiRouter.use('/versions', versionRouter);
apiRouter.use('/comparisons', comparisonRouter);
apiRouter.use('/changes', changeRouter);
apiRouter.use('/decisions', decisionRouter);
apiRouter.use('/alerts', alertRouter);
