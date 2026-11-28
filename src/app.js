import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import { configureSecurityHeaders } from './middleware/security.js';
import { requestLogger } from './middleware/requestLogger.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { errorHandler, AppError } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.js';
import planRoutes from './routes/plan.js';
import askRoutes from './routes/ask.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Express application factory.
 * Exported separately for automated testing without binding server ports.
 *
 * @returns {express.Application}
 */
export function createApp() {
  const app = express();

  // Basic hardening
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Compression & security headers
  app.use(compression());
  app.use(configureSecurityHeaders());
  app.use(requestLogger);
  app.use(globalLimiter);

  // Body parser with 8KB limit and JSON syntax validation
  app.use(
    express.json({
      limit: '8kb',
      strict: true
    })
  );

  // Static assets with ETag caching
  const publicDir = path.join(__dirname, '..', 'public');
  app.use(
    express.static(publicDir, {
      etag: true,
      maxAge: '1h',
      index: 'index.html'
    })
  );

  // Route registration
  app.use(healthRoutes);
  app.use('/api', planRoutes);
  app.use('/api', askRoutes);

  // Unknown API route 404 handler
  app.all('/api/*', (req, _res, next) => {
    next(new AppError('NOT_FOUND', 404, `Endpoint ${req.method} ${req.path} does not exist.`));
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
