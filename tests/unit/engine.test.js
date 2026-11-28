import { describe, test, expect } from '@jest/globals';
import {
  isSensitive,
  getBandIndex,
  getBandDetails,
  getEffectiveLevel
} from '../../src/engine/aqiBands.js';
import { generateDayPlan } from '../../src/engine/dayPlan.js';
import { generateIndoorTips } from '../../src/engine/indoorTips.js';
import { generateSwapTips } from '../../src/engine/swapTips.js';
import {
  calculateCigaretteExposure,
  calculateImpactSummary,
  IMPACT_DISCLOSURES
} from '../../src/engine/impact.js';
import {
  EMISSION_FACTORS,
  MODE_LABELS,
  weeklyCommuteKm
} from '../../src/config/emissionFactors.js';

describe('Engine: aqiBands boundaries and sensitive levels', () => {
  test('correctly identifies AQI band boundaries', () => {
    expect(getBandIndex(0)).toBe(0); // Good
    expect(getBandIndex(50)).toBe(0); // Good upper edge
    expect(getBandIndex(51)).toBe(1); // Moderate lower edge
    expect(getBandIndex(100)).toBe(1); // Moderate upper edge
    expect(getBandIndex(101)).toBe(2); // Sensitive lower edge
    expect(getBandIndex(150)).toBe(2); // Sensitive upper edge
    expect(getBandIndex(151)).toBe(3); // Unhealthy lower edge
    expect(getBandIndex(200)).toBe(3); // Unhealthy upper edge
    expect(getBandIndex(201)).toBe(4); // Very Unhealthy lower edge
    expect(getBandIndex(300)).toBe(4); // Very Unhealthy upper edge
    expect(getBandIndex(301)).toBe(5); // Hazardous
    expect(getBandIndex(600)).toBe(5); // Hazardous extreme
  });

  test('returns band metadata details', () => {
    const good = getBandDetails(45);
    expect(good.name).toBe('Good');
    expect(good.color).toBe('#2e7d32');

    const haz = getBandDetails(350);
    expect(haz.name).toBe('Hazardous');
    expect(haz.code).toBe('hazardous');
  });

  test('identifies sensitive household members', () => {
    expect(isSensitive(null)).toBe(false);
    expect(isSensitive({})).toBe(false);
    expect(isSensitive({ kids: true })).toBe(true);
    expect(isSensitive({ elders: true })).toBe(true);
    expect(isSensitive({ preg: true })).toBe(true);
    expect(isSensitive({ cond: true })).toBe(true);
    expect(isSensitive({ kids: false, elders: false })).toBe(false);
  });

  test('bumps effective level up by 1 for sensitive groups with clamp at 5', () => {
    // Non-sensitive: AQI 40 -> band 0 -> level 0
    expect(getEffectiveLevel(40, { kids: false })).toBe(0);
    // Sensitive: AQI 40 -> band 0 + 1 -> level 1
    expect(getEffectiveLevel(40, { kids: true })).toBe(1);
    // Sensitive at Moderate: AQI 80 -> band 1 + 1 -> level 2
    expect(getEffectiveLevel(80, { cond: true })).toBe(2);
    // Sensitive at Hazardous: AQI 450 -> band 5 + 1 -> clamped to 5
    expect(getEffectiveLevel(450, { elders: true })).toBe(5);
  });
});

describe('Engine: dayPlan slots generation', () => {
  test('generates all 5 daily time slots for low AQI', () => {
    const plan = generateDayPlan(40, { purifier: false });
    expect(plan).toHaveLength(5);
    expect(plan.map((s) => s.title)).toEqual([
      'Early morning',
      'School and commute',
      'Midday',
      'Evening',
      'Night'
    ]);
    expect(plan[0].text).toContain('A fine time for a walk');
    expect(plan[1].text).toBe('Normal routine.');
    expect(plan[4].text).toContain('DIY box-fan filter');
  });

  test('adjusts time slots for high smog levels (>= level 3)', () => {
    const plan = generateDayPlan(180, { kids: true, purifier: true });
    // AQI 180 (band 3) + sensitive bump = level 4
    expect(plan[0].text).toContain('Smog is often heaviest now');
    expect(plan[1].text).toContain('Send children in a well-fitted N95 or FFP2 mask');
    expect(plan[2].text).toContain('Usually the cleanest window');
    expect(plan[3].text).toContain('Air worsens again as it cools');
    expect(plan[4].text).toContain('Run the purifier in the bedroom with the door closed');
  });

  test('sets intermediate commute advice at level 2', () => {
    const plan = generateDayPlan(120, {}); // band 2
    expect(plan[1].text).toContain('choose back roads over main roads');
  });
});

describe('Engine: indoorTips recommendations', () => {
  test('suggests box-fan filter when household has no purifier', () => {
    const tips = generateIndoorTips(250, { purifier: false, fuel: 'lpg' });
    const titles = tips.map((t) => t.title);
    expect(titles).toContain('Build a low-cost box-fan filter');
    expect(titles).not.toContain('Get the most from your purifier');
  });

  test('suggests purifier optimization when purifier is present', () => {
    const tips = generateIndoorTips(250, { purifier: true, fuel: 'lpg' });
    const titles = tips.map((t) => t.title);
    expect(titles).toContain('Get the most from your purifier');
    expect(titles).not.toContain('Build a low-cost box-fan filter');
  });

  test('includes biomass stove switch advice for biomass fuel users', () => {
    const tips = generateIndoorTips(200, { fuel: 'biomass' });
    const titles = tips.map((t) => t.title);
    expect(titles).toContain('Switch cooking from wood or coal to LPG or induction');
  });

  test('includes clean room advice for sensitive households', () => {
    const tips = generateIndoorTips(150, { kids: true });
    const titles = tips.map((t) => t.title);
    expect(titles).toContain('Keep a ‘clean room’ for sensitive family members');
  });

  test('always includes houseplants reality check and smoke stoppage', () => {
    const tips = generateIndoorTips(100, {});
    const titles = tips.map((t) => t.title);
    expect(titles).toContain('Plants help your mood, not your air');
    expect(titles).toContain('Stop making indoor smoke');
  });
});

describe('Engine: swapTips calculations and filtering', () => {
  test('calculates correct commute CO2 savings for car to metro', () => {
    // Car (0.17) to Metro (0.03): diff = 0.14 kg CO2e/km
    // 10 km one-way = 10 * 2 * 5 = 100 km/week
    // Total saving = 0.14 * 100 = 14.0 kg CO2
    const swaps = generateSwapTips(200, { mode: 'car', km: 10, fuel: 'lpg' });
    const metroSwap = swaps.find((s) => s.title.includes('metro'));
    expect(metroSwap).toBeDefined();
    expect(metroSwap.impact).toContain('14.0 kg CO₂ less per week');
    expect(metroSwap.co2SavedKg).toBe(14.0);
  });

  test('suppresses walk/cycle alternative if one-way distance > 5 km', () => {
    const swaps = generateSwapTips(200, { mode: 'car', km: 12, fuel: 'lpg' });
    const walkSwap = swaps.find((s) => s.title.includes('walking'));
    expect(walkSwap).toBeUndefined();
  });

  test('includes walking alternative if distance <= 5 km', () => {
    // Car (0.17) to Walk (0): diff = 0.17 * (3 * 2 * 5) = 5.1 kg
    const swaps = generateSwapTips(200, { mode: 'car', km: 3, fuel: 'lpg' });
    const walkSwap = swaps.find((s) => s.title.includes('walking'));
    expect(walkSwap).toBeDefined();
    expect(walkSwap.co2SavedKg).toBe(5.1);
  });

  test('suppresses swaps with zero or negative savings', () => {
    // User already takes the metro (0.03). Bus is 0.08, Car is 0.17.
    // Switching to bus or car would increase emissions; only walk would save, but distance is 10km so walk is suppressed.
    const swaps = generateSwapTips(100, { mode: 'metro', km: 10, fuel: 'induction' });
    const transitSwaps = swaps.filter((s) => s.title.startsWith('Switch some'));
    expect(transitSwaps).toHaveLength(0);
  });

  test('suggests induction hob for LPG fuel users', () => {
    const swaps = generateSwapTips(150, { mode: 'metro', km: 5, fuel: 'lpg' });
    const inductionSwap = swaps.find((s) => s.title.includes('induction'));
    expect(inductionSwap).toBeDefined();
  });
});

describe('Engine: impact and disclosures calculations', () => {
  test('calculates Berkeley Earth cigarette equivalent with proper pluralization', () => {
    expect(calculateCigaretteExposure(null)).toBe('');
    expect(calculateCigaretteExposure(undefined)).toBe('');
    expect(calculateCigaretteExposure(-5)).toBe('');

    // 22 ug/m3 -> 1.0 cigarette (singular)
    expect(calculateCigaretteExposure(22)).toBe(
      'Breathing today’s fine-particle level all day is roughly like smoking 1.0 cigarette (rule-of-thumb estimate)'
    );

    // 110 ug/m3 -> 5.0 cigarettes (plural)
    expect(calculateCigaretteExposure(110)).toBe(
      'Breathing today’s fine-particle level all day is roughly like smoking 5.0 cigarettes (rule-of-thumb estimate)'
    );
  });

  test('generates comprehensive impact summary', () => {
    const mockSwaps = [{ co2SavedKg: 14.0 }, { co2SavedKg: 8.5 }];
    const summary = calculateImpactSummary(132, mockSwaps);

    expect(summary.pm25).toBe(132);
    expect(summary.cigaretteEquivalent).toBe(6.0); // 132 / 22 = 6.0
    expect(summary.potentialWeeklyCo2SavedKg).toBe(22.5);
    expect(summary.purifierReductionPercent).toBe(50);
  });

  test('contains complete impact disclosures and methodology references', () => {
    expect(IMPACT_DISCLOSURES.cigarette.source).toContain('Berkeley Earth');
    expect(IMPACT_DISCLOSURES.commuteCo2.source).toContain('DEFRA');
    expect(IMPACT_DISCLOSURES.indoorFiltration.source).toContain('ASHRAE');
  });
});

describe('Config: emission factors and distances', () => {
  test('weeklyCommuteKm computes roundtrip 5 work days', () => {
    expect(weeklyCommuteKm(0)).toBe(0);
    expect(weeklyCommuteKm(10)).toBe(100);
    expect(weeklyCommuteKm(-5)).toBe(0);
  });

  test('emission factors are consistent with sources', () => {
    expect(EMISSION_FACTORS.car).toBe(0.17);
    expect(EMISSION_FACTORS.bike).toBe(0.07);
    expect(EMISSION_FACTORS.auto).toBe(0.09);
    expect(EMISSION_FACTORS.bus).toBe(0.08);
    expect(EMISSION_FACTORS.metro).toBe(0.03);
    expect(EMISSION_FACTORS.walk).toBe(0.0);
    expect(MODE_LABELS.car).toBe('car');
  });
});
