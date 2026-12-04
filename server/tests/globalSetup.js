// Runs once before all test files: creates the test database if needed and
// brings its schema up to date.
import pg from 'pg';
import { runMigrations } from '../src/db/migrations.js';
import { testDatabaseUrl } from './testDatabaseUrl.js';

export default async function globalSetup() {
  const testUrl = testDatabaseUrl();
  const databaseName = decodeURIComponent(new URL(testUrl).pathname.slice(1));

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const { rowCount } = await admin.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [databaseName]
    );
    if (rowCount === 0) {
      await admin.query(`CREATE DATABASE "${databaseName.replace(/"/g, '""')}"`);
    }
  } finally {
    await admin.end();
  }

  await runMigrations(testUrl, { log: () => {} });
}
