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

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters.');
}

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: positiveInt('PORT', 4000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  sessionHours: positiveInt('SESSION_HOURS', 8),
  // Optional: without a key the app runs, and comparisons fail in a retryable way.
  openaiApiKey: process.env.OPENAI_API_KEY || null,
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  aiTimeoutMs: positiveInt('AI_TIMEOUT_MS', 20000),
  maxUploadBytes: positiveInt('MAX_UPLOAD_BYTES', 2 * 1024 * 1024),
  maxDocumentChars: positiveInt('MAX_DOCUMENT_CHARS', 20000),
};
