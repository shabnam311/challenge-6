/**
 * JSDoc Type Definitions for Clear Day
 * Enables full static type checking with zero build step via tsc --checkJs.
 */

/**
 * @typedef {Object} Profile
 * @property {string} [city] - City name
 * @property {boolean} [kids] - Whether household has children
 * @property {boolean} [elders] - Whether household has older adults
 * @property {boolean} [preg] - Whether anyone in household is pregnant
 * @property {boolean} [cond] - Whether anyone has respiratory/cardiovascular conditions
 * @property {'car'|'bike'|'auto'|'bus'|'metro'|'walk'} [mode] - Primary commute mode
 * @property {number} [km] - One-way daily commute distance
 * @property {'lpg'|'induction'|'biomass'} [fuel] - Cooking fuel
 * @property {boolean} [purifier] - Whether household owns an air purifier
 */

/**
 * @typedef {Object} AirReading
 * @property {number} aqi - US AQI numeric index
 * @property {number|null} [pm25] - PM2.5 concentration in ug/m3
 * @property {number|null} [pm10] - PM10 concentration in ug/m3
 * @property {string} place - Formatted location name
 * @property {boolean} sample - Whether data is offline sample telemetry
 * @property {boolean} [notFound] - Whether location could not be found
 * @property {string} [source] - Data provider origin
 * @property {string} [reason] - Diagnostic reason for status
 */

/**
 * @typedef {Object} Tip
 * @property {string} title - Short actionable title
 * @property {string} why - Scientific reasoning
 * @property {string} impact - Measured impact statement
 * @property {string} [t] - Alias for title
 * @property {string} [w] - Alias for why
 * @property {string} [i] - Alias for impact
 * @property {number} [co2SavedKg] - Calculated CO2 reduction in kg
 */

/**
 * @typedef {Object} DaySlot
 * @property {string} title - Slot label (e.g. 'Early morning')
 * @property {string} time - Time window (e.g. '5–9 am')
 * @property {string} text - Recommendation text
 * @property {string} [advice] - Alias for text
 */

/**
 * @typedef {Object} GeneratedPlan
 * @property {string} [verdictSummary] - Overall summary verdict
 * @property {AirReading} reading - Air quality reading
 * @property {Object} [band] - Band metadata
 * @property {Array<DaySlot>} day - Day slots recommendations
 * @property {Array<Tip>} indoor - Indoor air cleaner tips
 * @property {Array<Tip>} swaps - Emission reduction swaps
 */

export {};
