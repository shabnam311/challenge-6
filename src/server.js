import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.PORT, env.HOST, () => {
  logger.info(`Clear Day server active on http://${env.HOST}:${env.PORT}`, {
    environment: env.NODE_ENV,
    geminiConfigured: Boolean(env.GEMINI_API_KEY),
    geminiModel: env.GEMINI_MODEL
  });
});

// Graceful shutdown handling for Cloud Run / SIGTERM
function shutdown(signal) {
  logger.info(`Received ${signal}, initiating graceful shutdown...`);
  server.close(() => {
    logger.info('HTTP server closed cleanly.');
    process.exit(0);
  });

  // Force close if ongoing requests hang past 10s
  setTimeout(() => {
    logger.error('Forced shutdown timeout reached. Terminating process.');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default server;
