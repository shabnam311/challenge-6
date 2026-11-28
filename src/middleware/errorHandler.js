import { logger } from '../utils/logger.js';

/**
 * Standard Application Error with stable HTTP code and machine-readable error codes.
 */
export class AppError extends Error {
  /**
   * @param {string} code - Machine-readable error code (e.g. 'BAD_INPUT', 'NOT_FOUND')
   * @param {number} status - HTTP status code (e.g. 400, 404, 500)
   * @param {string} message - Human-readable error message
   */
  constructor(code, status, message) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Express error handling middleware ensuring standard JSON shape.
 */
export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const requestId = req.id || req.headers['x-request-id'] || 'req_unknown';

  // Never leak internal stack traces or database/SDK details to users
  const message =
    status < 500 ? err.message : 'An unexpected error occurred. Please try again shortly.';

  if (status >= 500) {
    logger.error('Unhandled internal server error', {
      requestId,
      code,
      message: err.message,
      stack: err.stack,
      url: req.originalUrl,
      method: req.method
    });
  } else {
    logger.warn('Client request error', {
      requestId,
      code,
      message: err.message,
      url: req.originalUrl,
      method: req.method,
      status
    });
  }

  res.status(status).json({
    error: {
      code,
      message,
      requestId
    }
  });
}
