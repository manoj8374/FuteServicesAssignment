// Backend used by the browser end-to-end tests (client/e2e).
// It is the real application and a real PostgreSQL database; only two
// things differ from `npm run dev`:
//   * it uses the "_test" database, wiped and re-seeded on every start;
//   * the AI client is scripted: the first call times out, later calls
//     return the expected changes. That lets the tests exercise the
//     failure-and-retry path without an OpenAI key.
import os from 'node:os';
import path from 'node:path';
import { testDatabaseUrl } from './testDatabaseUrl.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl();
process.env.OPENAI_API_KEY = '';
process.env.SHOW_DEMO_ACCOUNTS = 'false';
process.env.S3_BUCKET = ''; // never a real bucket: files go to a temporary folder
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'changedesk-test-uploads');

// Imported after the environment is set, because config/env.js reads it on load.
const { default: prepareTestDatabase } = await import('./globalSetup.js');
const { createApp } = await import('../src/app.js');
const { fakeAi, resetDatabase, timingOutAi } = await import('./helpers.js');

await prepareTestDatabase();
await resetDatabase();

let aiCalls = 0;
const scriptedAi = {
  compare: (oldText, newText) => {
    aiCalls += 1;
    return (aiCalls === 1 ? timingOutAi() : fakeAi()).compare(oldText, newText);
  },
};

const port = Number(process.env.E2E_API_PORT || 4100);
createApp({ aiClient: scriptedAi }).listen(port, () => {
  console.log(`E2E API listening on http://localhost:${port}`);
});
