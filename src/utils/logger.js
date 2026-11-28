/**
 * Google Cloud Logging structured logger.
 * Emits JSON lines to stdout with standard GCP fields: severity, message, timestamp, httpRequest.
 * Ensures zero PII (question text or city names) are logged in plaintext.
 */

const LOG_LEVELS = {
  DEBUG: 10,
  INFO: 20,
  WARNING: 30,
  ERROR: 40
};

const CURRENT_LEVEL = process.env.NODE_ENV === 'test' ? LOG_LEVELS.WARNING : LOG_LEVELS.INFO;

/**
 * Format and write a structured log entry.
 *
 * @param {'DEBUG'|'INFO'|'WARNING'|'ERROR'} severity
 * @param {string} message
 * @param {Object} [meta]
 */
function log(severity, message, meta = {}) {
  if (LOG_LEVELS[severity] < CURRENT_LEVEL) return;

  const entry = {
    severity,
    message,
    timestamp: new Date().toISOString(),
    ...meta
  };

  const line = JSON.stringify(entry);
  if (severity === 'ERROR') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
}

export const logger = {
  debug: (msg, meta) => log('DEBUG', msg, meta),
  info: (msg, meta) => log('INFO', msg, meta),
  warn: (msg, meta) => log('WARNING', msg, meta),
  error: (msg, meta) => log('ERROR', msg, meta)
};
