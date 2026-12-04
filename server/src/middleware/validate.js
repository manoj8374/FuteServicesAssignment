import { ValidationError } from '../utils/errors.js';

// Checks req.params / req.query / req.body against zod schemas.
// Controllers read the cleaned values from req.valid, never the raw input.
export function validate(schemas) {
  return (req, res, next) => {
    req.valid = req.valid || {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const issues = result.error.issues.map((issue) => ({
          field: issue.path.join('.') || part,
          message: issue.message,
        }));
        return next(
          new ValidationError(
            `Invalid ${part}: ${issues[0].field} - ${issues[0].message}`,
            issues
          )
        );
      }
      req.valid[part] = result.data;
    }
    next();
  };
}
