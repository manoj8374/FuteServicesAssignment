// Reads and validates environment variables once, at startup.
// Nothing else in the codebase reads process.env directly.

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}. See .env.example.`);
  }
  return value;
}

function positiveInt(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer.`);
  }
  return value;
}

// Like positiveInt, but 0 is allowed (used to switch a limit off).
function nonNegativeInt(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Environment variable ${name} must be 0 or a positive integer.`);
  }
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters.');
}

const nodeEnv = process.env.NODE_ENV || 'development';

// S3 is optional. When a bucket is named, its region must be given too.
const s3Bucket = process.env.S3_BUCKET || null;
if (s3Bucket && !process.env.AWS_REGION) {
  throw new Error('AWS_REGION must be set when S3_BUCKET is set.');
}

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: positiveInt('PORT', 4000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  sessionHours: positiveInt('SESSION_HOURS', 8),
  // Demo convenience, off by default: when true, the login page lists the
  // seeded test accounts and their shared password.
  showDemoAccounts: process.env.SHOW_DEMO_ACCOUNTS === 'true',
  seedUserPassword: process.env.SEED_USER_PASSWORD || null,
  // Optional: without a key the app runs, and comparisons fail in a retryable way.
  openaiApiKey: process.env.OPENAI_API_KEY || null,
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  aiTimeoutMs: positiveInt('AI_TIMEOUT_MS', 20000),
  // AI comparisons allowed per user per hour. 0 = no limit.
  aiRunsPerHour: nonNegativeInt('AI_RUNS_PER_HOUR', 30),
  // Original uploaded files go to this S3 bucket; with no bucket they are
  // written to uploadDir instead (local development and tests).
  s3Bucket,
  awsRegion: process.env.AWS_REGION || null,
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxUploadBytes: positiveInt('MAX_UPLOAD_BYTES', 2 * 1024 * 1024),
  maxDocumentChars: positiveInt('MAX_DOCUMENT_CHARS', 20000),
};
