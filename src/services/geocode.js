import { geocodeCache } from './cache.js';
import { TIMEOUTS } from '../config/constants.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';
import { lookupBuiltinCity } from '../config/cityCoordinates.js';

function parseGoogleLocation(first, cityName) {
  return {
    latitude: first.geometry.location.lat,
    longitude: first.geometry.location.lng,
    name: first.address_components?.[0]?.long_name || cityName,
    formattedAddress: first.formatted_address || cityName
  };
}

/**
 * Geocode via Google Maps API when key is available.
 *
 * @param {string} cityName
 * @returns {Promise<{resolved: boolean, location: Object|null, zeroResults?: boolean}>}
 */
async function lookupGoogle(cityName) {
  if (!env.GOOGLE_MAPS_API_KEY) return { resolved: false, location: null };

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      cityName
    )}&key=${env.GOOGLE_MAPS_API_KEY}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUTS.FETCH_MS) });
    if (!res.ok) return { resolved: false, location: null };

    const data = await res.json();
    if (data.results && data.results.length > 0) {
      return { resolved: true, location: parseGoogleLocation(data.results[0], cityName) };
    }
    if (data.status === 'ZERO_RESULTS') {
      return { resolved: false, location: null, zeroResults: true };
    }
  } catch (err) {
    logger.warn('Google Maps Geocoding failed, falling back to Open-Meteo or built-in', {
      cityHash: hashForLog(cityName),
      error: err.message
    });
  }
  return { resolved: false, location: null };
}

/**
 * Geocode via Open-Meteo Search API.
 *
 * @param {string} cityName
 * @returns {Promise<{reachable: boolean, location: Object|null, zeroResults?: boolean}>}
 */
async function lookupOpenMeteo(cityName) {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(
      cityName
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUTS.FETCH_MS) });
    if (!res.ok) return { reachable: false, location: null };

    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const first = data.results[0];
      const placeParts = [first.name, first.admin1, first.country].filter(Boolean);
      return {
        reachable: true,
        location: {
          latitude: first.latitude,
          longitude: first.longitude,
          name: first.name,
          formattedAddress: placeParts.join(', ')
        }
      };
    }
    return { reachable: true, location: null, zeroResults: true };
  } catch (err) {
    logger.warn('Open-Meteo Geocoding network error, checking built-in table', {
      cityHash: hashForLog(cityName),
      error: err.message
    });
    return { reachable: false, location: null };
  }
}

async function queryExternalProviders(cityName) {
  const googleRes = await lookupGoogle(cityName);
  if (googleRes.resolved && googleRes.location) {
    return { status: 'ok', location: googleRes.location, source: 'google_maps' };
  }

  const openMeteoRes = await lookupOpenMeteo(cityName);
  if (openMeteoRes.reachable && openMeteoRes.location) {
    return { status: 'ok', location: openMeteoRes.location, source: 'open_meteo' };
  }

  const isUnavailable = !openMeteoRes.reachable && !googleRes.resolved && !googleRes.zeroResults;
  return { status: isUnavailable ? 'unavailable' : 'not_found', location: null };
}

/**
 * Geocode a city string to geographic coordinates with structured status and resilient fallbacks.
 *
 * Status codes:
 * - 'ok': Geocoding resolved successfully (via cache, Google Maps, Open-Meteo, or built-in table).
 * - 'not_found': Geocoding service reached and confirmed no matching location exists.
 * - 'unavailable': Network error, timeout, or external geocoding service outage.
 *
 * @param {string} cityName - Name of the city to look up
 * @returns {Promise<{status: 'ok'|'not_found'|'unavailable', location: {latitude: number, longitude: number, name: string, formattedAddress: string}|null, source?: string}>}
 */
export async function geocodeCity(cityName) {
  if (!cityName || typeof cityName !== 'string' || cityName.trim().length === 0) {
    return { status: 'not_found', location: null };
  }

  const normalized = cityName.trim().toLowerCase();
  const cached = geocodeCache.get(normalized);
  if (cached) {
    return { status: 'ok', location: cached, source: 'cache' };
  }

  const external = await queryExternalProviders(cityName);
  if (external.status === 'ok') {
    geocodeCache.set(normalized, external.location);
    return external;
  }

  const builtin = lookupBuiltinCity(cityName);
  if (builtin) {
    logger.info('Resolved city via built-in smog-belt table fallback', {
      cityHash: hashForLog(cityName)
    });
    geocodeCache.set(normalized, builtin);
    return { status: 'ok', location: builtin, source: 'builtin_table' };
  }

  return external;
}
