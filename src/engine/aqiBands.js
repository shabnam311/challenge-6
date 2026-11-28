import { AQI_BANDS } from '../config/constants.js';

/**
 * Check if the household contains any sensitive members.
 * Sensitive groups: children under 12, adults over 65, pregnancy, or respiratory/cardiac conditions.
 *
 * @param {Object} profile - Household profile
 * @param {boolean} [profile.kids]
 * @param {boolean} [profile.elders]
 * @param {boolean} [profile.preg]
 * @param {boolean} [profile.cond]
 * @returns {boolean} True if any member belongs to a sensitive group
 */
export function isSensitive(profile) {
  if (!profile) return false;
  return Boolean(profile.kids || profile.elders || profile.preg || profile.cond);
}

/**
 * Returns the index (0..5) of the AQI band matching the provided AQI value.
 *
 * @param {number} aqi - US AQI numeric value
 * @returns {number} 0 (Good) to 5 (Hazardous)
 */
export function getBandIndex(aqi) {
  const value = Number(aqi) || 0;
  const index = AQI_BANDS.findIndex((b) => value <= b.max);
  return index === -1 ? AQI_BANDS.length - 1 : index;
}

/**
 * Returns band details including name, color, and general advisory message.
 *
 * @param {number} aqi - US AQI numeric value
 * @returns {Object} AQI band metadata
 */
export function getBandDetails(aqi) {
  const index = getBandIndex(aqi);
  return AQI_BANDS[index];
}

/**
 * Calculate the effective risk level (0..5), elevating by 1 level if sensitive household members are present.
 *
 * @param {number} aqi - US AQI numeric value
 * @param {Object} [profile] - Household profile
 * @returns {number} Effective level clamped between 0 and 5
 */
export function getEffectiveLevel(aqi, profile) {
  const baseIndex = getBandIndex(aqi);
  const bump = isSensitive(profile) ? 1 : 0;
  return Math.min(5, Math.max(0, baseIndex + bump));
}
