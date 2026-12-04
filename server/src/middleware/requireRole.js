import { ForbiddenError } from '../utils/errors.js';

// Usage: router.post('/x', authenticate, requireRole('reviewer'), handler)
// Must run after authenticate.
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(`This action requires the role: ${allowedRoles.join(' or ')}.`)
      );
    }
    next();
  };
}
