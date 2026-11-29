import { isSensitive } from './aqiBands.js';

/**
 * Rule definitions for indoor air quality tips.
 */
const INDOOR_RULES = [
  {
    when: () => true,
    tip: {
      title: 'Close windows during peak smog, ventilate at the cleanest hour',
      why: 'Outdoor particles drift in through gaps. A short midday airing swaps stale indoor air without letting much smog in.',
      impact:
        'Can cut indoor fine-particle levels by roughly a third to a half compared with leaving windows open all day.'
    }
  },
  {
    when: (profile) => !profile.purifier,
    tip: {
      title: 'Build a low-cost box-fan filter',
      why: 'Tape a MERV-13 or HEPA filter to the front of a standard box fan. Researchers report it cleans room air close to commercial purifiers at a fraction of the price.',
      impact:
        'Typically about ₹2,000 to build. Place it in the bedroom or the room where the family spends most time.'
    }
  },
  {
    when: (profile) => Boolean(profile.purifier),
    tip: {
      title: 'Get the most from your purifier',
      why: 'Keep it away from walls, run it on a higher setting when the AQI is above 150, and replace filters on schedule. A clogged filter cleans very little.',
      impact:
        'A correctly sized purifier can reduce indoor PM2.5 by well over half in a closed room.'
    }
  },
  {
    when: () => true,
    tip: {
      title: 'Stop making indoor smoke',
      why: 'Skip incense, mosquito coils and candles on bad days. Use the kitchen chimney or open a small window while cooking, and mop rather than dry-sweep.',
      impact: 'Indoor sources can add as much fine particulate as a heavy-traffic street.'
    }
  },
  {
    when: (profile) => profile.fuel === 'biomass',
    tip: {
      title: 'Switch cooking from wood or coal to LPG or induction',
      why: 'Biomass stoves are one of the largest sources of household particles, and women and children breathe most of it.',
      impact: 'Often the single biggest cut in your family’s daily exposure.'
    }
  },
  {
    when: (profile) => isSensitive(profile),
    tip: {
      title: 'Keep a ‘clean room’ for sensitive family members',
      why: 'Choose one room, seal gaps, run a purifier and keep it free of smoke and dust.',
      impact: 'Gives children, elders or anyone with asthma a reliable safe space.'
    }
  },
  {
    when: () => true,
    tip: {
      title: 'Plants help your mood, not your air',
      why: 'Houseplants remove very little pollution at normal room sizes, so don’t rely on them. Filtration and source control work far better.',
      impact: 'Save your money for a filter.'
    }
  }
];

/**
 * Generate actionable indoor air quality recommendations.
 * Pure function: deterministic based on AQI and household parameters.
 *
 * @param {number} _aqi - US AQI numeric value
 * @param {Object} [profile={}] - Household profile
 * @returns {Array<{title: string, why: string, impact: string, t: string, w: string, i: string}>}
 */
export function generateIndoorTips(_aqi, profile = {}) {
  return INDOOR_RULES.filter((rule) => rule.when(profile)).map(({ tip }) => ({
    title: tip.title,
    why: tip.why,
    impact: tip.impact,
    t: tip.title,
    w: tip.why,
    i: tip.impact
  }));
}
