// Command-line entry point: npm run migrate
import { runMigrations } from './migrations.js';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env first.');
  process.exit(1);
}

runMigrations(process.env.DATABASE_URL).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
