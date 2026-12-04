import pg from 'pg';
import { env } from '../config/env.js';

// One shared connection pool for the whole process.
export const pool = new pg.Pool({ connectionString: env.databaseUrl });

pool.on('error', (err) => {
  console.error('Unexpected database connection error:', err.message);
});
