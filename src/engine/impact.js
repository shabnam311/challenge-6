import { CIGARETTE_EQUIVALENT_FACTOR } from '../config/constants.js';

/**
 * Calculate the cigarette-equivalent exposure line for a given 24h PM2.5 concentration.
 * Rule of thumb: ~22 ug/m3 PM2.5 over 24 hours approximates the inhaled particulate mass of 1 cigarette.
 * Reference: Berkeley Earth (Muller & Muller, 2015).
 *
 * @param {number|null|undefined} pm25 - Fine particulate matter concentration in ug/m3
 * @returns {string} Human-readable cigarette exposure line with correct pluralization
 */
export function calculateCigaretteExposure(pm25) {
  if (pm25 == null || isNaN(Number(pm25)) || Number(pm25) < 0) {
    return '';
  }

  const value = Number(pm25);
  const cigarettes = value / CIGARETTE_EQUIVALENT_FACTOR;
  const formatted = cigarettes.toFixed(1);
  const plural = cigarettes >= 1.5 ? 'cigarettes' : 'cigarette';

  return `Breathing today’s fine-particle level all day is roughly like smoking ${formatted} ${plural} (rule-of-thumb estimate)`;
}

/**
 * Return numerical calculations object summarizing estimated savings and exposure
 *
 * @param {number|null} pm25
 * @param {Array<Object>} swaps
 * @returns {Object} Structured metrics
 */
export function calculateImpactSummary(pm25, swaps = []) {
  const cigarettes =
    pm25 != null && !isNaN(Number(pm25)) && Number(pm25) >= 0
      ? Number((Number(pm25) / CIGARETTE_EQUIVALENT_FACTOR).toFixed(1))
      : 0;

  const totalCo2SavedKg = swaps.reduce((acc, tip) => {
    return acc + (tip.co2SavedKg ? Number(tip.co2SavedKg) : 0);
  }, 0);

  return {
    pm25: pm25 != null ? Number(pm25) : null,
    cigaretteEquivalent: cigarettes,
    potentialWeeklyCo2SavedKg: Number(totalCo2SavedKg.toFixed(1)),
    purifierReductionPercent: 50, // 50-80% in closed room
    boxFanReductionPercent: 40 // 40-70% with MERV-13 filter
  };
}

/**
 * Methodological disclosures explaining how each impact metric was derived.
 */
export const IMPACT_DISCLOSURES = {
  cigarette: {
    title: 'Cigarette Equivalence',
    formula: 'PM2.5 (µg/m³, 24 h) / 22',
    source:
      'Berkeley Earth (Muller & Muller, 2015). One cigarette corresponds to roughly 22 µg/m³ of PM2.5 inhaled over 24 hours. This is an approximate rule-of-thumb for particulate mass, not chemical equivalence.'
  },
  commuteCo2: {
    title: 'Commute Emissions Savings',
    formula:
      '(Current mode factor - Alternative mode factor) × (One-way km × 2 trips/day × 5 work days/week)',
    source:
      'UK DEFRA / India GHG Program conversion factors (Car: 0.17, Auto: 0.09, Bus: 0.08, Bike: 0.07, Metro: 0.03, Walk/Cycle: 0.0 kg CO₂e/pkm).'
  },
  indoorFiltration: {
    title: 'Indoor PM2.5 Reduction',
    formula:
      'Air cleaner Clean Air Delivery Rate (CADR) relative to room volume + natural air changes/hour',
    source:
      'ASHRAE / EPA guidelines & Corsi-Rosenthal Box published efficacy studies (approx 50–80% particulate drop in sealed room).'
  }
};
