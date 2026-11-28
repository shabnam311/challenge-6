import { EMISSION_FACTORS, MODE_LABELS, weeklyCommuteKm } from '../config/emissionFactors.js';

/**
 * Generate emission reduction swaps with calculated savings.
 * Suppresses any swap with zero or negative CO2 savings.
 *
 * @param {number} aqi - US AQI numeric value
 * @param {Object} profile - Household profile
 * @param {string} profile.mode - Commute mode ('car', 'bike', 'auto', 'bus', 'metro', 'walk')
 * @param {number} profile.km - One-way commute distance in km
 * @param {string} profile.fuel - Cooking fuel ('lpg', 'induction', 'biomass')
 * @returns {Array<{title: string, why: string, impact: string, t: string, w: string, i: string, co2SavedKg?: number}>}
 */
export function generateSwapTips(aqi, profile = {}) {
  const km = Math.max(0, Number(profile.km) || 0);
  const totalWeeklyKm = weeklyCommuteKm(km);
  const currentMode = profile.mode || 'car';
  const currentFactor = EMISSION_FACTORS[currentMode] ?? EMISSION_FACTORS.car;
  const currentLabel = MODE_LABELS[currentMode] || currentMode;

  const swaps = [];

  const alternatives = [
    { mode: 'metro', label: 'the metro' },
    { mode: 'bus', label: 'the bus' },
    { mode: 'walk', label: 'walking or cycling' }
  ];

  alternatives.forEach(({ mode, label }) => {
    if (mode === currentMode) return;
    // Walk/cycle is unrealistic if one-way distance > 5 km
    if (mode === 'walk' && km > 5) return;

    const altFactor = EMISSION_FACTORS[mode] ?? 0;
    const savingPerKm = currentFactor - altFactor;

    // Suppress zero or negative savings
    if (savingPerKm <= 0) return;

    const weeklySaveKg = savingPerKm * totalWeeklyKm;

    // Minimum threshold of 0.4 kg to be actionable
    if (weeklySaveKg > 0.4) {
      const formattedSave = weeklySaveKg.toFixed(1);
      const title = `Switch some ${currentLabel} trips to ${label}`;
      const why =
        'Fewer petrol and diesel vehicles on the road means less exhaust at street level, which is where your children walk.';
      const impact = `About ${formattedSave} kg CO₂ less per week on your ${km} km commute (rounded estimate).`;

      swaps.push({
        title,
        why,
        impact,
        t: title,
        w: why,
        i: impact,
        co2SavedKg: Number(formattedSave)
      });
    }
  });

  // Carpooling / ride combining for private motor vehicles
  if (currentMode === 'car' || currentMode === 'bike') {
    const title = 'Share rides and combine errands';
    const why =
      'One full car replaces several half-empty ones, and a single longer trip emits less than several cold starts.';
    const impact = 'Carpooling with one other person halves your per-person commute emissions.';
    swaps.push({
      title,
      why,
      impact,
      t: title,
      w: why,
      i: impact
    });
  }

  // Neighborhood burning prevention
  swaps.push({
    title: 'Never burn leaves, garbage or plastic',
    why: 'Open burning releases fine particles and toxic gases at ground level in your own neighbourhood.',
    impact: 'A single backyard fire can raise nearby PM2.5 several times over for hours.',
    t: 'Never burn leaves, garbage or plastic',
    w: 'Open burning releases fine particles and toxic gases at ground level in your own neighbourhood.',
    i: 'A single backyard fire can raise nearby PM2.5 several times over for hours.'
  });

  // Winter heating swap
  swaps.push({
    title: 'Use layers and a blanket instead of coal or wood heaters',
    why: 'Winter heating with solid fuel is a major source of evening smog. Warm clothing and an electric heater cost less pollution.',
    impact: 'Keeps both your home and the street cleaner after dark.',
    t: 'Use layers and a blanket instead of coal or wood heaters',
    w: 'Use layers and a blanket instead of coal or wood heaters',
    i: 'Keeps both your home and the street cleaner after dark.'
  });

  // Cooking fuel swap
  if (profile.fuel === 'lpg') {
    const title = 'Try induction for one meal a day';
    const why = 'Cooking on an induction hob adds no combustion gases in your kitchen.';
    const impact =
      'Cuts kitchen nitrogen dioxide and is cheaper to run where electricity is clean or subsidised.';
    swaps.push({
      title,
      why,
      impact,
      t: title,
      w: why,
      i: impact
    });
  }

  return swaps;
}
