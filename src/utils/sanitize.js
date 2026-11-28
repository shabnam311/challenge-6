import crypto from 'node:crypto';

/**
 * Remove ASCII control characters and normalize whitespace.
 *
 * @param {string} str
 * @returns {string}
 */
export function stripControlCharacters(str) {
  if (typeof str !== 'string') return '';
  // Remove control characters except newline and tab
  // eslint-disable-next-line no-control-regex
  return str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

/**
 * Escape HTML special characters for safe output.
 *
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Strip all HTML and XML tags from a string.
 *
 * @param {string} str
 * @returns {string}
 */
export function stripHtmlTags(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>/g, '').trim();
}

/**
 * Compute an anonymous short SHA-256 hash for PII-safe logging.
 *
 * @param {string} text
 * @returns {string}
 */
export function hashForLog(text) {
  if (!text) return 'empty';
  return crypto
    .createHash('sha256')
    .update(String(text).toLowerCase().trim())
    .digest('hex')
    .slice(0, 10);
}

/**
 * Truncate a string to a maximum length safely.
 *
 * @param {string} str
 * @param {number} maxLen
 * @returns {string}
 */
export function truncate(str, maxLen = 300) {
  if (typeof str !== 'string') return '';
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}
