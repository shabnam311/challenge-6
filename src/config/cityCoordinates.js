import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const citiesFilePath = path.join(__dirname, '../data/cities.json');

/**
 * Built-in coordinate table for major Indian smog-belt and metropolitan cities.
 * Serves as an immediate, resilient zero-network fallback when external geocoding
 * services (Open-Meteo or Google Maps) are blocked, rate-limited, or offline.
 */
export const BUILTIN_CITIES = JSON.parse(readFileSync(citiesFilePath, 'utf-8'));

/**
 * Lookup coordinates for a city name case-insensitively.
 *
 * @param {string} cityName
 * @returns {{latitude: number, longitude: number, name: string, formattedAddress: string}|null}
 */
export function lookupBuiltinCity(cityName) {
  if (!cityName || typeof cityName !== 'string') return null;
  const key = cityName.trim().toLowerCase();
  return BUILTIN_CITIES[key] || null;
}
