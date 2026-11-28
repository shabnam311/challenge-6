import crypto from 'node:crypto';
import { logger } from '../utils/logger.js';

/**
 * Middleware generating unique request ID and emitting structured GCP request logs.
 */
export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);

  res.on('finish', () => {
    const end = process.hrtime.bigint();
    const durationMs = Number(end - start) / 1e6;

    // Filter out health check noise if needed or keep at debug
    const isProbe = req.path === '/healthz' || req.path === '/readyz';
    const logFn = isProbe ? logger.debug : logger.info;

    logFn(`${req.method} ${req.originalUrl} ${res.statusCode} in ${durationMs.toFixed(1)}ms`, {
      httpRequest: {
        requestMethod: req.method,
        requestUrl: req.originalUrl,
        status: res.statusCode,
        userAgent: req.headers['user-agent'] || '',
        latency: `${(durationMs / 1000).toFixed(4)}s`
      },
      requestId: req.id
    });
  });

  next();
}
