// Tests never touch the development database. They use a separate database
// on the same server whose name ends in "_test".
export function testDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env first.');
  }
  const url = new URL(process.env.DATABASE_URL);
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  return url.toString();
}
