import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { generateCalendarReminderUrl } from '../../src/services/calendar.js';
import { logger } from '../../src/utils/logger.js';
import { getBandIndex, getBandDetails, getEffectiveLevel } from '../../src/engine/aqiBands.js';
import { generateSwapTips } from '../../src/engine/swapTips.js';
import { calculateImpactSummary } from '../../src/engine/impact.js';

describe('Branches & Edge Coverage Booster', () => {
  const app = createApp();

  test('generateCalendarReminderUrl covers default arguments', () => {
    const url1 = generateCalendarReminderUrl();
    expect(url1).toContain('calendar.google.com');
    expect(url1).toContain('your');

    const url2 = generateCalendarReminderUrl({ city: 'Pune', appUrl: 'https://test.app' });
    expect(url2).toContain('Pune');
    expect(url2).toContain('https%3A%2F%2Ftest.app');
  });

  test('logger methods debug, info, warn, error', () => {
    logger.debug('debug trace');
    logger.info('info trace');
    logger.warn('warn trace');
    logger.error('error trace', { test: true });
    expect(true).toBe(true);
  });

  test('getBandIndex edge case exceeding maximum', () => {
    expect(getBandIndex(9999)).toBe(5);
    expect(getBandDetails(9999).code).toBe('hazardous');
    expect(getEffectiveLevel(-10)).toBe(0);
  });

  test('generateSwapTips covers carpool branch and distance suppression branches', () => {
    // Motorbike mode
    const bikeSwaps = generateSwapTips(150, { mode: 'bike', km: 2, fuel: 'induction' });
    expect(bikeSwaps.some((s) => s.title.includes('Share rides'))).toBe(true);

    // Car mode with km=0
    const zeroKmSwaps = generateSwapTips(150, { mode: 'car', km: 0, fuel: 'lpg' });
    expect(zeroKmSwaps.length).toBeGreaterThan(0);
  });

  test('calculateImpactSummary with null and invalid values', () => {
    const summaryNull = calculateImpactSummary(null);
    expect(summaryNull.pm25).toBeNull();
    expect(summaryNull.cigaretteEquivalent).toBe(0);

    const summaryNaN = calculateImpactSummary('invalid');
    expect(summaryNaN.cigaretteEquivalent).toBe(0);

    const summaryNeg = calculateImpactSummary(-10);
    expect(summaryNeg.cigaretteEquivalent).toBe(0);
  });

  test('POST /api/plan returns 400 when neither city nor reading is provided', async () => {
    const res = await request(app)
      .post('/api/plan')
      .send({
        profile: { kids: true },
        useAi: false
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Either city or reading must be provided');
  });

  test('GET /api/calendar-link handles missing city query gracefully', async () => {
    const res = await request(app).get('/api/calendar-link');
    expect(res.status).toBe(200);
    expect(res.body.url).toContain('your');
  });
});
