import multer from 'multer';
import { env } from '../config/env.js';
import { AppError, NotFoundError } from '../utils/errors.js';

// Any /api path that matched no route.
export function notFoundHandler(req, res, next) {
  next(new NotFoundError('Route'));
}

function send(res, status, code, message, details) {
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

// The single place where errors become HTTP responses. Every failure has the
// shape { error: { code, message, details? } }.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return send(res, err.status, err.code, err.message, err.details);
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File is too large. Maximum size is ${Math.round(env.maxUploadBytes / 1024)} KB.`
        : 'Upload exactly one file in the "file" field.';
    return send(res, 400, 'VALIDATION_ERROR', message);
  }

  // Malformed JSON body or a body over the size limit.
  if (err.type === 'entity.parse.failed') {
    return send(res, 400, 'VALIDATION_ERROR', 'Request body is not valid JSON.');
  }
  if (err.type === 'entity.too.large') {
    return send(res, 413, 'VALIDATION_ERROR', 'Request body is too large.');
  }

  // Unexpected: log the detail, return nothing sensitive.
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  send(res, 500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}
