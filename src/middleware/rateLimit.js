import rateLimit from 'express-rate-limit';
import { RATE_LIMITS } from '../config/constants.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

/**
 * Custom rate limit handler returning consistent JSON error shape.
 * Dynamically checks RATE_LIMIT_DISABLED flag per request for testing flexibility.
 */
function createLimiter(options) {
  const limiter = rateLimit({
    ...options,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new AppError(
          'RATE_LIMIT_EXCEEDED',
          429,
          'Too many requests from this IP. Please wait a moment before trying again.'
        )
      );
    }
  });

  return (req, res, next) => {
    if (env.RATE_LIMIT_DISABLED || process.env.RATE_LIMIT_DISABLED === 'true') {
      return next();
    }
    return limiter(req, res, next);
  };
}

export const globalLimiter = createLimiter({
  windowMs: RATE_LIMITS.GLOBAL.windowMs,
  max: RATE_LIMITS.GLOBAL.max
});

export const aiLimiter = createLimiter({
  windowMs: RATE_LIMITS.AI.windowMs,
  max: RATE_LIMITS.AI.max
});
