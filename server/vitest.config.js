import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './tests/testDatabaseUrl.js';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    globalSetup: './tests/globalSetup.js',
    // Test files share one database, so they run one after another.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(),
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-chars',
      OPENAI_API_KEY: '',
      SHOW_DEMO_ACCOUNTS: 'false',
      // Tests never use a real bucket: files go to a temporary local folder.
      S3_BUCKET: '',
      UPLOAD_DIR: path.join(os.tmpdir(), 'changedesk-test-uploads'),
    },
  },
});
