import { BANDS } from './constants.js';

/**
 * Reactive application state container.
 */
export const state = {
  aqi: null,
  profile: null,
  lang: 'en',
  translations: {}
};

/**
 * Clamp a number between min and max bounds.
 *
 * @param {number} n
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/**
 * Find AQI band index for a numeric value.
 *
 * @param {number} val
 * @returns {number}
 */
export function bandIndex(val) {
  const num = Number(val) || 0;
  const idx = BANDS.findIndex((b) => num <= b.max);
  return idx === -1 ? BANDS.length - 1 : idx;
}

/**
 * Check whether a profile contains sensitive members.
 *
 * @param {Object} [p]
 * @returns {boolean}
 */
export function isSensitive(p) {
  return Boolean(p && (p.kids || p.elders || p.preg || p.cond));
}

/**
 * Safe localStorage reader with fallback.
 *
 * @param {string} key
 * @param {string|null} [fallback=null]
 * @returns {string|null}
 */
export function getStorage(key, fallback = null) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Safe localStorage setter.
 *
 * @param {string} key
 * @param {string} val
 */
export function setStorage(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch {
    // Ignore private browsing exceptions
  }
}

/**
 * Safe localStorage remover.
 *
 * @param {string} key
 */
export function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore private browsing exceptions
  }
}
