import { AppError } from '../utils/AppError.js';

/** Validates req[source] with a zod schema and replaces it with the parsed value. */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const message = result.error.issues
        .map((i) => `${i.path.join('.') || source}: ${i.message}`)
        .join('; ');
      return next(new AppError('INVALID_REQUEST', message, 400));
    }
    // req.query is a getter in Express 5, so keep parsed data on a separate property
    req.valid = { ...(req.valid || {}), [source]: result.data };
    next();
  };
