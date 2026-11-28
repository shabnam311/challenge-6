import { aqiCache } from './cache.js';
import { geocodeCity } from './geocode.js';
import { TIMEOUTS, CACHE_TTL } from '../config/constants.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';

/**
 * Fallback sample air quality data when network is down or service is unreachable.
 * Allows complete deterministic execution without external network.
 *
 * @param {string} city
 * @returns {Object} Sample air quality reading
 */
export function getSampleAirData(city = 'Delhi') {
  return {
    aqi: 268,
    pm25: 128,
    pm10: 210,
    place: `${city} (sample)`,
    sample: true,
    source: 'offline-sample'
  };
}

/**
 * Fetch live air quality reading for a city.
 * Checks memory LRU cache first. Falls back gracefully to sample data on failure.
 *
 * @param {string} cityName
 * @returns {Promise<{aqi: number, pm25: number|null, pm10: number|null, place: string, sample: boolean, notFound?: boolean, source: string}>}
 */
export async function getAirQuality(cityName) {
  if (!cityName || typeof cityName !== 'string') {
    return { ...getSampleAirData('Default'), notFound: true };
  }

  const normalized = cityName.trim().toLowerCase();
  const cached = aqiCache.get(normalized);
  if (cached) {
    return cached;
  }

  // 1. Geocode
  const location = await geocodeCity(cityName);
  if (!location) {
    logger.info('City geocode yielded no results', { cityHash: hashForLog(cityName) });
    return { ...getSampleAirData(cityName), notFound: true };
  }

  // 2. Fetch CAMS Air Quality from Open-Meteo
  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.latitude}&longitude=${location.longitude}&current=us_aqi,pm2_5,pm10`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUTS.FETCH_MS);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Open-Meteo AQ HTTP ${res.status}`);
    }

    const data = await res.json();
    const current = data.current;

    const result = {
      aqi: Math.round(current.us_aqi),
      pm25: current.pm2_5 !== undefined ? current.pm2_5 : null,
      pm10: current.pm10 !== undefined ? current.pm10 : null,
      place: location.formattedAddress,
      sample: false,
      source: 'open-meteo-cams'
    };

    aqiCache.set(normalized, result, CACHE_TTL.AQI_SECONDS);
    return result;
  } catch (err) {
    logger.warn('Air quality lookup failed, falling back to sample data', {
      cityHash: hashForLog(cityName),
      error: err.message
    });
    return getSampleAirData(cityName);
  }
}
