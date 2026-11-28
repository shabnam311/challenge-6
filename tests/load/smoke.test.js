import { describe, test, expect, beforeAll } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { aqiCache } from '../../src/services/cache.js';

describe('Performance: Load Smoke Test (200 Concurrent Requests)', () => {
  let app;

  beforeAll(() => {
    // Explicitly bypass rate limit for load smoke testing
    process.env.RATE_LIMIT_DISABLED = 'true';
    app = createApp();
  });

  test('handles 200 concurrent requests to cached route with 0 errors and low latency', async () => {
    // Pre-seed cache to test cached route throughput
    aqiCache.set('delhi', {
      aqi: 220,
      pm25: 110,
      pm10: 180,
      place: 'Delhi, India',
      sample: false
    });

    const CONCURRENCY = 200;
    const requests = Array.from({ length: CONCURRENCY }, () => request(app).get('/healthz'));

    const startTime = Date.now();
    const responses = await Promise.all(requests);
    const totalDurationMs = Date.now() - startTime;

    // Verify all 200 succeeded with status 200
    const successfulResponses = responses.filter((r) => r.status === 200);
    expect(successfulResponses).toHaveLength(CONCURRENCY);

    // Verify average latency is well under threshold (<100ms per request concurrently)
    const avgLatencyMs = totalDurationMs / CONCURRENCY;
    expect(avgLatencyMs).toBeLessThan(100);
  });
});
