import { defineConfig } from '@playwright/test';

// End-to-end tests: a real browser against the real frontend, backend and
// PostgreSQL. `npm run e2e` starts both servers itself:
//   * the backend on port 4100, using the test database and a scripted AI
//     (see server/tests/e2eServer.js);
//   * the frontend dev server on port 5174, proxying /api to that backend.
// Requires Docker Postgres to be running and Microsoft Edge to be installed.
export default defineConfig({
  testDir: './e2e',
  // The steps share one database and build on each other.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5174',
    channel: 'msedge', // uses the installed Edge; no browser download needed
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npm run e2e:server --prefix ../server',
      url: 'http://localhost:4100/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx vite --port 5174 --strictPort',
      url: 'http://localhost:5174',
      env: { API_PROXY_TARGET: 'http://localhost:4100' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
