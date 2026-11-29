/**
 * Async utility functions for timeouts, jittered retries, and sleep delays.
 */

/**
 * Sleep for the specified duration.
 *
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

/**
 * Execute a promise with an enforced timeout.
 *
 * @template T
 * @param {Promise<T>} promise
 * @param {number} timeoutMs
 * @param {string} [errorMessage='OPERATION_TIMEOUT']
 * @returns {Promise<T>}
 */
export async function withTimeout(promise, timeoutMs, errorMessage = 'OPERATION_TIMEOUT') {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(errorMessage)), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}
