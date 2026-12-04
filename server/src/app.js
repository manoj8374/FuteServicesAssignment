import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { openaiClient } from './ai/openaiClient.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';

// The built frontend (client/dist), created by `npm run build` in client/.
const clientDist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'client',
  'dist'
);

// Builds the Express app without starting it, so tests can import it.
// Tests pass a fake aiClient; production uses the real OpenAI client.
export function createApp({ aiClient = openaiClient } = {}) {
  const app = express();
  app.locals.aiClient = aiClient;

  // Behind a hosting platform's proxy, this makes req.ip the real client IP.
  if (env.isProduction) app.set('trust proxy', 1);

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Only force HTTPS where the site is actually served over HTTPS.
          upgradeInsecureRequests: env.isProduction ? [] : null,
        },
      },
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', apiRouter);
  app.use('/api', notFoundHandler);

  // One deployable unit: when the frontend has been built, this server also
  // serves it, so the browser and the API share an origin. Any non-API path
  // returns index.html and React Router takes over.
  if (existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);

  return app;
}
