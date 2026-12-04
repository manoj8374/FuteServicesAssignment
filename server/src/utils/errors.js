// Typed errors thrown by services and middleware. errorHandler turns them
// into HTTP responses; nothing else sets status codes for failures.

export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message, details) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Please log in.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do this.') {
    super(403, 'FORBIDDEN', message);
  }
}

// Also used for resources that belong to another organisation, so the
// response does not reveal that they exist.
export class NotFoundError extends AppError {
  constructor(what = 'Resource') {
    super(404, 'NOT_FOUND', `${what} not found.`);
  }
}

export class ConflictError extends AppError {
  constructor(message, details) {
    super(409, 'CONFLICT', message, details);
  }
}

// A change whose AI evidence is not in the stored documents cannot be approved.
export class UnverifiedChangeError extends AppError {
  constructor() {
    super(
      422,
      'UNVERIFIED_CHANGE',
      'This change cannot be approved: the evidence the AI gave was not found in the stored documents. Reject it instead.'
    );
  }
}

// File storage (S3 or the local uploads folder) failed.
export class StorageError extends AppError {
  constructor(message = 'The file could not be stored. Nothing was saved; please try again.') {
    super(502, 'STORAGE_FAILED', message);
  }
}

// The AI provider failed, timed out or returned something unusable.
export class AiError extends AppError {
  constructor(message, code = 'AI_FAILED', details) {
    super(502, code, message, details);
  }
}
