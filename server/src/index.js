import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { fileStorage } from './storage/index.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`Change Desk API listening on http://localhost:${env.port}`);
  console.log(`Original files are stored in: ${fileStorage.description}`);
  if (!env.openaiApiKey) {
    console.warn('OPENAI_API_KEY is not set: AI comparisons will fail until it is added to .env.');
  }
});

// Finish in-flight requests, then close database connections.
function shutdown() {
  server.close(() => pool.end().finally(() => process.exit(0)));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
