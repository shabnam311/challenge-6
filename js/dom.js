/**
 * DOM manipulation helpers ensuring zero innerHTML usage and strict CSP compliance.
 */

/**
 * Retrieve element by ID.
 *
 * @param {string} id
 * @returns {HTMLElement|null}
 */
export function byId(id) {
  return document.getElementById(id);
}

export const $ = byId;

/**
 * Create an HTML element with optional text and class.
 *
 * @param {string} tag
 * @param {string|null} [text]
 * @param {string} [cls]
 * @returns {HTMLElement}
 */
export function make(tag, text = null, cls = '') {
  const el = document.createElement(tag);
  if (text !== null && text !== undefined) {
    el.textContent = text;
  }
  if (cls) {
    el.className = cls;
  }
  return el;
}

/**
 * Empty all child nodes of an element safely.
 *
 * @param {HTMLElement} el
 */
export function clearChildren(el) {
  if (el) {
    el.replaceChildren();
  }
}
