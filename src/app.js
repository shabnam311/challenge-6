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
 * Configure standard Express middleware stack.
 *
 * @param {express.Application} app
 */
function registerMiddleware(app) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(compression());
  app.use(configureSecurityHeaders());
  app.use(requestLogger);
  app.use(globalLimiter);

  app.use(express.json({ limit: '8kb', strict: true }));

  const publicDir = path.join(__dirname, '..', 'public');
  app.use(
    express.static(publicDir, {
      etag: true,
      index: 'index.html',
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        }
      }
    })
  );

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });
}

/**
 * Register API routes and error handling.
 *
 * @param {express.Application} app
 */
function registerRoutes(app) {
  app.use(healthRoutes);
  app.use('/api', planRoutes);
  app.use('/api', askRoutes);

  app.use('/api', (req, _res, next) => {
    next(new AppError('NOT_FOUND', 404, `Endpoint ${req.method} ${req.path} does not exist.`));
  });

  app.use(errorHandler);
}

/**
 * Express application factory.
 *
 * @returns {express.Application}
 */
export function createApp() {
  const app = express();
  registerMiddleware(app);
  registerRoutes(app);
  return app;
}
