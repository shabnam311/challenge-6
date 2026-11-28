import { geocodeCache } from './cache.js';
import { TIMEOUTS } from '../config/constants.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';
import { lookupBuiltinCity } from '../config/cityCoordinates.js';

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

  // Check 1: Google Maps Geocoding API if key is present
  if (env.GOOGLE_MAPS_API_KEY) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        cityName
      )}&key=${env.GOOGLE_MAPS_API_KEY}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUTS.FETCH_MS);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data.results && data.results.length > 0) {
          const first = data.results[0];
          const result = {
            latitude: first.geometry.location.lat,
            longitude: first.geometry.location.lng,
            name: first.address_components?.[0]?.long_name || cityName,
            formattedAddress: first.formatted_address || cityName
          };
          geocodeCache.set(normalized, result);
          return { status: 'ok', location: result, source: 'google_maps' };
        } else if (data.status === 'ZERO_RESULTS') {
          // If Google Maps says 0 results, check built-in fallback before declaring not_found
          const builtin = lookupBuiltinCity(cityName);
          if (builtin) {
            geocodeCache.set(normalized, builtin);
            return { status: 'ok', location: builtin, source: 'builtin_table' };
          }
          return { status: 'not_found', location: null };
        }
      }
    } catch (err) {
      logger.warn('Google Maps Geocoding failed, falling back to Open-Meteo or built-in', {
        cityHash: hashForLog(cityName),
        error: err.message
      });
    }
  }

  // Check 2: Open-Meteo Geocoding API
  let openMeteoReachable = true;
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(
      cityName
    )}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUTS.FETCH_MS);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) {
      openMeteoReachable = false;
    } else {
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const first = data.results[0];
        const placeParts = [first.name, first.admin1, first.country].filter(Boolean);
        const result = {
          latitude: first.latitude,
          longitude: first.longitude,
          name: first.name,
          formattedAddress: placeParts.join(', ')
        };

        geocodeCache.set(normalized, result);
        return { status: 'ok', location: result, source: 'open_meteo' };
      }

      // Reached Open-Meteo, but 0 results found
      // Check built-in cities table before confirming not found
      const builtin = lookupBuiltinCity(cityName);
      if (builtin) {
        geocodeCache.set(normalized, builtin);
        return { status: 'ok', location: builtin, source: 'builtin_table' };
      }
      return { status: 'not_found', location: null };
    }
  } catch (err) {
    openMeteoReachable = false;
    logger.warn('Open-Meteo Geocoding network error, checking built-in table', {
      cityHash: hashForLog(cityName),
      error: err.message
    });
  }

  // Check 3: Built-in Cities Table Fallback (for offline or geocoder outage)
  const builtin = lookupBuiltinCity(cityName);
  if (builtin) {
    logger.info('Resolved city via built-in smog-belt table fallback', {
      cityHash: hashForLog(cityName)
    });
    geocodeCache.set(normalized, builtin);
    return { status: 'ok', location: builtin, source: 'builtin_table' };
  }

  // If geocoder was unreachable and city is not in built-in table
  if (!openMeteoReachable) {
    return { status: 'unavailable', location: null };
  }

  return { status: 'not_found', location: null };
}
