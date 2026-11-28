import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { geocodeCity } from '../../src/services/geocode.js';
import { getAirQuality } from '../../src/services/airQuality.js';
import { geocodeCache, aqiCache } from '../../src/services/cache.js';
import { env } from '../../src/config/env.js';
import {
  truncate,
  stripControlCharacters,
  escapeHtml,
  stripHtmlTags,
  hashForLog
} from '../../src/utils/sanitize.js';
import { getEnv } from '../../src/config/env.js';

describe('Services: Geocoding & AirQuality with Mock Network', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    geocodeCache.clear();
    aqiCache.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('geocodeCity handles null or invalid city string', async () => {
    expect(await geocodeCity(null)).toBeNull();
    expect(await geocodeCity('')).toBeNull();
    expect(await geocodeCity(123)).toBeNull();
  });

  test('geocodeCity succeeds with Open-Meteo mock fetch', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            latitude: 28.6139,
            longitude: 77.209,
            name: 'New Delhi',
            admin1: 'Delhi',
            country: 'India'
          }
        ]
      })
    });

    const result = await geocodeCity('New Delhi');
    expect(result).toBeDefined();
    expect(result.latitude).toBe(28.6139);
    expect(result.formattedAddress).toBe('New Delhi, Delhi, India');

    // Second call should come from cache
    const cached = await geocodeCity('New Delhi');
    expect(cached).toEqual(result);
  });

  test('geocodeCity succeeds with Google Maps API when key is configured', async () => {
    env.GOOGLE_MAPS_API_KEY = 'mock-google-maps-key';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            geometry: { location: { lat: 12.9716, lng: 77.5946 } },
            address_components: [{ long_name: 'Bengaluru' }],
            formatted_address: 'Bengaluru, Karnataka, India'
          }
        ]
      })
    });

    const result = await geocodeCity('Bengaluru');
    expect(result).toBeDefined();
    expect(result.latitude).toBe(12.9716);
    expect(result.formattedAddress).toBe('Bengaluru, Karnataka, India');

    env.GOOGLE_MAPS_API_KEY = undefined;
  });

  test('geocodeCity falls back gracefully on network error', async () => {
    global.fetch = jest.fn().mockRejectedValueOnce(new Error('Network offline'));
    const result = await geocodeCity('OfflineTown');
    expect(result).toBeNull();
  });

  test('getAirQuality fetches live CAMS air data via mock fetch', async () => {
    // 1st fetch: geocode
    // 2nd fetch: air quality
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [{ latitude: 28.6, longitude: 77.2, name: 'Delhi', country: 'India' }]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            us_aqi: 215.4,
            pm2_5: 98.2,
            pm10: 172.0
          }
        })
      });

    const reading = await getAirQuality('Delhi');
    expect(reading.aqi).toBe(215);
    expect(reading.pm25).toBe(98.2);
    expect(reading.sample).toBe(false);
    expect(reading.source).toBe('open-meteo-cams');
  });

  test('getAirQuality falls back to sample data if air quality HTTP request fails', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [{ latitude: 28.6, longitude: 77.2, name: 'Delhi', country: 'India' }]
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503
      });

    const reading = await getAirQuality('Delhi');
    expect(reading.sample).toBe(true);
    expect(reading.aqi).toBe(268);
  });
});

describe('Utils: Sanitize and Logger Unit Tests', () => {
  test('truncate limits long strings and preserves short ones', () => {
    expect(truncate('short', 10)).toBe('short');
    expect(truncate('very long string exceeding maximum allowed character limit', 10)).toBe(
      'very long '
    );
    expect(truncate(null)).toBe('');
    expect(truncate(123)).toBe('');
  });

  test('hashForLog handles empty strings safely', () => {
    expect(hashForLog('')).toBe('empty');
    expect(hashForLog(null)).toBe('empty');
    expect(hashForLog('Delhi')).toHaveLength(10);
  });

  test('stripControlCharacters and escapeHtml edge cases', () => {
    expect(stripControlCharacters(null)).toBe('');
    expect(escapeHtml(null)).toBe('');
    expect(stripHtmlTags(null)).toBe('');
  });

  test('getEnv throws error on invalid config', () => {
    expect(() => getEnv({ PORT: 'invalid-port' })).toThrow('Invalid environment configuration');
  });
});
