import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

function limiter({ windowMs, limit, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.isTest,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: (req, res, next) => next(new AppError(429, 'RATE_LIMITED', message)),
  });
}

// Slows down password guessing. Keyed by IP address.
export const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many login attempts. Try again in a few minutes.',
});

// Caps paid AI calls. Keyed by user, so it must run after authenticate.
export const aiLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  message: 'AI comparison limit reached for this hour. Try again later.',
  keyGenerator: (req) => `user:${req.user.id}`,
});
