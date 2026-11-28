import { isSensitive } from './aqiBands.js';

/**
 * Generate actionable indoor air quality recommendations.
 * Pure function: deterministic based on AQI and household parameters.
 *
 * @param {number} aqi - US AQI numeric value
 * @param {Object} profile - Household profile
 * @param {boolean} [profile.purifier] - Whether the household owns a purifier
 * @param {string} [profile.fuel] - Cooking fuel type ('lpg', 'induction', 'biomass')
 * @returns {Array<{title: string, why: string, impact: string, t: string, w: string, i: string}>}
 */
export function generateIndoorTips(aqi, profile = {}) {
  const tips = [];

  // Ventilation timing
  tips.push({
    title: 'Close windows during peak smog, ventilate at the cleanest hour',
    why: 'Outdoor particles drift in through gaps. A short midday airing swaps stale indoor air without letting much smog in.',
    impact:
      'Can cut indoor fine-particle levels by roughly a third to a half compared with leaving windows open all day.',
    t: 'Close windows during peak smog, ventilate at the cleanest hour',
    w: 'Outdoor particles drift in through gaps. A short midday airing swaps stale indoor air without letting much smog in.',
    i: 'Can cut indoor fine-particle levels by roughly a third to a half compared with leaving windows open all day.'
  });

  // Purifier or Corsi-Rosenthal box fan
  if (!profile.purifier) {
    tips.push({
      title: 'Build a low-cost box-fan filter',
      why: 'Tape a MERV-13 or HEPA filter to the front of a standard box fan. Researchers report it cleans room air close to commercial purifiers at a fraction of the price.',
      impact:
        'Typically about ₹2,000 to build. Place it in the bedroom or the room where the family spends most time.',
      t: 'Build a low-cost box-fan filter',
      w: 'Tape a MERV-13 or HEPA filter to the front of a standard box fan. Researchers report it cleans room air close to commercial purifiers at a fraction of the price.',
      i: 'Typically about ₹2,000 to build. Place it in the bedroom or the room where the family spends most time.'
    });
  } else {
    tips.push({
      title: 'Get the most from your purifier',
      why: 'Keep it away from walls, run it on a higher setting when the AQI is above 150, and replace filters on schedule. A clogged filter cleans very little.',
      impact:
        'A correctly sized purifier can reduce indoor PM2.5 by well over half in a closed room.',
      t: 'Get the most from your purifier',
      w: 'Keep it away from walls, run it on a higher setting when the AQI is above 150, and replace filters on schedule. A clogged filter cleans very little.',
      i: 'A correctly sized purifier can reduce indoor PM2.5 by well over half in a closed room.'
    });
  }

  // Source control
  tips.push({
    title: 'Stop making indoor smoke',
    why: 'Skip incense, mosquito coils and candles on bad days. Use the kitchen chimney or open a small window while cooking, and mop rather than dry-sweep.',
    impact: 'Indoor sources can add as much fine particulate as a heavy-traffic street.',
    t: 'Stop making indoor smoke',
    w: 'Skip incense, mosquito coils and candles on bad days. Use the kitchen chimney or open a small window while cooking, and mop rather than dry-sweep.',
    i: 'Indoor sources can add as much fine particulate as a heavy-traffic street.'
  });

  // Biomass fuel transition
  if (profile.fuel === 'biomass') {
    tips.push({
      title: 'Switch cooking from wood or coal to LPG or induction',
      why: 'Biomass stoves are one of the largest sources of household particles, and women and children breathe most of it.',
      impact: 'Often the single biggest cut in your family’s daily exposure.',
      t: 'Switch cooking from wood or coal to LPG or induction',
      w: 'Biomass stoves are one of the largest sources of household particles, and women and children breathe most of it.',
      i: 'Often the single biggest cut in your family’s daily exposure.'
    });
  }

  // Vulnerable group clean room
  if (isSensitive(profile)) {
    tips.push({
      title: 'Keep a ‘clean room’ for sensitive family members',
      why: 'Choose one room, seal gaps, run a purifier and keep it free of smoke and dust.',
      impact: 'Gives children, elders or anyone with asthma a reliable safe space.',
      t: 'Keep a ‘clean room’ for sensitive family members',
      w: 'Choose one room, seal gaps, run a purifier and keep it free of smoke and dust.',
      i: 'Gives children, elders or anyone with asthma a reliable safe space.'
    });
  }

  // Plants reality check
  tips.push({
    title: 'Plants help your mood, not your air',
    why: 'Houseplants remove very little pollution at normal room sizes, so don’t rely on them. Filtration and source control work far better.',
    impact: 'Save your money for a filter.',
    t: 'Plants help your mood, not your air',
    w: 'Houseplants remove very little pollution at normal room sizes, so don’t rely on them. Filtration and source control work far better.',
    i: 'Save your money for a filter.'
  });

  return tips;
}
