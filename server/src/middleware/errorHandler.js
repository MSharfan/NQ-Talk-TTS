import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export function notFound(_req, _res, next) {
  next(new AppError('NOT_FOUND', 'Route not found', 404));
}

// Express requires the 4-argument signature to treat this as an error handler
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let error = err;

  // body-parser errors
  if (err?.type === 'entity.parse.failed') {
    error = new AppError('INVALID_JSON', 'Request body is not valid JSON', 400);
  } else if (err?.type === 'entity.too.large') {
    error = new AppError('PAYLOAD_TOO_LARGE', 'Request body is too large', 413);
  }

  if (!(error instanceof AppError)) {
    logger.error('unhandled_error', { requestId: req.id, name: err?.name, message: err?.message });
    error = new AppError('INTERNAL_ERROR', 'Something went wrong', 500);
  } else if (error.status >= 500) {
    logger.error('request_failed', { requestId: req.id, code: error.code });
  }

  res.status(error.status).json({ error: { code: error.code, message: error.message } });
}
