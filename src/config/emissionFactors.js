/**
 * Emission factors in kg CO2e per passenger-km.
 *
 * Sources:
 * - UK DEFRA / BEIS Greenhouse gas reporting: conversion factors 2023.
 * - Central Pollution Control Board (CPCB) India: Emission factor database for transport sector.
 * - India GHG Program / WRI India: Urban passenger transit emission factors.
 */

export const EMISSION_FACTORS = {
  // Average occupancy single-passenger petrol/diesel car ~ 170 g CO2e/km
  car: 0.17,
  // 2-wheeler 100-150cc scooter / motorcycle ~ 70 g CO2e/km
  bike: 0.07,
  // Auto-rickshaw (CNG / 4-stroke petrol) ~ 90 g CO2e/km
  auto: 0.09,
  // City bus (average occupancy 30-40 passengers) ~ 80 g CO2e/km
  bus: 0.08,
  // Urban electric metro rail (grid-average India) ~ 30 g CO2e/km
  metro: 0.03,
  // Active transport (zero operational emissions)
  walk: 0.0
};

export const MODE_LABELS = {
  car: 'car',
  bike: 'motorbike',
  auto: 'auto-rickshaw',
  bus: 'bus',
  metro: 'metro',
  walk: 'walking or cycling'
};

/**
 * Weekly commute distance calculation (5 working days, round trip)
 * @param {number} oneWayKm
 * @returns {number}
 */
export function weeklyCommuteKm(oneWayKm) {
  const km = Math.max(0, Number(oneWayKm) || 0);
  return km * 2 * 5;
}
