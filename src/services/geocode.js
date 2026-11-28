import { geocodeCache } from './cache.js';
import { TIMEOUTS } from '../config/constants.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { hashForLog } from '../utils/sanitize.js';

/**
 * Geocode a city string to geographic coordinates.
 * Checks memory LRU cache first. Uses Google Maps Geocoding API if key configured,
 * otherwise falls back to Open-Meteo Geocoding API.
 *
 * @param {string} cityName - Name of the city to look up
 * @returns {Promise<{latitude: number, longitude: number, name: string, formattedAddress: string}|null>}
 */
export async function geocodeCity(cityName) {
  if (!cityName || typeof cityName !== 'string') return null;

  const normalized = cityName.trim().toLowerCase();
  const cached = geocodeCache.get(normalized);
  if (cached) {
    return cached;
  }

  // Option 1: Google Maps Geocoding API if key is present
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
          return result;
        }
      }
    } catch (err) {
      logger.warn('Google Maps Geocoding failed, falling back to Open-Meteo', {
        cityHash: hashForLog(cityName),
        error: err.message
      });
    }
  }

  // Option 2: Open-Meteo Geocoding API
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(
      cityName
    )}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUTS.FETCH_MS);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!data.results || data.results.length === 0) {
      return null;
    }

    const first = data.results[0];
    const placeParts = [first.name, first.admin1, first.country].filter(Boolean);
    const result = {
      latitude: first.latitude,
      longitude: first.longitude,
      name: first.name,
      formattedAddress: placeParts.join(', ')
    };

    geocodeCache.set(normalized, result);
    return result;
  } catch (err) {
    logger.warn('Open-Meteo Geocoding error', {
      cityHash: hashForLog(cityName),
      error: err.message
    });
    return null;
  }
}
