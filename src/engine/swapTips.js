import { EMISSION_FACTORS, MODE_LABELS, weeklyCommuteKm } from '../config/emissionFactors.js';

const COMMUTE_ALTERNATIVES = [
  { mode: 'metro', label: 'the metro' },
  { mode: 'bus', label: 'the bus' },
  { mode: 'walk', label: 'walking or cycling' }
];

const MIN_ACTIONABLE_CO2_KG = 0.4;
const MAX_WALK_CYCLE_KM = 5;

/**
 * Build commute mode substitution swaps based on commute distance.
 *
 * @param {number} km
 * @param {string} currentMode
 * @param {string} currentLabel
 * @param {number} currentFactor
 * @param {number} totalWeeklyKm
 * @returns {Array<Object>}
 */
function buildCommuteSwaps(km, currentMode, currentLabel, currentFactor, totalWeeklyKm) {
  const swaps = [];

  for (const { mode, label } of COMMUTE_ALTERNATIVES) {
    if (mode === currentMode) continue;
    if (mode === 'walk' && km > MAX_WALK_CYCLE_KM) continue;

    const altFactor = EMISSION_FACTORS[mode] ?? 0;
    const savingPerKm = currentFactor - altFactor;
    if (savingPerKm <= 0) continue;

    const weeklySaveKg = savingPerKm * totalWeeklyKm;
    if (weeklySaveKg > MIN_ACTIONABLE_CO2_KG) {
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
  }

  if (currentMode === 'car' || currentMode === 'bike') {
    const title = 'Share rides and combine errands';
    const why =
      'One full car replaces several half-empty ones, and a single longer trip emits less than several cold starts.';
    const impact = 'Carpooling with one other person halves your per-person commute emissions.';
    swaps.push({ title, why, impact, t: title, w: why, i: impact });
  }

  return swaps;
}

/**
 * Build community behavior swaps (burning prevention, seasonal heating).
 *
 * @returns {Array<Object>}
 */
function buildBehaviorSwaps() {
  return [
    {
      title: 'Never burn leaves, garbage or plastic',
      why: 'Open burning releases fine particles and toxic gases at ground level in your own neighbourhood.',
      impact: 'A single backyard fire can raise nearby PM2.5 several times over for hours.',
      t: 'Never burn leaves, garbage or plastic',
      w: 'Open burning releases fine particles and toxic gases at ground level in your own neighbourhood.',
      i: 'A single backyard fire can raise nearby PM2.5 several times over for hours.'
    },
    {
      title: 'Use layers and a blanket instead of coal or wood heaters',
      why: 'Winter heating with solid fuel is a major source of evening smog. Warm clothing and an electric heater cost less pollution.',
      impact: 'Keeps both your home and the street cleaner after dark.',
      t: 'Use layers and a blanket instead of coal or wood heaters',
      w: 'Use layers and a blanket instead of coal or wood heaters',
      i: 'Keeps both your home and the street cleaner after dark.'
    }
  ];
}

/**
 * Generate emission reduction swaps with calculated savings.
 *
 * @param {number} _aqi - US AQI numeric value
 * @param {Object} [profile={}] - Household profile
 * @returns {Array<{title: string, why: string, impact: string, t: string, w: string, i: string, co2SavedKg?: number}>}
 */
export function generateSwapTips(_aqi, profile = {}) {
  const km = Math.max(0, Number(profile.km) || 0);
  const totalWeeklyKm = weeklyCommuteKm(km);
  const currentMode = profile.mode || 'car';
  const currentFactor = EMISSION_FACTORS[currentMode] ?? EMISSION_FACTORS.car;
  const currentLabel = MODE_LABELS[currentMode] || currentMode;

  const swaps = [
    ...buildCommuteSwaps(km, currentMode, currentLabel, currentFactor, totalWeeklyKm),
    ...buildBehaviorSwaps()
  ];

  if (profile.fuel === 'lpg') {
    const title = 'Try induction for one meal a day';
    const why = 'Cooking on an induction hob adds no combustion gases in your kitchen.';
    const impact =
      'Cuts kitchen nitrogen dioxide and is cheaper to run where electricity is clean or subsidised.';
    swaps.push({ title, why, impact, t: title, w: why, i: impact });
  }

  return swaps;
}
